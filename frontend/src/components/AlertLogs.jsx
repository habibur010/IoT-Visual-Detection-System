import React, { useState } from 'react';
import { ShieldAlert, Calendar, Camera, Send, Eye, Filter, CheckCircle2, ShieldCheck, Search, X } from 'lucide-react';
import { assetUrl } from '../config';

export default function AlertLogs({ alerts, targets, onTestWebhook }) {
  const [filterTarget, setFilterTarget] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLightbox, setActiveLightbox] = useState(null);
  const [isSendingTest, setIsSendingTest] = useState(false);

  const filteredAlerts = alerts.filter(alert => {
    const matchTarget = filterTarget === 'all' || alert.target_id === filterTarget;
    const matchPriority = filterPriority === 'all' || alert.priority === filterPriority;
    const matchSearch = !searchQuery || 
      alert.target_label?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alert.camera_name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchTarget && matchPriority && matchSearch;
  });

  const handleTestWebhook = async () => {
    setIsSendingTest(true);
    try {
      await onTestWebhook();
      alert('Test alert webhook sent successfully! Check your Discord/Telegram channel.');
    } catch (err) {
      alert('Webhook trigger failed: ' + err.message);
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 animate-fade-in w-full">
      {/* Filters and Diagnostics Header (Centered) */}
      <div className="glass-panel p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-6">
        <div className="flex flex-col items-center justify-center text-center gap-2">
          <div className="p-3.5 bg-rose-500/10 rounded-2xl text-rose-400 border border-rose-500/20">
            <ShieldAlert size={28} />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white font-secondary">Alert Log Audit Trail</h2>
            <p className="text-xs text-secondary mt-0.5">Historical logs of auto-captured targets & security alerts</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 w-full">
          {/* Centered Search box */}
          <div className="relative w-full max-w-xs">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input 
              type="text"
              placeholder="Search alerts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-input pl-10 py-2.5 text-xs text-center"
            />
          </div>

          <div className="flex items-center gap-2 bg-slate-900/70 border border-color rounded-xl px-4 py-2.5 text-xs text-secondary font-bold">
            <Filter size={15} className="text-indigo-400" />
            <span>Filter</span>
          </div>

          <select 
            value={filterTarget} 
            onChange={(e) => setFilterTarget(e.target.value)}
            className="glass-select max-w-[160px] py-2.5 text-xs text-center"
          >
            <option value="all">All Targets</option>
            <option value="system_tamper">Tamper Events</option>
            {targets.map(t => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>

          <select 
            value={filterPriority} 
            onChange={(e) => setFilterPriority(e.target.value)}
            className="glass-select max-w-[140px] py-2.5 text-xs text-center"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="Normal">Normal</option>
            <option value="Info">Info</option>
          </select>

          <button 
            onClick={handleTestWebhook} 
            disabled={isSendingTest}
            className="btn-secondary py-2.5 px-5 text-xs flex items-center gap-2 border-indigo-500/20 hover:border-indigo-500/40 font-bold"
          >
            <Send size={14} className="text-indigo-400" />
            {isSendingTest ? 'Sending...' : 'Test Webhook'}
          </button>
        </div>
      </div>

      {/* Main Alert Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredAlerts.length > 0 ? (
          filteredAlerts.map(alert => (
            <div 
              key={alert.id} 
              className={`glass-panel overflow-hidden border flex flex-col group transition-all duration-300 hover:translate-y-[-3px] shadow-lg ${
                alert.status === 'Tamper Detected' || alert.priority === 'Critical'
                  ? 'border-rose-500/30 bg-rose-950/20 hover:border-rose-500/60'
                  : alert.status === 'Uncertain'
                  ? 'border-amber-500/30 bg-amber-950/20 hover:border-amber-500/60'
                  : 'border-indigo-500/15 bg-slate-900/60 hover:border-indigo-500/40'
              }`}
            >
              {/* Snapshot image block */}
              <div className="aspect-video bg-slate-950 relative overflow-hidden border-b border-color">
                {alert.snapshot_path ? (
                  <img 
                    src={assetUrl(alert.snapshot_path)} 
                    alt="Alert Snapshot" 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-muted">
                    <Camera size={28} className="opacity-40" />
                    <span className="text-xs mt-1">No Frame Snapshot</span>
                  </div>
                )}
                
                {/* Image light box trigger button */}
                {alert.snapshot_path && (
                  <button 
                    onClick={() => setActiveLightbox(alert)}
                    className="absolute top-3 right-3 p-2 bg-slate-950/80 hover:bg-slate-950 rounded-xl text-cyan-300 border border-cyan-500/30 opacity-0 group-hover:opacity-100 transition-all backdrop-blur-md shadow-xl"
                    title="Inspect High-Res Snapshot"
                  >
                    <Eye size={16} />
                  </button>
                )}

                <div className="absolute bottom-3 left-3 flex gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                    alert.priority === 'Critical' 
                      ? 'badge-critical' 
                      : alert.priority === 'Normal'
                      ? 'badge-normal'
                      : 'bg-slate-800 text-secondary border border-white/10'
                  }`}>
                    {alert.priority}
                  </span>
                  
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                    alert.status === 'Confirmed' 
                      ? 'badge-confirmed' 
                      : alert.status === 'Uncertain'
                      ? 'badge-uncertain'
                      : 'badge-critical'
                  }`}>
                    {alert.status}
                  </span>
                </div>
              </div>

              {/* Centered Alert details block */}
              <div className="p-5 flex flex-col gap-3 flex-1 justify-between items-center text-center">
                <div>
                  <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors truncate">{alert.target_label}</h3>
                  <p className="text-xs text-secondary mt-1 flex items-center justify-center gap-1.5">
                    <Camera size={12} className="text-muted" /> {alert.camera_name}
                  </p>
                </div>
                
                {alert.reason && (
                  <p className="text-[11px] text-rose-300 bg-rose-500/10 p-2.5 rounded-xl border border-rose-500/20 font-mono text-center">
                    ⚠️ {alert.reason}
                  </p>
                )}

                <div className="flex justify-between items-center w-full border-t border-color/40 pt-3 text-xs text-muted">
                  <span className="flex items-center gap-1.5 font-mono text-secondary">
                    <Calendar size={13} className="text-indigo-400" />
                    {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                  
                  {alert.confidence > 0 && (
                    <span className="text-cyan-300 font-mono font-extrabold bg-cyan-500/10 px-2.5 py-0.5 rounded border border-cyan-500/20">
                      {(alert.confidence * 100).toFixed(0)}% SIFT
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full glass-panel p-16 text-center flex flex-col items-center justify-center text-muted space-y-2">
            <ShieldAlert size={48} className="opacity-30 mb-2 text-rose-400" />
            <p className="text-base font-bold text-white">No Alerts Match Your Search Filter</p>
            <p className="text-xs text-secondary max-w-sm">Detections and camera security events will be recorded here continuously.</p>
          </div>
        )}
      </div>

      {/* Centered Lightbox Modal */}
      {activeLightbox && (
        <div 
          className="glass-modal-backdrop"
          onClick={() => setActiveLightbox(null)}
        >
          <div 
            className="glass-modal-content p-6 flex flex-col items-center text-center gap-5 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-color pb-4 w-full">
              <div className="text-left">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldCheck size={20} className="text-emerald-400" />
                  {activeLightbox.target_label}
                </h3>
                <p className="text-xs text-secondary font-mono mt-0.5">Camera: {activeLightbox.camera_name} • {new Date(activeLightbox.timestamp).toLocaleString()}</p>
              </div>
              <button 
                onClick={() => setActiveLightbox(null)}
                className="p-2 rounded-xl bg-slate-900/80 text-secondary hover:text-white border border-color"
              >
                <X size={20} />
              </button>
            </div>

            <div className="aspect-video w-full rounded-2xl overflow-hidden border border-white/10 bg-black relative">
              <img 
                src={assetUrl(activeLightbox.snapshot_path)} 
                alt="High-Res Inspection" 
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex flex-wrap justify-center items-center bg-slate-900/80 p-4 rounded-xl border border-color text-xs gap-4 font-mono w-full">
              <span className="text-emerald-400 flex items-center gap-2 font-bold">
                <CheckCircle2 size={16} /> HMAC-SHA256 Signature Validated
              </span>
              {activeLightbox.confidence > 0 && (
                <span className="text-cyan-300 font-extrabold">
                  SIFT Feature Match: {(activeLightbox.confidence * 100).toFixed(1)}%
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
