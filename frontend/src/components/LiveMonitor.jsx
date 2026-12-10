import React, { useState, useEffect } from 'react';
import { API_BASE_URL, WS_BASE_URL, assetUrl } from '../config';

export default function LiveMonitor({ cameras, liveStreams, alerts, targets = [], setTab }) {
  const [selectedCam, setSelectedCam] = useState('');
  const [isSimulatingFace, setIsSimulatingFace] = useState(false);
  const [isSimulatingCover, setIsSimulatingCover] = useState(false);
  const [isSimulatingShake, setIsSimulatingShake] = useState(false);
  const [toggleLoading, setToggleLoading] = useState(false);

  useEffect(() => {
    if (cameras.length > 0 && !selectedCam) {
      setSelectedCam(cameras[0].id);
    }
  }, [cameras, selectedCam]);

  const activeCam = cameras.find(c => c.id === selectedCam) || cameras[0];
  const streamData = activeCam ? liveStreams[activeCam.id] : null;

  // Show up to 10 recent detections to nicely fill the vertical space
  const camAlerts = alerts
    .filter(a => !selectedCam || a.camera_id === selectedCam)
    .slice(0, 10);

  const uncertainCount = alerts.filter(a => a.status === 'Uncertain').length;

  const handleToggle = async (feature) => {
    if (!activeCam) return;
    setToggleLoading(true);
    try {
      if (feature === 'face') setIsSimulatingFace(prev => !prev);
      if (feature === 'tamper_blackout') setIsSimulatingCover(prev => !prev);
      if (feature === 'tamper_shake') setIsSimulatingShake(prev => !prev);

      await fetch(`${API_BASE_URL}/api/cameras/${activeCam.id}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feature })
      });
    } catch (e) {
      console.error('Failed to toggle camera feature:', e);
    } finally {
      setToggleLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 w-full">
      
      {/* Active Learning Notice (if pending) */}
      {uncertainCount > 0 && (
        <div className="p-4 sm:p-5 px-6 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs text-amber-600 dark:text-amber-400">
          <span>
            <strong>Active Learning Notice:</strong> {uncertainCount} detection{uncertainCount > 1 ? 's require' : ' requires'} verification.
          </span>
          <button 
            onClick={() => setTab('review')}
            className="btn btn-secondary text-xs py-1.5 px-3.5 font-semibold"
          >
            Review Queue &rarr;
          </button>
        </div>
      )}

      {/* Main Full-Width Grid: Left is Video + Controls, Right is Specifications + Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-stretch">
        
        {/* Left Column: Live Video Stream & Simulation Controls */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5">
          <div className="panel flex flex-col gap-5">
            
            {/* Stream Header & Camera Selection */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--border)]">
              <div>
                <h2 className="text-base font-bold text-[var(--text-main)]">
                  {activeCam ? activeCam.name : 'Camera Live Feed'}
                </h2>
                <span className="text-xs text-[var(--text-sub)]">
                  Location: {activeCam?.location || 'Main Gate'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className={`tag text-xs ${activeCam?.status === 'Online' ? 'tag-green' : activeCam?.status === 'Tampered' ? 'tag-red' : 'tag-gray'}`}>
                  {activeCam?.status || 'Offline'}
                </span>

                {cameras.length > 1 && (
                  <select
                    value={selectedCam}
                    onChange={(e) => setSelectedCam(e.target.value)}
                    className="form-select text-xs py-1.5 px-3"
                  >
                    {cameras.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.status})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Video Viewport Container */}
            <div className="relative aspect-video w-full bg-black rounded-lg overflow-hidden border border-[var(--border)] flex items-center justify-center shadow-sm">
              {streamData ? (
                <img 
                  src={streamData} 
                  alt="Live Camera Feed"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-8 text-gray-400">
                  <p className="text-sm font-semibold text-gray-200">Camera Feed Standby</p>
                  <p className="text-xs text-gray-400 mt-1 max-w-sm">
                    Start the edge client in your terminal:
                  </p>
                  <code className="mt-2 px-3 py-1 bg-gray-900 border border-gray-800 rounded text-xs font-mono text-gray-300">
                    python iot_client/client.py
                  </code>
                </div>
              )}

              {/* Status Overlay */}
              {streamData && (
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="tag tag-green text-[11px] bg-black/80 font-mono">
                    ● Live 15 FPS
                  </span>
                  {activeCam?.status === 'Tampered' && (
                    <span className="tag tag-red text-[11px] bg-black/85 font-bold">
                      Tamper Alarm
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Simulation & Testing Controls */}
            <div className="p-5 sm:p-6 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] flex flex-col gap-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-main)]">
                  Camera Simulation & Testing Controls
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-mono hidden sm:inline">
                  Keyboard shortcuts: [F] Face • [O] Obstruction • [T] Bump
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => handleToggle('face')}
                  disabled={toggleLoading}
                  className={`btn text-xs py-2.5 px-3 font-medium ${
                    isSimulatingFace ? 'btn-primary' : 'btn-secondary'
                  }`}
                  title="Toggles synthetic face overlay"
                >
                  {isSimulatingFace ? '✓ Face Active' : 'Simulate Target Face'}
                </button>

                <button
                  onClick={() => handleToggle('tamper_blackout')}
                  disabled={toggleLoading}
                  className={`btn text-xs py-2.5 px-3 font-medium ${
                    isSimulatingCover ? 'btn-danger' : 'btn-secondary'
                  }`}
                  title="Simulates camera lens obstruction"
                >
                  {isSimulatingCover ? '✓ Lens Blocked' : 'Simulate Covered Lens'}
                </button>

                <button
                  onClick={() => handleToggle('tamper_shake')}
                  disabled={toggleLoading}
                  className={`btn text-xs py-2.5 px-3 font-medium ${
                    isSimulatingShake ? 'btn-danger' : 'btn-secondary'
                  }`}
                  title="Simulates camera displacement movement"
                >
                  {isSimulatingShake ? '✓ Motion Active' : 'Simulate Camera Bump'}
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Right Column: Camera Specifications & Recent Detections List */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-5 h-full">
          
          {/* Camera Specifications & System State */}
          <div className="panel flex flex-col gap-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-sub)]">
              Camera Specifications & Status
            </h3>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)]">
                <span className="text-[10px] text-[var(--text-sub)] uppercase block">Status</span>
                <span className="font-semibold text-[var(--text-main)]">
                  {activeCam?.status || 'Offline'}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)]">
                <span className="text-[10px] text-[var(--text-sub)] uppercase block">Protocol</span>
                <span className="font-semibold text-[var(--text-main)]">
                  WebSocket ({WS_BASE_URL.startsWith('wss://') ? 'wss://' : 'ws://'})
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)]">
                <span className="text-[10px] text-[var(--text-sub)] uppercase block">Packet Security</span>
                <span className="font-semibold text-[var(--text-main)]">
                  HMAC-SHA256
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)]">
                <span className="text-[10px] text-[var(--text-sub)] uppercase block">Resolution / FPS</span>
                <span className="font-semibold text-[var(--text-main)]">
                  640 x 480 @ 15 FPS
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)]">
                <span className="text-[10px] text-[var(--text-sub)] uppercase block">Target Database</span>
                <span className="font-semibold text-[var(--text-main)]">
                  {targets.length} Registered Profile{targets.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)]">
                <span className="text-[10px] text-[var(--text-sub)] uppercase block">Active Learning</span>
                <span className="font-semibold text-amber-500">
                  {uncertainCount} in Review Queue
                </span>
              </div>
            </div>
          </div>

          {/* Recent Detections List - Fills full remaining height */}
          <div className="panel flex flex-col gap-4 flex-1 min-h-[420px]">
            <div className="flex items-center justify-between pb-3.5 border-b border-[var(--border)]">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-sub)]">
                  Recent Detections Feed
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Real-time YOLOv8 & SIFT identification stream
                </span>
              </div>
              <button 
                onClick={() => setTab('logs')}
                className="text-xs text-[var(--primary)] hover:underline font-medium"
              >
                All Logs &rarr;
              </button>
            </div>

            {camAlerts.length > 0 ? (
              <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[520px] pr-1">
                {camAlerts.map(alert => (
                  <div 
                    key={alert.id}
                    className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {alert.snapshot_path ? (
                        <img 
                          src={assetUrl(alert.snapshot_path)}
                          alt="Detection"
                          className="w-11 h-11 rounded object-cover border border-[var(--border)] shrink-0 bg-slate-800"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      ) : (
                        <div className="w-11 h-11 rounded bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center shrink-0 text-gray-400 text-xs">
                          Photo
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[var(--text-main)] truncate">
                          {alert.target_label || 'Detected Target'}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] font-mono">
                          {alert.camera_name || alert.camera_id} • {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`tag text-[10px] ${
                        alert.status === 'Confirmed' ? 'tag-green' :
                        alert.status === 'Uncertain' ? 'tag-yellow' : 'tag-red'
                      }`}>
                        {alert.status === 'Confirmed' ? `${Math.round((alert.confidence || 0.8) * 100)}% Confirmed` :
                         alert.status === 'Uncertain' ? 'Needs Review' : 'Tamper'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[var(--text-muted)] text-xs">
                <p className="font-medium text-[var(--text-main)]">No detections recorded yet</p>
                <p className="text-[11px] mt-1">Use the "Simulate Target Face" button on the left to test recognition.</p>
              </div>
            )}

            <div className="pt-3 border-t border-[var(--border)] mt-auto flex justify-end">
              <button
                onClick={() => setTab('logs')}
                className="btn btn-secondary text-xs py-1.5 px-3 w-full"
              >
                View Full Audit Logs Ledger
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
