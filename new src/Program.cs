using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using EidCyberpunk.Api.Models;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllersWithViews();
builder.Services.AddHttpClient();

builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 10 * 1024 * 1024;
});

var app = builder.Build();

var rootDir = app.Environment.ContentRootPath;
var imageDir = Path.Combine(rootDir, "public", "image_generate");
Directory.CreateDirectory(imageDir);

app.UseStaticFiles();

app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(imageDir),
    RequestPath = "/image_generate"
});

app.UseRouting();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.MapPost("/api/save-image", async (SaveImageRequest request) =>
{
    var result = await SaveImageAsync(request.Image, request.Config, request.Timestamp, imageDir, rootDir);
    return result;
});

app.MapPost("/api/generate-image", async (
    GenerateImageRequest request,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration) =>
{
    var apiKey = configuration["GEMINI_API_KEY"] ?? Environment.GetEnvironmentVariable("GEMINI_API_KEY");
    if (string.IsNullOrWhiteSpace(apiKey))
    {
        return Results.BadRequest(new { error = "GEMINI_API_KEY is missing on server." });
    }

    var prompt = BuildPrompt(request);
    var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key={apiKey}";

    var payload = new
    {
        contents = new[]
        {
            new
            {
                parts = new[]
                {
                    new { text = prompt }
                }
            }
        }
    };

    var client = httpClientFactory.CreateClient();
    var geminiResponse = await client.PostAsJsonAsync(endpoint, payload);
    if (!geminiResponse.IsSuccessStatusCode)
    {
        return Results.StatusCode(502);
    }

    var json = await geminiResponse.Content.ReadAsStringAsync();
    var imageData = ExtractImageBase64(json);
    if (string.IsNullOrWhiteSpace(imageData))
    {
        return Results.BadRequest(new { error = "No image returned by Gemini." });
    }

    var timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    var config = $"{request.Subgenre} | {request.DetailLevel} | {request.ColorPalette} | \"{request.CustomText}\"";
    var saveResult = await SaveImageAsync($"data:image/png;base64,{imageData}", config, timestamp, imageDir, rootDir);
    if (saveResult is IStatusCodeHttpResult statusResult && statusResult.StatusCode >= 400)
    {
        return saveResult;
    }

    return Results.Ok(new { success = true, image = $"data:image/png;base64,{imageData}", timestamp });
});

app.MapGet("/api/images", () =>
{
    if (!Directory.Exists(imageDir))
    {
        return Results.Ok(Array.Empty<object>());
    }

    var images = Directory.GetFiles(imageDir, "*.png")
        .Select(path => Path.GetFileName(path))
        .Select(fileName =>
        {
            var raw = fileName.Replace("vision_", string.Empty).Replace(".png", string.Empty);
            _ = long.TryParse(raw, out var timestamp);
            return new { url = $"/image_generate/{fileName}", timestamp };
        })
        .OrderByDescending(item => item.timestamp)
        .ToArray();

    return Results.Ok(images);
});

app.MapGet("/api/stats", () =>
{
    var count = Directory.Exists(imageDir)
        ? Directory.GetFiles(imageDir, "*.png").Length
        : 0;

    return Results.Ok(new { count });
});

app.Run();

static async Task<IResult> SaveImageAsync(string? image, string? config, long timestamp, string imageDir, string rootDir)
{
    if (string.IsNullOrWhiteSpace(image))
    {
        return Results.BadRequest(new { error = "No image data" });
    }

    var effectiveTimestamp = timestamp > 0
        ? timestamp
        : DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

    var base64Data = Regex.Replace(image, "^data:image\\/\\w+;base64,", "");
    byte[] bytes;

    try
    {
        bytes = Convert.FromBase64String(base64Data);
    }
    catch (FormatException)
    {
        return Results.BadRequest(new { error = "Invalid image base64 data" });
    }

    var fileName = $"vision_{effectiveTimestamp}.png";
    var filePath = Path.Combine(imageDir, fileName);
    await File.WriteAllBytesAsync(filePath, bytes);

    var logPath = Path.Combine(rootDir, "public", "temp.txt");
    var logLine = $"{DateTimeOffset.FromUnixTimeMilliseconds(effectiveTimestamp):O} | {fileName} | {config}{Environment.NewLine}";
    await File.AppendAllTextAsync(logPath, logLine);

    return Results.Ok(new { success = true, fileName });
}

static string BuildPrompt(GenerateImageRequest request)
{
    return $"A futuristic 2026 Eid al-Fitr celebration in a high-tech city. " +
           $"Style: {request.Subgenre}. " +
           $"Detail Level: {request.DetailLevel}. " +
           $"Color Palette: {request.ColorPalette}. " +
           "Visuals: Neon glowing mosques with holographic crescent moons, people wearing modern modest fashion with tech accents. " +
           $"MANDATORY: Include a prominent, glowing holographic neon sign or digital billboard in the scene that clearly displays the text: \"{request.CustomText}\". " +
           "Cinematic wide shot, cyberpunk aesthetic, high-tech atmosphere.";
}

static string? ExtractImageBase64(string json)
{
    using var document = JsonDocument.Parse(json);
    if (TryFindInlineData(document.RootElement, out var imageData))
    {
        return imageData;
    }

    return null;
}

static bool TryFindInlineData(JsonElement element, out string? imageData)
{
    imageData = null;

    if (element.ValueKind == JsonValueKind.Object)
    {
        if (element.TryGetProperty("inlineData", out var inlineData) &&
            inlineData.TryGetProperty("data", out var data) &&
            data.ValueKind == JsonValueKind.String)
        {
            imageData = data.GetString();
            return !string.IsNullOrWhiteSpace(imageData);
        }

        foreach (var property in element.EnumerateObject())
        {
            if (TryFindInlineData(property.Value, out imageData))
            {
                return true;
            }
        }
    }

    if (element.ValueKind == JsonValueKind.Array)
    {
        foreach (var item in element.EnumerateArray())
        {
            if (TryFindInlineData(item, out imageData))
            {
                return true;
            }
        }
    }

    return false;
}
