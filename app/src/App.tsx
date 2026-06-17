/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { GoogleGenAI } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { Moon, Star, Clock, Zap, Camera, Share2, Download, RefreshCw, Globe, Linkedin, Github, MessageCircle } from 'lucide-react';

// Initialize Gemini AI
const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

// Vision Configuration Types
type Subgenre = 'Classic Cyberpunk' | 'Post-Cyberpunk' | 'Solarpunk Hybrid' | 'Dark Synthwave';
type DetailLevel = 'Minimalist' | 'Detailed' | 'Ultra-Detailed' | 'Hyper-Realistic';
type ColorPalette = 'Neon Green & Purple' | 'Blue & Pink' | 'Gold & Black' | 'Crimson & Chrome';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';
const apiUrl = (path: string) => `${API_BASE_URL}${path}`;
const SOCIAL_LINKS = {
  linkedin: 'https://www.linkedin.com/in/yanto-hariyono-64b3a6a3',
  github: 'https://github.com/mrthx89/EID-CYBERPUNK-2026',
  whatsapp: 'https://wa.me/6285159606023',
};

export default function App() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Vision Config State
  const [subgenre, setSubgenre] = useState<Subgenre>('Classic Cyberpunk');
  const [detailLevel, setDetailLevel] = useState<DetailLevel>('Ultra-Detailed');
  const [colorPalette, setColorPalette] = useState<ColorPalette>('Neon Green & Purple');
  const [customText, setCustomText] = useState<string>('EID MUBARAK 2026');
  const [yourName, setYourName] = useState<string>('YH-DEV');

  const [historyLoading, setHistoryLoading] = useState(true);
 
  // History State (Global Archive from Server)
  const [history, setHistory] = useState<{ url: string, timestamp: number, config?: string }[]>([]);
  const [generationCount, setGenerationCount] = useState(0);

  // Load history + global count from server and keep fallback behavior robust.
  const loadGlobalData = useCallback(async () => {
    try {
      setHistoryLoading(true);
      const [imagesRes, statsRes] = await Promise.all([
        fetch(apiUrl('/api/images')),
        fetch(apiUrl('/api/stats'))
      ]);
      let imageCountFallback: number | null = null;
      
      if (imagesRes.ok) {
        const images = await imagesRes.json();
        if (Array.isArray(images)) {
          const normalizedImages = images.map((item) => {
            const rawUrl = String(item?.url || '');
            const url = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
              ? rawUrl
              : apiUrl(rawUrl);
            return { ...item, url };
          });

          setHistory(normalizedImages);
          imageCountFallback = normalizedImages.length;
        }
      }
      
      if (statsRes.ok) {
        const stats = await statsRes.json();
        const statsCount = Number(stats?.count);
        if (Number.isFinite(statsCount)) {
          setGenerationCount(statsCount);
        } else if (imageCountFallback !== null) {
          setGenerationCount(imageCountFallback);
        }
      } else if (imageCountFallback !== null) {
        setGenerationCount(imageCountFallback);
      }
    } catch (err) {
      console.error("Failed to load global archive:", err);
      setHistory([]);
      setGenerationCount(0);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGlobalData();

    const refreshInterval = setInterval(() => {
      loadGlobalData();
    }, 10000);

    const handleFocus = () => {
      loadGlobalData();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(refreshInterval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadGlobalData]);

  const handleDownload = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `eid-cyberpunk-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleShare = async () => {
    if (!imageUrl) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Eid Cyberpunk 2026',
          text: 'Check out this futuristic Eid vision I generated!',
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        alert('Link copied to clipboard!');
      }
    } catch (err) {
      console.error("Share failed:", err);
    }
  };

  const clearHistory = async () => {
    if (window.confirm('Note: This will only clear your local view. Server files remain for the global archive.')) {
      setHistory([]);
    }
  };

  const generateEidImage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const configStr = `${subgenre} | ${detailLevel} | ${colorPalette} | "${customText}" | by "${yourName}"`;
      const prompt = `A futuristic 2026 Eid al-Fitr celebration in a high-tech city. 
        Style: ${subgenre}. 
        Detail Level: ${detailLevel}. 
        Color Palette: ${colorPalette}. 
        Visuals: Neon glowing mosques with holographic crescent moons, people wearing modern modest fashion with tech accents. 
        MANDATORY: Include a prominent, glowing holographic neon sign or digital billboard in the scene that clearly displays the text: "${customText}". 
        MANDATORY: Place this smaller signature text directly below it: "${yourName}".
        Cinematic wide shot, cyberpunk aesthetic, high-tech atmosphere.`;
      
      const response = await genAI.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: prompt }],
        },
      });

      if (!response.candidates?.[0]?.content?.parts) {
        throw new Error("No image data received from the neural network.");
      }

      let foundImage = false;
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const base64Data = part.inlineData.data;
          const newUrl = `data:image/png;base64,${base64Data}`;
          setImageUrl(newUrl);
          
          // Save to Server
          const timestamp = Date.now();
          try {
            const saveRes = await fetch(apiUrl('/api/save-image'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ image: newUrl, config: configStr, timestamp })
            });
            if (!saveRes.ok) {
              throw new Error(`Save API failed with status ${saveRes.status}`);
            }
            // Refresh global data
            loadGlobalData();
          } catch (err) {
            console.error("Failed to save to server:", err);
          }
          
          foundImage = true;
          break;
        }
      }

      if (!foundImage) {
        throw new Error("Image part missing in response.");
      }
    } catch (err: any) {
      console.error("Error generating image:", err);
      setError(err.message || "Failed to generate futuristic vision. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [subgenre, detailLevel, colorPalette, customText, yourName, loadGlobalData]);

  return (
    <div className="min-h-screen bg-cyber-bg overflow-x-hidden selection:bg-cyber-green selection:text-black">
      {/* Background Glows */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyber-purple/20 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyber-green/10 rounded-full blur-[120px]" />
        <div className="absolute top-[30%] right-[10%] w-[30%] h-[30%] bg-cyber-cyan/10 rounded-full blur-[100px]" />
      </div>

      <main className="relative z-10 max-w-7xl mx-auto px-4 py-8 md:py-16 flex flex-col items-center">
        {/* Header */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full border border-cyber-green/30 bg-cyber-green/5 mb-4">
            <Zap size={14} className="text-cyber-green" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-cyber-green">System Active: Eid 2026</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-display font-bold mb-4 tracking-tighter">
            EID <span className="text-cyber-green cyber-glow-green">CYBERPUNK</span>
          </h1>
          <div className="flex items-center justify-center gap-4">
            <p className="text-cyber-cyan/70 font-mono text-sm italic">
              "Celebrating tradition in the neon glow of the future."
            </p>
            <div className="h-4 w-px bg-white/10" />
            <div className="flex items-center gap-2 px-3 py-1 rounded-md bg-white/5 border border-white/10">
              <Camera size={12} className="text-cyber-green" />
              <span className="text-[10px] font-mono text-cyber-green">GENERATIONS: {generationCount}</span>
            </div>
          </div>
        </motion.header>

        {/* Eid Greeting */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-3xl mb-12 glass-panel p-8 rounded-2xl cyber-border text-center"
        >
          <p className="font-display text-2xl md:text-3xl text-cyber-green cyber-glow-green tracking-wide">
            Selamat Hari Raya Idul Fitri 1447H
          </p>
          <p className="mt-3 text-white/60 font-mono text-xs md:text-sm tracking-widest uppercase">
            Taqabballahu minna wa minkum
          </p>
        </motion.div>

        {/* Data Log Section */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="w-full max-w-4xl glass-panel p-4 rounded-xl border border-white/5 mb-16 flex flex-col md:flex-row md:items-center md:justify-between gap-3 font-mono text-[9px] sm:text-[10px] tracking-widest text-white/40"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-6 w-full md:w-auto">
            <div className="flex gap-2">
              <span className="text-cyber-green">STATUS:</span>
              <span className="text-white/60">ONLINE</span>
            </div>
            <div className="flex gap-2">
              <span className="text-cyber-cyan">GLOBAL_GENERATIONS:</span>
              <span className="text-white/60">{generationCount}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-cyber-purple">GLOBAL_ARCHIVE:</span>
              <span className="text-white/60">{history.length} UNITS</span>
            </div>
          </div>
          <div className="italic w-full md:w-auto text-left md:text-right break-words">
            LAST_SYNC: {new Date().toLocaleTimeString()}
          </div>
        </motion.div>

        {/* Vision Configuration Panel */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-4xl glass-panel p-6 rounded-3xl cyber-border mb-8"
        >
          <div className="flex items-center gap-2 mb-6 border-b border-white/10 pb-4">
            <Camera size={18} className="text-cyber-green" />
            <h2 className="font-display text-sm uppercase tracking-widest">Vision Configuration</h2>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            {/* Custom Text */}
            <div className="flex flex-col gap-3">
              <span className="text-[10px] font-mono text-white/40 uppercase tracking-[0.2em]">Custom Message</span>
              <input 
                type="text" 
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Enter text..."
                className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-cyber-green focus:outline-none focus:border-cyber-green transition-all"
              />

              <input
                type="text"
                value={yourName}
                onChange={(e) => setYourName(e.target.value)}
                placeholder="Your name..."
                className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-cyber-green focus:outline-none focus:border-cyber-green transition-all"
              />
              <p className="text-[9px] text-white/30 font-mono italic">Text will be integrated as a holographic sign.</p>
            </div>

            {/* Subgenre */}
            <ConfigGroup 
              label="Subgenre" 
              options={['Classic Cyberpunk', 'Post-Cyberpunk', 'Solarpunk Hybrid', 'Dark Synthwave']} 
              current={subgenre} 
              onChange={(val) => setSubgenre(val as Subgenre)} 
            />
            {/* Detail Level */}
            <ConfigGroup 
              label="Detail" 
              options={['Minimalist', 'Detailed', 'Ultra-Detailed', 'Hyper-Realistic']} 
              current={detailLevel} 
              onChange={(val) => setDetailLevel(val as DetailLevel)} 
            />
            {/* Color Palette */}
            <ConfigGroup 
              label="Palette" 
              options={['Neon Green & Purple', 'Blue & Pink', 'Gold & Black', 'Crimson & Chrome']} 
              current={colorPalette} 
              onChange={(val) => setColorPalette(val as ColorPalette)} 
            />
          </div>

          <div className="mt-8 flex justify-center">
            <button 
              onClick={generateEidImage}
              disabled={loading}
              className="group relative px-8 py-3 bg-cyber-green text-black font-display font-bold rounded-xl overflow-hidden transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              <span className="relative flex items-center gap-2">
                {loading ? <RefreshCw size={18} className="animate-spin" /> : <Zap size={18} />}
                {loading ? 'INITIALIZING VISION...' : 'REGENERATE VISION'}
              </span>
            </button>
          </div>
        </motion.div>

        {/* Main Visualizer */}
        <div className="w-full relative group mb-16">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative aspect-video w-full rounded-3xl overflow-hidden glass-panel cyber-border shadow-2xl"
          >
            {loading ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-cyber-bg/80 backdrop-blur-md">
                <RefreshCw className="text-cyber-green animate-spin mb-4" size={48} />
                <p className="font-mono text-sm text-cyber-green animate-pulse">GENERATING NEON VISION...</p>
              </div>
            ) : imageUrl ? (
              <div className="relative w-full h-full">
                <img 
                  src={imageUrl} 
                  alt="Futuristic Eid Celebration" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                {/* Optional UI Overlay for the text to ensure it's always visible */}
                <div className="absolute top-8 left-8 pointer-events-none">
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="glass-panel px-4 py-2 rounded-lg border-l-4 border-cyber-green"
                  >
                    <p className="text-[10px] font-mono text-cyber-green uppercase tracking-widest mb-1">Signal Detected</p>
                    <p className="text-xl font-display font-bold text-white cyber-glow-green">{customText}</p>
                    <p className="text-[11px] font-mono text-cyber-cyan mt-1">{yourName}</p>
                  </motion.div>
                </div>
              </div>
            ) : error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-cyber-bg/60 backdrop-blur-md">
                <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mb-4">
                  <Zap className="text-red-400" size={24} />
                </div>
                <p className="text-red-400 font-mono text-xs mb-6 max-w-sm">{error}</p>
                <button 
                  onClick={generateEidImage}
                  className="px-6 py-2 bg-red-500/20 border border-red-500 text-red-400 rounded-lg font-mono text-xs hover:bg-red-500 hover:text-white transition-all"
                >
                  RETRY PROTOCOL
                </button>
              </div>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-cyber-bg/40 backdrop-blur-sm">
                <div className="w-20 h-20 rounded-full border-2 border-dashed border-cyber-green/30 flex items-center justify-center mb-6 animate-pulse">
                  <Zap className="text-cyber-green/50" size={32} />
                </div>
                <h3 className="text-xl font-display font-bold text-white mb-2 uppercase tracking-widest">System Ready</h3>
                <p className="text-sm text-white/40 font-mono max-w-xs mb-8">
                  Configure your vision parameters and initialize the neural generation protocol.
                </p>
                <button 
                  onClick={generateEidImage}
                  className="px-8 py-3 bg-cyber-green/10 border border-cyber-green text-cyber-green rounded-xl font-display font-bold hover:bg-cyber-green hover:text-black transition-all"
                >
                  INITIALIZE VISION
                </button>
              </div>
            )}

            {/* Overlay Controls */}
            {imageUrl && (
              <div className="absolute bottom-6 right-6 flex gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={handleDownload}
                  className="p-3 bg-black/60 backdrop-blur-md border border-white/10 rounded-full hover:bg-cyber-green hover:text-black transition-all"
                >
                  <Download size={18} />
                </button>
                <button 
                  onClick={handleShare}
                  className="p-3 bg-black/60 backdrop-blur-md border border-white/10 rounded-full hover:bg-cyber-purple hover:text-white transition-all"
                >
                  <Share2 size={18} />
                </button>
              </div>
            )}
          </motion.div>

          {/* Decorative Elements */}
          <div className="absolute -top-4 -left-4 w-12 h-12 border-t-2 border-l-2 border-cyber-green rounded-tl-xl pointer-events-none" />
          <div className="absolute -bottom-4 -right-4 w-12 h-12 border-b-2 border-r-2 border-cyber-green rounded-br-xl pointer-events-none" />
        </div>

        {/* History / Global Archive Section */}
        {!historyLoading && history.length > 0 && (
          <motion.section 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="w-full mb-16"
          >
            <div className="flex items-center justify-between mb-8 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <Globe size={20} className="text-cyber-cyan" />
                <h2 className="font-display text-xl uppercase tracking-widest">Global Archive</h2>
              </div>
              <div className="flex items-center gap-6">
                <button 
                  onClick={clearHistory}
                  className="text-[10px] font-mono text-white/20 hover:text-white uppercase tracking-widest transition-colors"
                >
                  [ HIDE_ARCHIVE ]
                </button>
                <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
                  Public Storage: {history.length} UNITS
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              <AnimatePresence>
                {history.map((item, idx) => (
                  <motion.div 
                    key={item.timestamp}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    whileHover={{ scale: 1.05 }}
                    onClick={() => setImageUrl(item.url)}
                    className="relative aspect-square rounded-xl overflow-hidden glass-panel border border-white/10 cursor-pointer group"
                  >
                    <img 
                      src={item.url} 
                      alt={`Generation ${idx}`} 
                      className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                      <p className="text-[8px] font-mono text-cyber-green truncate">{item.config || 'ARCHIVED_VISION'}</p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </motion.section>
        )}

        {historyLoading && (
          <div className="w-full mb-16 flex items-center justify-center py-12 border border-dashed border-white/10 rounded-3xl">
            <RefreshCw className="text-cyber-cyan animate-spin mr-3" size={16} />
            <span className="font-mono text-[10px] text-white/40 uppercase tracking-widest">Syncing Global Archive...</span>
          </div>
        )}

        {/* Features Section */}
        <section className="grid md:grid-cols-3 gap-6 mt-16 w-full">
          <FeatureCard 
            icon={<Moon className="text-cyber-purple" />}
            title="Holographic Moon"
            description="Real-time celestial tracking with neon crescent projections across the skyline."
          />
          <FeatureCard 
            icon={<Star className="text-cyber-cyan" />}
            title="Smart Modest Wear"
            description="Adaptive fabrics with integrated LED accents and climate control for the modern pilgrim."
          />
          <FeatureCard 
            icon={<Camera className="text-cyber-green" />}
            title="Neural Memories"
            description="Capture the celebration in 8K immersive neural links to share with the global ummah."
          />
        </section>

        {/* Footer */}
        <footer className="mt-24 pt-8 border-t border-white/5 w-full text-center text-[10px] font-mono text-white/30 tracking-widest uppercase">
          <p>©2026 <a href="https://yhdev.click" target="_blank" rel="noreferrer" className="text-cyber-green hover:text-cyber-cyan transition-colors">YH-DEV</a> // ALL RIGHTS RESERVED</p>
          <p className="mt-2">ENCRYPTED CONNECTION SECURE</p>
          <div className="mt-4 flex items-center justify-center gap-4">
            <a href={SOCIAL_LINKS.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" className="text-white/60 hover:text-cyber-cyan transition-colors">
              <Linkedin size={16} />
            </a>
            <a href={SOCIAL_LINKS.github} target="_blank" rel="noreferrer" aria-label="GitHub" className="text-white/60 hover:text-cyber-green transition-colors">
              <Github size={16} />
            </a>
            <a href={SOCIAL_LINKS.whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="text-white/60 hover:text-cyber-purple transition-colors">
              <MessageCircle size={16} />
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="glass-panel p-8 rounded-2xl border border-white/5 hover:border-cyber-green/30 transition-all"
    >
      <div className="mb-4 p-3 bg-white/5 w-fit rounded-xl">
        {icon}
      </div>
      <h3 className="text-lg font-display font-bold mb-2 text-white">{title}</h3>
      <p className="text-sm text-white/50 leading-relaxed">{description}</p>
    </motion.div>
  );
}

function ConfigGroup({ label, options, current, onChange }: { 
  label: string, 
  options: string[], 
  current: string, 
  onChange: (val: string) => void 
}) {
  return (
    <div className="flex flex-col gap-3">
      <span className="text-[10px] font-mono text-white/40 uppercase tracking-[0.2em]">{label}</span>
      <div className="flex flex-col gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className={`text-left px-3 py-2 rounded-lg text-xs font-mono transition-all border ${
              current === opt 
                ? 'bg-cyber-green/20 border-cyber-green text-cyber-green' 
                : 'bg-white/5 border-transparent text-white/60 hover:bg-white/10'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
