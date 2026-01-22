
import React, { useState, useEffect, useRef } from 'react';
import CameraView from './components/CameraView';
import { Hairstyle } from './types';
import { enhanceHairstyleWithAI, getHairstyleConsultation } from './services/geminiService';

const SUGGESTIONS = [
  "Beach Waves with Honey Highlights",
  "Sleek Platinum Bob",
  "Voluminous Curly Afro",
  "French Braided Crown",
  "Retro 90s Blowout",
  "Pastel Lavender Pixie"
];

const App: React.FC = () => {
  const [customStyle, setCustomStyle] = useState<string>("Sleek Chic Bob");
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [consultation, setConsultation] = useState<any>(null);
  const [cameraEnabled, setCameraEnabled] = useState<boolean>(true);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState<boolean>(false);
  const [cooldown, setCooldown] = useState<number>(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  const startCooldown = (seconds: number = 60) => {
    setCooldown(seconds);
    setIsQuotaExceeded(true);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    
    cooldownRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          setIsQuotaExceeded(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSnapshot = async (dataUrl: string) => {
    if (isQuotaExceeded) return;

    if (!customStyle.trim()) return;
    setIsProcessing(true);
    setResultImage(null);
    setSidebarOpen(false); // Close sidebar on mobile when processing
    
    try {
      const base64 = dataUrl.split(',')[1];
      const enhancedUrl = await enhanceHairstyleWithAI(base64, customStyle);
      setResultImage(enhancedUrl);
      
      try {
        const consultData = await getHairstyleConsultation(base64);
        setConsultation(consultData);
      } catch (e) {
        console.warn("Analytics skipped");
      }
      
    } catch (err: any) {
      console.error("Processing Error:", err);
      if (err.message === "QUOTA_ERROR") {
        startCooldown(60);
      } else {
        alert("Salon Studio encountered an error. Please try again in a moment.");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-[100dvh] w-full bg-[#0a0a0a] text-white overflow-hidden font-sans">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between p-4 border-b border-neutral-800 bg-[#0f0f0f] z-20">
        <div>
          <h1 className="text-xl font-bold tracking-tighter text-[#D4AF37] italic">LUXE</h1>
        </div>
        <div className="flex gap-2">
           <button 
            onClick={() => setCameraEnabled(!cameraEnabled)}
            className={`p-2 rounded-full transition-all ${cameraEnabled ? 'text-red-500' : 'text-green-500'}`}
          >
            {cameraEnabled ? '⏹' : '▶'}
          </button>
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 text-[#D4AF37]"
          >
            {sidebarOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Sidebar / Controls Panel */}
      <div className={`
        fixed inset-0 lg:relative lg:inset-auto z-40 lg:z-10
        w-full lg:w-96 h-full border-r border-neutral-800 bg-[#0f0f0f] p-6 lg:p-8 
        flex flex-col shrink-0 transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="hidden lg:block mb-10">
          <h1 className="text-3xl font-bold tracking-tighter text-[#D4AF37] mb-1 italic">LUXE SALON</h1>
          <p className="text-neutral-500 text-[10px] uppercase tracking-[0.3em] font-medium">AR Studio & AI Vision</p>
        </div>

        {/* Mobile Close Button (Inside Sidebar) */}
        <button 
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden absolute top-6 right-6 text-neutral-500"
        >
          ✕
        </button>

        <div className="flex-1 overflow-y-auto space-y-8 pr-2 custom-scrollbar">
          <section className="hidden lg:block">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest">Controls</h2>
              <button 
                onClick={() => setCameraEnabled(!cameraEnabled)}
                className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all ${
                  cameraEnabled 
                  ? 'bg-red-500/10 text-red-500 border border-red-500/20' 
                  : 'bg-green-500/10 text-green-500 border border-green-500/20'
                }`}
              >
                {cameraEnabled ? 'Stop Mirror' : 'Start Mirror'}
              </button>
            </div>
          </section>

          <section>
            <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-4">Describe Style</h2>
            <textarea
              value={customStyle}
              onChange={(e) => setCustomStyle(e.target.value)}
              placeholder="Describe your dream hair..."
              className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl p-4 text-sm focus:outline-none focus:border-[#D4AF37] transition-all h-24 lg:h-32"
            />
          </section>

          <section>
            <h2 className="text-[10px] font-semibold text-neutral-500 uppercase tracking-widest mb-3">Inspiration</h2>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setCustomStyle(suggestion)}
                  className={`px-3 py-1.5 rounded-full text-[10px] border transition-all ${
                    customStyle === suggestion ? 'bg-[#D4AF37] border-[#D4AF37] text-black font-bold' : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                  }`}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </section>

          {consultation && (
            <section className="bg-neutral-900/80 rounded-2xl p-5 border border-[#D4AF37]/20">
              <h2 className="text-xs font-semibold text-[#D4AF37] uppercase tracking-widest mb-4">AI Analysis</h2>
              <div className="space-y-3">
                <div className="flex justify-between text-[11px]">
                   <span className="text-neutral-500 uppercase">Face Shape:</span>
                   <span className="font-bold text-white uppercase">{consultation.faceShape}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                   <span className="text-neutral-500 uppercase">Skin Tone:</span>
                   <span className="font-bold text-white uppercase">{consultation.skinTone}</span>
                </div>
              </div>
            </section>
          )}

          {isQuotaExceeded && (
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
              <p className="text-[10px] text-yellow-500 uppercase font-bold tracking-widest text-center">
                Quota Reached. Cooling down: {cooldown}s
              </p>
            </div>
          )}
        </div>

        <div className="pt-6 border-t border-neutral-800 mt-auto">
           <p className="text-[9px] text-neutral-700 leading-relaxed uppercase tracking-tighter">
             GEMINI 2.5 FLASH ENGINE ACTIVE
           </p>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="flex-1 relative flex flex-col h-full bg-black overflow-hidden">
        {!resultImage ? (
          <div className="flex-1 w-full h-full relative overflow-hidden flex items-center justify-center p-4 lg:p-12">
            <CameraView 
              selectedStyle={{ name: customStyle } as any} 
              onSnapshot={handleSnapshot}
              isProcessing={isProcessing}
              cameraEnabled={cameraEnabled}
            />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col p-6 lg:p-12 animate-in fade-in zoom-in duration-500">
            <div className="flex justify-between items-center mb-6 lg:mb-8">
              <h2 className="text-lg lg:text-2xl font-light tracking-widest text-[#D4AF37] uppercase">Style Preview</h2>
              <button 
                onClick={() => setResultImage(null)}
                className="px-6 lg:px-10 py-2 lg:py-3 bg-[#D4AF37] text-black rounded-full text-[10px] lg:text-xs font-bold uppercase tracking-widest hover:bg-white transition-all shadow-2xl"
              >
                Reset
              </button>
            </div>
            <div className="flex-1 rounded-3xl lg:rounded-[3rem] overflow-hidden border border-neutral-800 bg-neutral-950 shadow-2xl flex items-center justify-center">
              <img src={resultImage} alt="AI Result" className="w-full h-full object-contain" />
            </div>
          </div>
        )}

        {/* Status Bar */}
        <div className="h-10 border-t border-neutral-900 bg-black flex items-center justify-between px-6 lg:px-10 shrink-0">
          <div className="flex items-center gap-4 lg:gap-6 text-[8px] lg:text-[9px] uppercase tracking-[0.2em] font-bold">
            <span className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${cameraEnabled ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></span>
              Mirror: <span className="hidden sm:inline">{cameraEnabled ? 'Active' : 'Standby'}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]"></span>
              AI Engine: <span className="hidden sm:inline">Ready</span>
            </span>
          </div>
          <div className="text-[7px] lg:text-[8px] text-neutral-800 tracking-widest font-mono">
            V2.5_STABLE
          </div>
        </div>
      </div>

      {/* Backdrop for mobile sidebar */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
