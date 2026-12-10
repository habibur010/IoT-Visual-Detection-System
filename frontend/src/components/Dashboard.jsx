import React from 'react';
import { Camera, ShieldAlert, Cpu, AlertOctagon, Radio, ArrowUpRight, Zap, CheckCircle2, SlidersHorizontal, Activity } from 'lucide-react';
import { WS_BASE_URL, assetUrl } from '../config';

export default function Dashboard({ cameras, targets, alerts, isConnected, setTab }) {
  const onlineCams = cameras.filter(c => c.status === 'Online').length;
  const activeTargetsCount = targets.length;
  const totalAlertsCount = alerts.length;
  const recentAlerts = alerts.slice(0, 6);

  return (
    <div className="flex flex-col gap-8 animate-fade-in w-full">
      {/* Tactical Hero Banner Card */}
      <div className="glass-panel p-6 sm:p-8 relative overflow-hidden bg-gradient-to-r from-indigo-950/70 via-slate-900/90 to-slate-950 border border-indigo-500/30 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-0.5 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-2 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
                Raspberry Pi 5 Hub Gateway
              </span>
              <span className="text-xs text-muted font-mono">• Hybrid CV Framework</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white font-secondary leading-tight">
              Smart Visual Detection <span className="text-gradient-primary">Command Center</span>
            </h1>

            <p className="text-xs sm:text-sm text-secondary leading-relaxed max-w-2xl">
              Real-time YOLOv8 object detection, SIFT keypoint descriptor matching, OpenCV optical tamper analytics, and human-in-the-loop active learning verification loop.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0 w-full md:w-auto">
            <button
              onClick={() => setTab('feeds')}
              className="btn-primary btn-shimmer text-xs px-5 py-3 shadow-xl shadow-indigo-500/25 flex items-center justify-center gap-2 font-bold w-full sm:w-auto"
            >
              <Camera size={16} />
              Open Camera Stream
            </button>
            <button
              onClick={() => setTab('targets')}
              className="btn-secondary text-xs px-5 py-3 flex items-center justify-center gap-2 font-bold w-full sm:w-auto"
            >
              <Cpu size={16} />
              Target Profiles
            </button>
          </div>
        </div>
      </div>

      {/* System Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="stat-card p-5 flex items-center gap-4 group">
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
            <Radio size={22} className={isConnected ? 'animate-pulse' : ''} />
          </div>
          <div>
            <span className="text-[11px] text-secondary font-bold uppercase tracking-wider block">Gateway Connection</span>
            <div className={`text-lg font-extrabold flex items-center gap-2 mt-0.5 ${isConnected ? 'text-emerald-400' : 'text-rose-400'}`}>
              <span className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-emerald-500 pulse-green' : 'bg-rose-500 pulse-red'}`} />
              {isConnected ? 'WebSocket Online' : 'Connecting...'}
            </div>
            <p className="text-[10px] text-muted font-mono mt-0.5">{WS_BASE_URL}/ws/dashboard</p>
          </div>
        </div>

        <div className="stat-card p-5 flex items-center gap-4 group">
          <div className="p-3.5 bg-cyan-500/10 rounded-2xl text-cyan-400 border border-cyan-500/20 shrink-0">
            <Camera size={22} />
          </div>
          <div>
            <span className="text-[11px] text-secondary font-bold uppercase tracking-wider block">IoT Camera Nodes</span>
            <div className="text-2xl font-extrabold text-white mt-0.5 flex items-baseline gap-1.5">
              {onlineCams} <span className="text-xs font-normal text-secondary">/ {cameras.length} active</span>
            </div>
            <p className="text-[10px] text-cyan-400 font-semibold mt-0.5 flex items-center gap-1">
              <Zap size={12} /> 15+ FPS libcamera stream
            </p>
          </div>
        </div>

        <div className="stat-card p-5 flex items-center gap-4 group">
          <div className="p-3.5 bg-purple-500/10 rounded-2xl text-purple-400 border border-purple-500/20 shrink-0">
            <Cpu size={22} />
          </div>
          <div>
            <span className="text-[11px] text-secondary font-bold uppercase tracking-wider block">SIFT Descriptors</span>
            <div className="text-2xl font-extrabold text-white mt-0.5 flex items-baseline gap-1.5">
              {activeTargetsCount} <span className="text-xs font-normal text-secondary">trained profiles</span>
            </div>
            <p className="text-[10px] text-purple-400 font-semibold mt-0.5 flex items-center gap-1">
              <Activity size={12} /> 10x spatial augmentation
            </p>
          </div>
        </div>

        <div className="stat-card p-5 flex items-center gap-4 group">
          <div className="p-3.5 bg-rose-500/10 rounded-2xl text-rose-400 border border-rose-500/20 shrink-0">
            <ShieldAlert size={22} />
          </div>
          <div>
            <span className="text-[11px] text-secondary font-bold uppercase tracking-wider block">Logged Detections</span>
            <div className="text-2xl font-extrabold text-white mt-0.5">
              {totalAlertsCount}
            </div>
            <p className="text-[10px] text-rose-400 font-semibold mt-0.5 flex items-center gap-1">
              <CheckCircle2 size={12} /> HMAC-SHA256 authenticated
            </p>
          </div>
        </div>
      </div>

      {/* Centered Main Grid Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          {/* Registered Camera Terminals */}
          <div className="glass-panel p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row justify-between items-center border-b border-color pb-4 gap-3 text-center sm:text-left">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
                <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Registered IoT Camera Terminals</h2>
              </div>
              <button
                onClick={() => setTab('feeds')}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1 transition-colors"
              >
                View Camera Feeds <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {cameras.map(cam => (
                <div 
                  key={cam.id} 
                  className="bg-slate-900/70 border border-indigo-500/15 rounded-2xl p-5 flex flex-col items-center text-center justify-center group hover:border-cyan-500/40 hover:bg-slate-900/90 transition-all duration-300 shadow-lg space-y-3"
                >
                  <div className={`p-3.5 rounded-2xl border ${
                    cam.status === 'Online' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                    cam.status === 'Tampered' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                    'bg-rose-500/10 border-rose-500/20 text-rose-400'
                  }`}>
                    <Camera size={24} />
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors">{cam.name}</h4>
                    <p className="text-xs text-secondary mt-1 flex items-center justify-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-secondary" /> {cam.location}
                    </p>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <span className={`px-3.5 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      cam.status === 'Online' ? 'badge-confirmed' :
                      cam.status === 'Tampered' ? 'badge-uncertain' :
                      'badge-critical'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        cam.status === 'Online' ? 'bg-emerald-400 pulse-green' :
                        cam.status === 'Tampered' ? 'bg-amber-400 pulse-orange' :
                        'bg-rose-400 pulse-red'
                      }`} />
                      {cam.status}
                    </span>
                    <span className="text-[10px] text-muted font-mono mt-0.5">ID: {cam.id}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Academic Demonstration Guide */}
          <div className="glass-panel p-6 sm:p-8 flex flex-col gap-6 bg-slate-900/50">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-color pb-4 gap-3">
              <h2 className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-2 font-mono">
                <SlidersHorizontal size={16} /> Evaluation Defense Walkthrough
              </h2>
              <span className="text-xs bg-indigo-500/15 text-indigo-300 px-3 py-1 rounded-full font-mono font-bold border border-indigo-500/25 shrink-0">Grade 'O' Criteria</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
              <div className="flex flex-col items-start text-left bg-slate-800/40 p-5 rounded-2xl border border-indigo-500/15 hover:border-indigo-500/30 transition-all space-y-2.5">
                <span className="text-[10px] text-indigo-400 font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-500/15">STEP 01</span>
                <span className="font-bold text-white text-sm">Target Profile</span>
                <p className="text-secondary text-xs leading-relaxed">
                  Go to <b>Target Profiles</b> tab and upload a reference photo. SIFT computes 128-dim invariant descriptors instantly.
                </p>
              </div>

              <div className="flex flex-col items-start text-left bg-slate-800/40 p-5 rounded-2xl border border-indigo-500/15 hover:border-indigo-500/30 transition-all space-y-2.5">
                <span className="text-[10px] text-cyan-400 font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-cyan-500/15">STEP 02</span>
                <span className="font-bold text-white text-sm">Simulate Stream</span>
                <p className="text-secondary text-xs leading-relaxed">
                  Run <code className="bg-black/50 text-cyan-300 px-1.5 py-0.5 rounded font-mono">python client.py</code> in terminal. Press <b>`f`</b> for face match, <b>`o`</b> for lens block, or <b>`t`</b> for shake!
                </p>
              </div>

              <div className="flex flex-col items-start text-left bg-slate-800/40 p-5 rounded-2xl border border-indigo-500/15 hover:border-indigo-500/30 transition-all space-y-2.5">
                <span className="text-[10px] text-emerald-400 font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15">STEP 03</span>
                <span className="font-bold text-white text-sm">Active Learning</span>
                <p className="text-secondary text-xs leading-relaxed">
                  Borderline matches (55%-70%) prompt verification. Click <b>Approve</b> to re-train descriptor vectors dynamically!
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Centered Live Detection Feed */}
        <div className="glass-panel p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex justify-between items-center border-b border-color pb-4">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2 font-mono">
              <ShieldAlert size={18} className="text-rose-400" /> Live Detection Feed
            </h2>
            <button
              onClick={() => setTab('logs')}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-bold transition-colors"
            >
              See All Logs →
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-4 overflow-y-auto max-h-[460px] pr-1">
            {recentAlerts.length > 0 ? (
              recentAlerts.map(alert => (
                <div
                  key={alert.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between text-center sm:text-left gap-4 transition-all duration-300 ${
                    alert.status === 'Tamper Detected' || alert.priority === 'Critical'
                      ? 'bg-rose-950/30 border-rose-500/40 hover:border-rose-500/70'
                      : alert.status === 'Uncertain'
                      ? 'bg-amber-950/30 border-amber-500/40 hover:border-amber-500/70'
                      : 'bg-slate-900/60 border-indigo-500/20 hover:border-indigo-500/40'
                  }`}
                >
                  {alert.snapshot_path ? (
                    <img
                      src={assetUrl(alert.snapshot_path)}
                      alt="Detection Snapshot"
                      className="w-16 h-16 object-cover rounded-xl border border-white/10 shadow-lg shrink-0 mx-auto sm:mx-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-slate-800 flex items-center justify-center text-muted shrink-0 border border-white/10 mx-auto sm:mx-0">
                      <AlertOctagon size={24} />
                    </div>
                  )}

                  <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start text-center sm:text-left">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-white truncate">{alert.target_label}</p>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                        alert.priority === 'Critical' ? 'bg-rose-500/20 text-rose-300' : 'bg-cyan-500/20 text-cyan-300'
                      }`}>
                        {alert.priority}
                      </span>
                    </div>
                    <p className="text-xs text-secondary mt-1 truncate flex items-center gap-1">
                      <Camera size={12} className="text-muted" /> {alert.camera_name}
                    </p>
                  </div>

                  <div className="text-center sm:text-right shrink-0">
                    <span className="text-[10px] text-muted font-mono block">
                      {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                    {alert.confidence > 0 && (
                      <div className="mt-1.5 flex flex-col items-center sm:items-end">
                        <span className="text-xs font-mono font-extrabold text-cyan-300 block">
                          {(alert.confidence * 100).toFixed(0)}%
                        </span>
                        <div className="w-14 h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                          <div
                            className={`h-full ${alert.confidence >= 0.7 ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            style={{ width: `${alert.confidence * 100}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-muted">
                <ShieldAlert size={40} className="opacity-20 mb-2" />
                <p className="text-xs font-bold text-white">System Idle</p>
                <p className="text-[11px] text-secondary mt-1">Ready for live target detection.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
