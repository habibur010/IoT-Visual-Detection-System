import React, { useState } from 'react';
import { assetUrl } from '../config';

export default function ActiveLearningReview({ alerts, targets, onAlertAction }) {
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [message, setMessage] = useState('');

  const uncertainAlerts = alerts.filter(a => a.status === 'Uncertain');

  const handleAction = async (alertId, status) => {
    setActionLoadingId(alertId);
    try {
      await onAlertAction(alertId, status);
      setMessage(
        status === 'Confirmed' 
          ? 'Approved! Bounding box cropped and SIFT descriptors updated.' 
          : 'Rejected as false positive.'
      );
      setTimeout(() => setMessage(''), 3000);
    } catch (e) {
      console.error('Action error:', e);
      alert('Error updating alert: ' + e.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5 w-full">
      
      {/* Header Panel */}
      <div className="panel flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[var(--text-main)] tracking-tight">
              Verification Queue (Active Learning)
            </h1>
            <p className="text-xs text-[var(--text-sub)] mt-1">
              Review borderline detections (55%–70% match score) to update target template library.
            </p>
          </div>

          <span className="tag tag-yellow text-xs px-3 py-1 font-semibold">
            {uncertainAlerts.length} Item{uncertainAlerts.length !== 1 ? 's' : ''} Pending
          </span>
        </div>

        <div className="p-3.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-sub)] leading-relaxed">
          <strong className="text-[var(--text-main)]">How this works:</strong> Detections with confidence between 55% and 70% are routed here. When you click <strong>"Approve & Update Model"</strong>, the backend extracts the bounding box crop and appends fresh SIFT keypoints to the target database dynamically without restarting the server.
        </div>

        {message && (
          <div className="p-2.5 rounded bg-green-500/10 border border-green-500/30 text-green-500 text-xs font-medium">
            {message}
          </div>
        )}
      </div>

      {/* Items Grid */}
      {uncertainAlerts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {uncertainAlerts.map(alert => {
            const confPct = Math.round((alert.confidence || 0.62) * 100);
            const isLoading = actionLoadingId === alert.id;

            return (
              <div 
                key={alert.id}
                className="panel flex flex-col justify-between gap-4 border-amber-500/30"
              >
                <div className="flex gap-3.5 items-start">
                  {alert.snapshot_path ? (
                    <img 
                      src={assetUrl(alert.snapshot_path)}
                      alt="Candidate"
                      className="w-20 h-20 rounded object-cover border border-[var(--border)] shrink-0 bg-slate-800"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded bg-[var(--bg-muted)] border border-[var(--border)] flex items-center justify-center shrink-0 text-xs text-gray-400">
                      No Image
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="tag tag-yellow text-[10px]">Uncertain</span>
                      <span className="text-[11px] text-[var(--text-muted)] font-mono">
                        {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <p className="font-semibold text-sm text-[var(--text-main)] truncate">
                      Candidate: {alert.target_label || 'Unidentified'}
                    </p>

                    <p className="text-[var(--text-sub)]">
                      Camera: <span className="text-[var(--text-main)]">{alert.camera_name || alert.camera_id}</span>
                    </p>

                    <p className="font-mono text-amber-500 font-semibold">
                      Match Confidence: {confPct}%
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--border)]">
                  <button
                    onClick={() => handleAction(alert.id, 'Confirmed')}
                    disabled={isLoading}
                    className="btn btn-success text-xs py-1.5"
                  >
                    {isLoading ? 'Updating...' : '✓ Approve & Update'}
                  </button>

                  <button
                    onClick={() => handleAction(alert.id, 'Rejected')}
                    disabled={isLoading}
                    className="btn btn-secondary text-xs py-1.5 hover:text-red-400"
                  >
                    ✕ Dismiss as False Alarm
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="panel p-10 flex flex-col items-center justify-center text-center text-[var(--text-sub)] text-xs gap-1.5">
          <p className="text-sm font-semibold text-[var(--text-main)]">
            No Detections Waiting for Verification
          </p>
          <p className="text-[var(--text-muted)] max-w-sm">
            When camera detections fall in the 55%–70% uncertainty range, they will be listed here.
          </p>
        </div>
      )}

    </div>
  );
}
