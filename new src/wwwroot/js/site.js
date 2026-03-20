(() => {
  const eidDate = new Date("2026-03-21T00:00:00").getTime();

  const generationCountEl = document.getElementById("generationCount");
  const archiveCountEl = document.getElementById("archiveCount");
  const archiveGridEl = document.getElementById("archiveGrid");
  const generatedImageEl = document.getElementById("generatedImage");
  const placeholderTextEl = document.getElementById("placeholderText");
  const errorTextEl = document.getElementById("errorText");
  const generateButtonEl = document.getElementById("generateButton");

  const daysEl = document.getElementById("days");
  const hoursEl = document.getElementById("hours");
  const minutesEl = document.getElementById("minutes");
  const secondsEl = document.getElementById("seconds");

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function tickCountdown() {
    const now = Date.now();
    const diff = Math.max(0, eidDate - now);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    daysEl.textContent = pad(days);
    hoursEl.textContent = pad(hours);
    minutesEl.textContent = pad(minutes);
    secondsEl.textContent = pad(seconds);
  }

  async function loadArchive() {
    try {
      const [statsRes, imagesRes] = await Promise.all([
        fetch("/api/stats"),
        fetch("/api/images"),
      ]);

      if (statsRes.ok) {
        const stats = await statsRes.json();
        generationCountEl.textContent = String(stats.count ?? 0);
      }

      if (imagesRes.ok) {
        const images = await imagesRes.json();
        archiveCountEl.textContent = String(images.length ?? 0);
        renderArchive(images);
      }
    } catch (error) {
      errorTextEl.textContent = "Failed to load archive data.";
    }
  }

  function renderArchive(items) {
    archiveGridEl.innerHTML = "";
    items.forEach((item) => {
      const image = document.createElement("img");
      image.src = item.url;
      image.alt = "Archive image";
      image.loading = "lazy";
      image.addEventListener("click", () => {
        generatedImageEl.src = item.url;
        generatedImageEl.style.display = "block";
        placeholderTextEl.style.display = "none";
      });
      archiveGridEl.appendChild(image);
    });
  }

  async function generateImage() {
    errorTextEl.textContent = "";
    generateButtonEl.disabled = true;
    generateButtonEl.textContent = "GENERATING...";

    const payload = {
      subgenre: document.getElementById("subgenre").value,
      detailLevel: document.getElementById("detailLevel").value,
      colorPalette: document.getElementById("colorPalette").value,
      customText: document.getElementById("customText").value,
    };

    try {
      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || "Generate request failed.");
      }

      generatedImageEl.src = body.image;
      generatedImageEl.style.display = "block";
      placeholderTextEl.style.display = "none";
      await loadArchive();
    } catch (error) {
      errorTextEl.textContent = error.message || "Failed to generate image.";
    } finally {
      generateButtonEl.disabled = false;
      generateButtonEl.textContent = "GENERATE VISION";
    }
  }

  generateButtonEl.addEventListener("click", generateImage);

  tickCountdown();
  setInterval(tickCountdown, 1000);
  loadArchive();
  setInterval(loadArchive, 10000);
})();
