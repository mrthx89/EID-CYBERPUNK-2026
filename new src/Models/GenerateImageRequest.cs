namespace EidCyberpunk.Api.Models;

public sealed class GenerateImageRequest
{
    public string Subgenre { get; set; } = "Classic Cyberpunk";
    public string DetailLevel { get; set; } = "Ultra-Detailed";
    public string ColorPalette { get; set; } = "Neon Green & Purple";
    public string CustomText { get; set; } = "EID MUBARAK 2026";
}
