import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs-extra";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Increase payload limit for base64 images
  app.use(express.json({ limit: '10mb' }));

  const IMAGE_DIR = path.join(__dirname, 'public', 'image_generate');
  await fs.ensureDir(IMAGE_DIR);

  // API: Save generated image
  app.post("/api/save-image", async (req, res) => {
    try {
      const { image, config, timestamp } = req.body;
      if (!image) return res.status(400).json({ error: "No image data" });

      // Remove data:image/png;base64, prefix
      const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
      const fileName = `vision_${timestamp}.png`;
      const filePath = path.join(IMAGE_DIR, fileName);

      await fs.writeFile(filePath, base64Data, 'base64');

      // Also append to a simple text log as requested
      const logPath = path.join(__dirname, 'public', 'temp.txt');
      const logEntry = `${new Date(timestamp).toISOString()} | ${fileName} | ${config}\n`;
      await fs.appendFile(logPath, logEntry);

      res.json({ success: true, fileName });
    } catch (error) {
      console.error("Save error:", error);
      res.status(500).json({ error: "Failed to save image" });
    }
  });

  // API: List all images
  app.get("/api/images", async (req, res) => {
    try {
      const files = await fs.readdir(IMAGE_DIR);
      const images = files
        .filter(f => f.endsWith('.png'))
        .map(f => ({
          url: `/image_generate/${f}`,
          timestamp: parseInt(f.replace('vision_', '').replace('.png', ''), 10)
        }))
        .sort((a, b) => b.timestamp - a.timestamp);
      
      res.json(images);
    } catch (error) {
      res.status(500).json({ error: "Failed to list images" });
    }
  });

  // API: Get stats (count)
  app.get("/api/stats", async (req, res) => {
    try {
      const files = await fs.readdir(IMAGE_DIR);
      const count = files.filter(f => f.endsWith('.png')).length;
      res.json({ count });
    } catch (error) {
      res.status(500).json({ error: "Failed to get stats" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
