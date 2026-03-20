using Microsoft.AspNetCore.Mvc;

namespace EidCyberpunk.Api.Controllers;

public sealed class HomeController : Controller
{
    public IActionResult Index()
    {
        return View();
    }
}
