require("dotenv/config");

const cors = require("cors");
const express = require("express");
const os = require("os");
const path = require("path");
const fs = require("fs-extra");

const ROOT_DIR = process.cwd();

function getAllowedOrigins() {
  if (process.env.ALLOWED_ORIGINS) {
    return process.env.ALLOWED_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  return [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://ied26yhdev.runasp.net",
    "http://ied26yhdev.runasp.net",
  ];
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.set("trust proxy", true);
  const allowedOrigins = getAllowedOrigins();

  console.log("Allowed Origins:", allowedOrigins);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser clients and same-origin requests without Origin header.
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(new Error("Not allowed by CORS"));
      },
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      credentials: true,
    }),
  );
  app.options("*", cors());
  app.use(express.json({ limit: "10mb" }));

  const preferredImageDir = path.join(ROOT_DIR, "public", "image_generate");
  let IMAGE_DIR = preferredImageDir;
  try {
    await fs.ensureDir(IMAGE_DIR);
  } catch (error) {
    IMAGE_DIR = path.join(os.tmpdir(), "eid-cyberpunk", "image_generate");
    await fs.ensureDir(IMAGE_DIR);
    console.warn(`Falling back image storage to temp directory: ${IMAGE_DIR}`);
  }
  app.use("/image_generate", express.static(IMAGE_DIR));

  app.get("/", (req, res) => {
    res.json({
      status: "onwork",
      message: "API server is running",
      uptime: process.uptime(),
    });
  });

  app.get("/health", (req, res) => {
    res.json({
      ok: true,
      status: "onwork",
      uptime: process.uptime(),
      imageDir: IMAGE_DIR,
    });
  });

  app.post("/api/save-image", async (req, res) => {
    try {
      const { image, config, timestamp } = req.body;
      if (!image) return res.status(400).json({ error: "No image data" });

      const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
      const fileName = `vision_${timestamp}.png`;
      const filePath = path.join(IMAGE_DIR, fileName);

      await fs.writeFile(filePath, base64Data, "base64");

      const logPath = path.join(ROOT_DIR, "public", "temp.txt");
      const logEntry = `${new Date(timestamp).toISOString()} | ${fileName} | ${config}\n`;
      await fs.appendFile(logPath, logEntry);

      res.json({ success: true, fileName });
    } catch (error) {
      console.error("Save error:", error);
      res.status(500).json({ error: "Failed to save image" });
    }
  });

  app.get("/api/images", async (req, res) => {
    try {
      const files = await fs.readdir(IMAGE_DIR);
      const images = files
        .filter((f) => f.endsWith(".png"))
        .map((f) => ({
          url: `/image_generate/${f}`,
          timestamp: parseInt(f.replace("vision_", "").replace(".png", ""), 10),
        }))
        .sort((a, b) => b.timestamp - a.timestamp);

      res.json(images);
    } catch (error) {
      console.error("List images error:", error);
      res.status(500).json({ error: "Failed to list images" });
    }
  });

  app.get("/api/stats", async (req, res) => {
    try {
      const files = await fs.readdir(IMAGE_DIR);
      const count = files.filter((f) => f.endsWith(".png")).length;
      res.json({ count });
    } catch (error) {
      console.error("Stats error:", error);
      res.status(500).json({ error: "Failed to get stats" });
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found", path: req.path });
  });

  app.use((error, req, res, next) => {
    if (error && error.message === "Not allowed by CORS") {
      return res.status(403).json({
        error: "CORS blocked",
        message: "Origin is not allowed",
      });
    }

    console.error("Unhandled request error:", error);
    return res.status(500).json({
      error: "Server error",
      message: "Server onwork but encountered an internal error",
    });
  });

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`API server running on port ${PORT}`);
  });

  server.on("error", (error) => {
    if (error && error.code === "EADDRINUSE") {
      console.error(
        `Port ${PORT} is already in use. Avoid running duplicate app instances.`,
      );
      process.exit(1);
    }

    console.error("Server startup error:", error);
    process.exit(1);
  });
}
startServer();
