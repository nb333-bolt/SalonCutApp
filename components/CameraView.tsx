
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Hairstyle } from '../types';

interface CameraViewProps {
  selectedStyle: Hairstyle | null;
  onSnapshot?: (dataUrl: string) => void;
  isProcessing: boolean;
  cameraEnabled: boolean;
}

const CameraView: React.FC<CameraViewProps> = ({ selectedStyle, onSnapshot, isProcessing, cameraEnabled }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const faceMeshRef = useRef<any>(null);
  const animationFrameRef = useRef<number>();
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // @ts-ignore
    const faceMesh = new window.FaceMesh({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.6,
    });

    faceMesh.onResults((results: any) => {
      drawResults(results);
    });

    faceMeshRef.current = faceMesh;

    return () => {
      if (faceMesh) faceMesh.close();
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsReady(false);
    setIsTracking(false);
  };

  const startCamera = async () => {
    if (!cameraEnabled) return;
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 1280 }, 
          height: { ideal: 720 },
          facingMode: 'user'
        },
        audio: false,
      });

      if (videoRef.current && cameraEnabled) {
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play();
            setIsReady(true);
          }
        };
      } else {
        stream.getTracks().forEach(track => track.stop());
      }
    } catch (err) {
      console.error("Camera error:", err);
      setIsReady(false);
    }
  };

  useEffect(() => {
    if (cameraEnabled) {
      startCamera();
    } else {
      stopCamera();
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [cameraEnabled]);

  const processFrame = useCallback(async () => {
    if (videoRef.current && isReady && faceMeshRef.current && cameraEnabled) {
      try {
        await faceMeshRef.current.send({ image: videoRef.current });
      } catch (err) {
        console.warn("FaceMesh process error:", err);
      }
    }
    if (cameraEnabled) {
      animationFrameRef.current = requestAnimationFrame(processFrame);
    }
  }, [isReady, cameraEnabled]);

  useEffect(() => {
    if (isReady && cameraEnabled) {
      processFrame();
    }
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isReady, processFrame, cameraEnabled]);

  const drawResults = (results: any) => {
    const canvas = canvasRef.current;
    if (!canvas || !videoRef.current || !cameraEnabled) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const videoWidth = videoRef.current.videoWidth;
    const videoHeight = videoRef.current.videoHeight;
    
    if (videoWidth === 0) return;

    canvas.width = videoWidth;
    canvas.height = videoHeight;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      setIsTracking(true);
      const landmarks = results.multiFaceLandmarks[0];
      
      // Draw Real-Time Face Mesh for feature preservation feedback
      ctx.save();
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.15)';
      ctx.lineWidth = 0.5;
      
      // Draw simplified mesh connections (Mediapipe default connections can be large, just drawing dots or sparse lines)
      for (let i = 0; i < landmarks.length; i += 5) {
        const point = landmarks[i];
        ctx.moveTo(point.x * canvas.width, point.y * canvas.height);
        ctx.arc(point.x * canvas.width, point.y * canvas.height, 0.5, 0, 2 * Math.PI);
      }
      ctx.stroke();
      ctx.restore();

      const topHead = landmarks[10]; 
      const chin = landmarks[152];
      const leftCheek = landmarks[234];
      const rightCheek = landmarks[454];

      const centerX = (1 - topHead.x) * canvas.width;
      const centerY = topHead.y * canvas.height;
      
      const faceWidth = Math.sqrt(Math.pow((rightCheek.x - leftCheek.x) * canvas.width, 2));
      const faceHeight = Math.sqrt(Math.pow((chin.y - topHead.y) * canvas.height, 2));

      const dx = rightCheek.x - leftCheek.x;
      const dy = rightCheek.y - leftCheek.y;
      const rotation = Math.atan2(dy, dx);

      if (selectedStyle && selectedStyle.name.trim()) {
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(-rotation);
        
        const drawWidth = faceWidth * (selectedStyle.scale || 1.4);
        const drawHeight = drawWidth * (4/3);
        const offsetY = faceHeight * (selectedStyle.offsetY || -0.15);

        // Styling for the "Protected Zone" box
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.setLineDash([2, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(-drawWidth/2, offsetY, drawWidth, drawHeight);
        
        ctx.setLineDash([]);
        ctx.strokeStyle = '#D4AF37';
        const cl = Math.min(drawWidth * 0.15, 30);
        ctx.lineWidth = 2;
        ctx.moveTo(-drawWidth/2 + cl, offsetY); ctx.lineTo(-drawWidth/2, offsetY); ctx.lineTo(-drawWidth/2, offsetY + cl);
        ctx.moveTo(drawWidth/2 - cl, offsetY); ctx.lineTo(drawWidth/2, offsetY); ctx.lineTo(drawWidth/2, offsetY + cl);
        ctx.moveTo(-drawWidth/2 + cl, offsetY + drawHeight); ctx.lineTo(-drawWidth/2, offsetY + drawHeight); ctx.lineTo(-drawWidth/2, offsetY + drawHeight - cl);
        ctx.moveTo(drawWidth/2 - cl, offsetY + drawHeight); ctx.lineTo(drawWidth/2, offsetY + drawHeight); ctx.lineTo(drawWidth/2, offsetY + drawHeight - cl);
        ctx.stroke();

        const labelText = selectedStyle.name.toUpperCase();
        const fontSize = Math.max(10, Math.min(canvas.width * 0.02, 14));
        ctx.font = `bold ${fontSize}px Inter`;
        const padding = fontSize;
        const labelWidth = ctx.measureText(labelText).width + padding * 2;
        
        ctx.fillStyle = '#D4AF37';
        ctx.fillRect(-labelWidth/2, offsetY - fontSize * 2.5, labelWidth, fontSize * 2);
        
        ctx.fillStyle = 'black';
        ctx.textAlign = 'center';
        ctx.fillText(labelText, 0, offsetY - fontSize * 1.1);
        
        ctx.restore();
      }
    } else {
      setIsTracking(false);
    }
  };

  const handleTakeSnapshot = () => {
    if (canvasRef.current && onSnapshot && cameraEnabled) {
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.9);
      onSnapshot(dataUrl);
    }
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <video ref={videoRef} className="hidden" playsInline muted />
      
      <div className="relative group w-full h-full max-w-5xl rounded-3xl lg:rounded-[2.5rem] overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.8)] border-2 lg:border-4 border-neutral-900 bg-neutral-950">
        <canvas ref={canvasRef} className={`w-full h-full object-contain ${!cameraEnabled ? 'hidden' : ''}`} />
        
        {/* Real-Time Status Indicators */}
        {cameraEnabled && isReady && !isProcessing && (
          <div className="absolute top-6 left-6 flex gap-3 z-10">
            <div className={`px-3 py-1.5 rounded-full text-[8px] lg:text-[10px] font-bold tracking-[0.2em] uppercase transition-all flex items-center gap-2 ${isTracking ? 'bg-[#D4AF37] text-black' : 'bg-neutral-800 text-neutral-500'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isTracking ? 'bg-black animate-pulse' : 'bg-neutral-600'}`}></span>
              {isTracking ? 'Identity Locked' : 'Searching Face'}
            </div>
            {isTracking && (
              <div className="px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-white text-[8px] lg:text-[10px] font-bold tracking-[0.2em] uppercase border border-white/10">
                Feature Tracking Active
              </div>
            )}
          </div>
        )}

        {!cameraEnabled && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-900/50">
            <div className="w-12 h-12 lg:w-20 lg:h-20 rounded-full bg-neutral-800 flex items-center justify-center mb-4 border border-white/5">
              <span className="text-2xl lg:text-4xl">📷</span>
            </div>
            <p className="text-neutral-500 uppercase tracking-[0.3em] text-[10px] lg:text-xs font-bold">Studio Standby</p>
          </div>
        )}

        {isProcessing && (
            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center backdrop-blur-md z-50 p-6 text-center">
                <div className="relative w-16 h-16 lg:w-24 lg:h-24 mb-6">
                  <div className="absolute inset-0 border-4 border-[#D4AF37]/20 rounded-full"></div>
                  <div className="absolute inset-0 border-4 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
                </div>
                <p className="text-lg lg:text-2xl font-light tracking-[0.4em] text-white uppercase animate-pulse">Identity Safe Rendering</p>
                <p className="text-[10px] text-neutral-500 mt-2 uppercase tracking-widest">Preserving facial features...</p>
            </div>
        )}

        {cameraEnabled && !isReady && !isProcessing && (
          <div className="absolute inset-0 bg-neutral-900 flex items-center justify-center">
            <div className="text-center">
               <div className="w-8 h-8 border-2 border-white/10 border-t-[#D4AF37] rounded-full animate-spin mx-auto mb-4"></div>
               <p className="text-neutral-500 text-[8px] lg:text-[10px] uppercase tracking-widest">Waking Studio Engine...</p>
            </div>
          </div>
        )}

        {cameraEnabled && isReady && !isProcessing && (
            <div className="absolute bottom-6 lg:bottom-10 left-0 right-0 flex flex-col items-center px-6 transition-all duration-300">
                <button 
                  onClick={handleTakeSnapshot}
                  disabled={!selectedStyle?.name.trim() || !isTracking}
                  className={`w-full max-w-xs lg:max-w-none lg:w-auto px-10 lg:px-12 py-3 lg:py-4 rounded-full font-bold tracking-[0.2em] uppercase transition-all transform hover:scale-105 active:scale-95 shadow-2xl text-[10px] lg:text-sm ${
                    (selectedStyle?.name.trim() && isTracking)
                    ? 'bg-[#D4AF37] text-black hover:bg-white' 
                    : 'bg-neutral-800 text-neutral-500 cursor-not-allowed border border-neutral-700'
                  }`}
                >
                  {isTracking ? 'Transform Hair' : 'Detecting Face...'}
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default CameraView;
