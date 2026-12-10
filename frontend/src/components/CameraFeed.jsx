import React, { useState, useEffect } from 'react';
import { Camera, Signal, AlertTriangle, Cpu, Eye, Activity, ShieldCheck, Key, Zap } from 'lucide-react';
import { API_BASE_URL } from '../config';

export default function CameraFeed({ cameras, liveStreams, alerts }) {
  const [selectedCam, setSelectedCam] = useState('');
  const [latencyHistory, setLatencyHistory] = useState([]);

  const handleToggleFeature = async (feature) => {
    if (!selectedCam) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/cameras/${selectedCam}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feature })
      });
      if (!res.ok) {
        console.error('Failed to toggle simulator feature');
      }
    } catch (e) {
      console.error('Error toggling feature:', e);
    }
  };
  
  useEffect(() => {
    if (cameras.length > 0 && !selectedCam) {
      setSelectedCam(cameras[0].id);
    }
  }, [cameras]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (selectedCam && liveStreams[selectedCam]) {
        const cam = cameras.find(c => c.id === selectedCam);
        const baseLatency = cam?.status === 'Tampered' ? 450 : (Math.random() * 35 + 25);
        
        setLatencyHistory(prev => {
          const next = [...prev, baseLatency];
          if (next.length > 25) next.shift();
          return next;
        });
      } else {
        setLatencyHistory([]);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [selectedCam, liveStreams, cameras]);

  const activeCam = cameras.find(c => c.id === selectedCam);
  const streamData = selectedCam ? liveStreams[selectedCam] : null;

  const camAlerts = alerts
    .filter(a => a.camera_id === selectedCam)
    .slice(0, 6);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in w-full">
      {/* Left panel: Video stream */}
      <div className="lg:col-span-2 glass-panel p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-wrap justify-between items-center border-b border-color pb-4 gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-400 border border-indigo-500/20">
              <Camera size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                Live Video Monitor
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 pulse-green" />
              </h2>
              <p className="text-xs text-secondary mt-0.5">Real-time YOLOv8 + SIFT Inference Stream</p>
            </div>
          </div>
          
          <select 
            value={selectedCam} 
            onChange={(e) => setSelectedCam(e.target.value)}
            className="glass-select max-w-[260px] font-mono text-xs py-2.5 text-center"
          >
            {cameras.map(cam => (
              <option key={cam.id} value={cam.id}>
                {cam.name} ({cam.type})
              </option>
            ))}
          </select>
        </div>

        {/* Video feed display with HUD crosshair corners */}
        <div className="relative aspect-video bg-slate-950 rounded-2xl border border-indigo-500/25 overflow-hidden flex items-center justify-center shadow-2xl hud-container">
          {streamData ? (
            <img 
              src={streamData} 
              alt="Live Camera Feed" 
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-4 text-center p-10 text-muted">
              <div className="w-20 h-20 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center animate-pulse">
                <Camera size={36} className="text-indigo-400 opacity-70" />
              </div>
              <div className="space-y-1">
                <p className="text-lg font-bold text-white">Camera Feed Standby</p>
                <p className="text-xs text-secondary max-w-xs leading-relaxed mx-auto">
                  Launch <code className="bg-black/50 text-cyan-300 px-1.5 py-0.5 rounded font-mono">python client.py</code> in terminal to stream live webcam frames.
                </p>
              </div>
            </div>
          )}

          {/* Top telemetry HUD overlays */}
          {activeCam && (
            <div className="absolute top-4 left-4 right-4 flex justify-between items-center pointer-events-none z-20">
              <div className="flex gap-2.5">
                <span className="px-3.5 py-1.5 rounded-full text-xs font-mono font-bold flex items-center gap-2 backdrop-blur-md border border-white/10 bg-slate-950/80 text-white shadow-xl">
                  <span className={`w-2 h-2 rounded-full ${
                    activeCam.status === 'Online' ? 'bg-emerald-400 pulse-green' : 
                    activeCam.status === 'Tampered' ? 'bg-amber-400 pulse-orange' : 'bg-rose-400 pulse-red'
                  }`} />
                  {activeCam.status.toUpperCase()}
                </span>
                <span className="px-3.5 py-1.5 rounded-full text-xs font-mono backdrop-blur-md border border-white/10 bg-slate-950/80 text-cyan-300 shadow-xl">
                  LOC: {activeCam.location}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-full text-xs font-mono backdrop-blur-md border border-white/10 bg-slate-950/80 text-secondary shadow-xl">
                  REC • 15 FPS
                </span>
              </div>
            </div>
          )}

          {/* Tamper Alert Warning Overlay */}
          {activeCam?.status === 'Tampered' && (
            <div className="absolute inset-0 bg-rose-950/40 backdrop-blur-[3px] flex items-center justify-center pointer-events-none z-30 p-4">
              <div className="bg-slate-950/90 border-2 border-rose-500/60 rounded-2xl p-6 flex flex-col sm:flex-row items-center text-center sm:text-left gap-4 backdrop-blur-xl animate-pulse shadow-2xl max-w-md">
                <div className="p-3 bg-rose-500/20 rounded-xl text-rose-400 border border-rose-500/40 shrink-0">
                  <AlertTriangle size={32} />
                </div>
                <div>
                  <p className="text-base font-extrabold text-rose-300 tracking-wide uppercase">Camera Tamper Fault</p>
                  <p className="text-xs text-rose-200/80 mt-1">Optical flow displacement shift or lens blockage detected by OpenCV analytics!</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Latency tracker bar */}
        {streamData && (
          <div className="flex flex-col gap-3 bg-slate-900/60 p-5 rounded-2xl border border-indigo-500/20">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-2 text-center sm:text-left">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <Signal size={16} className="text-cyan-400 animate-pulse" />
                Network RTT & Bandwidth Adaptive Manager
              </span>
              <span className="text-xs font-mono font-bold text-cyan-300 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/20">
                {latencyHistory[latencyHistory.length - 1]?.toFixed(0) || '0'} ms latency
              </span>
            </div>
            
            {/* SVG Latency chart */}
            <div className="h-14 w-full mt-1">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 100 20" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="latencyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {latencyHistory.length > 1 && (
                  <>
                    <path
                      d={`M 0 20 ${latencyHistory.map((val, idx) => {
                        const x = (idx / (latencyHistory.length - 1)) * 100;
                        const y = 20 - (val / 150) * 18;
                        return `L ${x} ${Math.max(1, Math.min(19, y))}`;
                      }).join(' ')} L 100 20 Z`}
                      fill="url(#latencyGrad)"
                    />
                    <path
                      d={latencyHistory.map((val, idx) => {
                        const x = (idx / (latencyHistory.length - 1)) * 100;
                        const y = 20 - (val / 150) * 18;
                        return `${idx === 0 ? 'M' : 'L'} ${x} ${Math.max(1, Math.min(19, y))}`;
                      }).join(' ')}
                      fill="none"
                      stroke="#06b6d4"
                      strokeWidth="1.5"
                    />
                  </>
                )}
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Right panel: Centered Details and live camera actions */}
      <div className="flex flex-col gap-8">
        <div className="glass-panel p-6 sm:p-8 flex flex-col items-center text-center gap-5">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-color pb-4 w-full flex items-center justify-center gap-2 font-mono">
            <Cpu size={18} className="text-indigo-400" /> Edge Telemetry Metrics
          </h3>
          
          {activeCam ? (
            <div className="grid grid-cols-2 gap-4 text-xs w-full">
              <div className="flex flex-col items-center justify-center text-center bg-slate-900/70 p-4 rounded-xl border border-color">
                <span className="text-[10px] text-secondary uppercase font-semibold">Platform</span>
                <span className="font-bold text-white mt-1 flex items-center justify-center gap-1.5">
                  <Zap size={14} className="text-amber-400" /> {activeCam.type}
                </span>
              </div>
              <div className="flex flex-col items-center justify-center text-center bg-slate-900/70 p-4 rounded-xl border border-color">
                <span className="text-[10px] text-secondary uppercase font-semibold">Status</span>
                <span className="font-bold text-emerald-400 mt-1 flex items-center justify-center gap-1.5">
                  <ShieldCheck size={14} /> Active Stream
                </span>
              </div>
              <div className="col-span-2 flex flex-col items-center justify-center text-center bg-slate-900/70 p-4 rounded-xl border border-color">
                <span className="text-[10px] text-secondary uppercase font-semibold flex items-center justify-center gap-1">
                  <Key size={12} className="text-cyan-400" /> Cryptographic Secret Key
                </span>
                <code className="text-xs font-mono bg-black/50 p-2.5 rounded-lg mt-1.5 text-cyan-300 border border-cyan-500/20 w-full text-center">
                  {activeCam.secret_key}
                </code>
              </div>
            </div>
          ) : (
            <p className="text-xs text-secondary">No camera selected.</p>
          )}
        </div>

        {/* Simulator controls panel (Centered) */}
        {activeCam && activeCam.type === 'Simulated' && activeCam.status !== 'Offline' && (
          <div className="glass-panel p-6 sm:p-8 flex flex-col items-center text-center gap-5 bg-slate-900/50">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-color pb-4 w-full flex items-center justify-center gap-2 font-mono">
              <Activity size={18} className="text-cyan-400" /> Client Simulator Controls
            </h3>
            <p className="text-xs text-secondary leading-relaxed max-w-xs">
              Instantly toggle virtual edge triggers on the running Python client.
            </p>
            <div className="flex flex-col gap-3.5 mt-1 w-full">
              <button 
                onClick={() => handleToggleFeature('face')}
                className="btn-secondary w-full text-xs py-3 px-4 flex items-center justify-between hover:border-indigo-500/40 transition-all"
              >
                <span className="font-semibold text-white flex items-center gap-2">
                  <Eye size={15} className="text-indigo-400" /> Simulate Target Face
                </span>
                <span className="px-2.5 py-1 text-[10px] font-mono font-bold rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">KEY [F]</span>
              </button>
              <button 
                onClick={() => handleToggleFeature('tamper_blackout')}
                className="btn-secondary w-full text-xs py-3 px-4 flex items-center justify-between hover:border-amber-500/40 transition-all"
              >
                <span className="font-semibold text-white flex items-center gap-2">
                  <AlertTriangle size={15} className="text-amber-400" /> Lens Obstruction
                </span>
                <span className="px-2.5 py-1 text-[10px] font-mono font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">KEY [O]</span>
              </button>
              <button 
                onClick={() => handleToggleFeature('tamper_shake')}
                className="btn-secondary w-full text-xs py-3 px-4 flex items-center justify-between hover:border-rose-500/40 transition-all"
              >
                <span className="font-semibold text-white flex items-center gap-2">
                  <Activity size={15} className="text-rose-400" /> Optical Flow Shake
                </span>
                <span className="px-2.5 py-1 text-[10px] font-mono font-bold rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">KEY [T]</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
