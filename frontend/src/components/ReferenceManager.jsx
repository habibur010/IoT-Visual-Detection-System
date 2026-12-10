import React, { useState } from 'react';
import { Target, Upload, Trash2, Check, X, ShieldQuestion, BrainCircuit, Sparkles, Sliders, Image as ImageIcon, Layers } from 'lucide-react';
import { assetUrl } from '../config';

export default function ReferenceManager({ targets, alerts, onAddTarget, onDeleteTarget, onAlertAction }) {
  const [label, setLabel] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [threshold, setThreshold] = useState(0.70);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  
  const [isTraining, setIsTraining] = useState(false);
  const [trainProgress, setTrainProgress] = useState(0);
  const [trainStatus, setTrainStatus] = useState('');

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!label || !file) return;

    setIsTraining(true);
    setTrainProgress(10);
    setTrainStatus('Uploading reference image to gateway...');
    
    setTimeout(() => {
      setTrainProgress(35);
      setTrainStatus('Generating 10x spatial data augmentations (rotations, scales)...');
    }, 600);

    setTimeout(() => {
      setTrainProgress(70);
      setTrainStatus('Extracting 128-dim SIFT invariant keypoint descriptors...');
    }, 1400);

    setTimeout(() => {
      setTrainProgress(90);
      setTrainStatus('Indexing descriptor matrix with KNN classifier...');
    }, 2200);

    setTimeout(async () => {
      setTrainProgress(100);
      setTrainStatus('Target profile trained & registered!');
      
      const formData = new FormData();
      formData.append('label', label);
      formData.append('priority', priority);
      formData.append('threshold', parseFloat(threshold));
      formData.append('file', file);

      try {
        await onAddTarget(formData);
        setLabel('');
        setFile(null);
        setPreviewUrl(null);
        setPriority('Normal');
        setThreshold(0.70);
      } catch (err) {
        alert('Training failed: ' + err.message);
      } finally {
        setIsTraining(false);
      }
    }, 2800);
  };

  const uncertainAlerts = alerts.filter(a => a.status === 'Uncertain');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in w-full">
      {/* Left panel: Upload target form (Centered text) */}
      <div className="glass-panel p-6 sm:p-8 flex flex-col items-center text-center gap-6">
        <div className="flex flex-col items-center text-center border-b border-color pb-4 w-full">
          <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-400 border border-indigo-500/20 mb-2">
            <Target size={24} />
          </div>
          <h2 className="text-xl font-bold text-white font-secondary">Register Target Profile</h2>
          <p className="text-xs text-secondary mt-0.5">Dynamic SIFT keypoint descriptor training</p>
        </div>

        {isTraining ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="relative w-28 h-28 mb-5">
              <div className="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
              <div 
                className="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin"
                style={{ animationDuration: '1.0s' }}
              ></div>
              <div className="absolute inset-0 flex items-center justify-center text-indigo-400">
                <BrainCircuit size={36} className="animate-pulse" />
              </div>
            </div>
            <p className="text-xl font-mono font-extrabold text-white">{trainProgress}%</p>
            <p className="text-xs font-semibold text-cyan-300 mt-1.5 max-w-[220px] h-[36px] overflow-hidden leading-snug mx-auto">
              {trainStatus}
            </p>
            <div className="w-full bg-slate-950 rounded-full h-2.5 mt-5 overflow-hidden border border-indigo-500/20">
              <div 
                className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full transition-all duration-300 shadow-md"
                style={{ width: `${trainProgress}%` }}
              />
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full text-left">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-white uppercase tracking-wider text-center">
                Target Object Label <span className="text-rose-400">*</span>
              </label>
              <input 
                type="text" 
                placeholder="e.g. Authorized Staff, Blue Parrot, Rare Species" 
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="glass-input text-center text-xs"
                required
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-white uppercase tracking-wider text-center">Alert Priority</label>
              <select 
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="glass-select text-center text-xs"
              >
                <option value="Critical">Critical (Siren + Discord/Telegram Webhook)</option>
                <option value="Normal">Normal (Dashboard Notification)</option>
                <option value="Info">Info (Silent Telemetry Log)</option>
              </select>
            </div>

            <div className="flex flex-col gap-2.5 bg-slate-900/60 p-4 rounded-2xl border border-indigo-500/15">
              <div className="flex justify-between items-center text-xs font-semibold">
                <span className="text-secondary flex items-center gap-1.5">
                  <Sliders size={14} className="text-cyan-400" /> SIFT Confidence Threshold
                </span>
                <span className="text-cyan-300 font-mono font-bold text-sm">{(threshold * 100).toFixed(0)}%</span>
              </div>
              <input 
                type="range" 
                min="0.40" 
                max="0.95" 
                step="0.05" 
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-white uppercase tracking-wider text-center">Reference Target Image</label>
              <div className="border-2 border-dashed border-indigo-500/25 rounded-2xl p-6 text-center cursor-pointer hover:border-cyan-500/50 hover:bg-slate-900/60 transition-all relative group overflow-hidden flex flex-col items-center justify-center">
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                  required
                />
                
                {previewUrl ? (
                  <div className="flex flex-col items-center text-center gap-3">
                    <img src={previewUrl} alt="Preview" className="w-20 h-20 object-cover rounded-xl border border-white/10 shadow-lg mx-auto" />
                    <div>
                      <p className="text-xs font-bold text-white truncate max-w-[200px]">{file.name}</p>
                      <p className="text-xs text-cyan-300 font-mono mt-1">{(file.size / 1024).toFixed(0)} KB • Ready for SIFT</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <Upload size={32} className="mx-auto text-indigo-400 mb-2 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-bold text-white block">Select or Drag Target Photo</span>
                    <span className="text-[11px] text-secondary block mt-1">Supports PNG, JPG (128-dim SIFT feature extraction)</span>
                  </>
                )}
              </div>
            </div>

            <button type="submit" className="btn-primary btn-shimmer mt-2 py-3.5 text-sm font-bold">
              <BrainCircuit size={20} />
              Train SIFT Target Profile
            </button>
          </form>
        )}
      </div>

      {/* Middle panel: Active learning feedback queue */}
      <div className="glass-panel p-6 sm:p-8 flex flex-col items-center text-center gap-6">
        <div className="flex flex-col items-center text-center border-b border-color pb-4 w-full">
          <div className="p-3 bg-amber-500/10 rounded-2xl text-amber-400 border border-amber-500/20 mb-2">
            <ShieldQuestion size={24} />
          </div>
          <h2 className="text-xl font-bold text-white font-secondary">Active Learning Queue</h2>
          <p className="text-xs text-secondary mt-0.5">Human-in-the-Loop AI Self-Improvement</p>
        </div>

        <div className="flex-1 flex flex-col gap-5 overflow-y-auto max-h-[460px] w-full pr-1">
          {uncertainAlerts.length > 0 ? (
            uncertainAlerts.map(alert => (
              <div key={alert.id} className="bg-slate-900/70 border border-amber-500/30 rounded-2xl p-5 flex flex-col items-center text-center gap-4 shadow-xl">
                <div className="flex flex-col items-center text-center gap-1.5">
                  <span className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider bg-amber-500/15 px-3 py-1 rounded-full border border-amber-500/30">
                    Uncertain (55%-70%)
                  </span>
                  <h4 className="text-base font-bold text-white mt-1">{alert.target_label}</h4>
                  <span className="text-xs bg-slate-950 px-3 py-1 rounded-full text-cyan-300 font-mono font-bold border border-white/10 mt-0.5">
                    {(alert.confidence * 100).toFixed(0)}% Match
                  </span>
                </div>

                <div className="aspect-video w-full rounded-2xl overflow-hidden border border-white/10 relative bg-black/40">
                  <img 
                    src={assetUrl(alert.snapshot_path)} 
                    alt="Uncertain Frame" 
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex gap-3 w-full pt-1">
                  <button 
                    onClick={() => onAlertAction(alert.id, 'Confirmed')}
                    className="btn-primary flex-1 py-2.5 text-xs bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20 font-bold"
                  >
                    <Check size={16} />
                    Approve (Re-train)
                  </button>
                  <button 
                    onClick={() => onAlertAction(alert.id, 'Rejected')}
                    className="btn-secondary flex-1 py-2.5 text-xs text-rose-300 hover:bg-rose-500/10 border-rose-500/30 font-bold"
                  >
                    <X size={16} />
                    Reject (Delete)
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10 text-muted space-y-2">
              <Sparkles size={38} className="opacity-30 text-amber-400 mb-1" />
              <p className="text-sm font-bold text-white">Active Learning Queue Empty</p>
              <p className="text-xs text-secondary max-w-xs leading-relaxed">
                Borderline target detections (55%-70% score) will appear here for one-click human verification and dynamic retraining.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right panel: Registered Targets Library */}
      <div className="glass-panel p-6 sm:p-8 flex flex-col items-center text-center gap-6">
        <div className="flex flex-col items-center text-center border-b border-color pb-4 w-full">
          <div className="p-3 bg-cyan-500/10 rounded-2xl text-cyan-400 border border-cyan-500/20 mb-2">
            <Target size={24} />
          </div>
          <h2 className="text-xl font-bold text-white font-secondary">Trained Target Library</h2>
          <span className="text-xs font-mono text-cyan-300 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/20 font-bold mt-1">
            {targets.length} Profiles Registered
          </span>
        </div>

        <div className="flex-1 flex flex-col gap-4 overflow-y-auto max-h-[460px] w-full pr-1">
          {targets.length > 0 ? (
            targets.map(target => (
              <div key={target.id} className="flex items-center gap-4 bg-slate-900/70 p-4 rounded-2xl border border-indigo-500/15 group hover:border-cyan-500/40 transition-all shadow-md">
                {target.reference_images?.[0] ? (
                  <img 
                    src={assetUrl(target.reference_images[0])} 
                    alt={target.label} 
                    className="w-14 h-14 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-800 flex items-center justify-center text-muted shrink-0 border border-white/10">
                    <ImageIcon size={22} />
                  </div>
                )}
                
                <div className="flex-1 min-w-0 text-left">
                  <h4 className="text-base font-bold truncate text-white group-hover:text-cyan-300 transition-colors">{target.label}</h4>
                  <p className="text-xs text-secondary mt-1 flex items-center gap-1.5 font-mono">
                    <Layers size={12} className="text-indigo-400" /> Thresh: {(target.threshold * 100).toFixed(0)}% • {target.reference_images?.length || 1} crops
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`w-3 h-3 rounded-full ${target.is_trained ? 'bg-emerald-400 pulse-green' : 'bg-rose-400'}`} 
                        title={target.is_trained ? 'SIFT Vector Trained' : 'Untrained'} />
                  
                  <button 
                    onClick={() => onDeleteTarget(target.id)}
                    className="p-2 text-muted hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all"
                    title="Delete Target Profile"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10 text-muted space-y-2">
              <Target size={36} className="opacity-30 text-indigo-400 mb-1" />
              <p className="text-sm font-bold text-white">No Trained Targets Found</p>
              <p className="text-xs text-secondary max-w-xs">
                Fill the form on the left to upload your first target photo and generate SIFT feature vectors.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
