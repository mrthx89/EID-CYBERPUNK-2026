namespace EidCyberpunk.Api.Models;

public sealed class SaveImageRequest
{
    public string? Image { get; set; }
    public string? Config { get; set; }
    public long Timestamp { get; set; }
}
