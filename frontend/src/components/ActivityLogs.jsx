import React, { useState } from 'react';
import { assetUrl } from '../config';

export default function ActivityLogs({ alerts, targets, onTestWebhook }) {
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxImg, setLightboxImg] = useState(null);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);

  const filteredAlerts = alerts.filter(alert => {
    if (filterType === 'confirmed' && alert.status !== 'Confirmed') return false;
    if (filterType === 'uncertain' && alert.status !== 'Uncertain') return false;
    if (filterType === 'tamper' && !alert.status?.includes('Tamper') && alert.target_id !== 'system_tamper') return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchLabel = alert.target_label?.toLowerCase().includes(q);
      const matchCam = alert.camera_name?.toLowerCase().includes(q);
      if (!matchLabel && !matchCam) return false;
    }

    return true;
  });

  const handleTestWebhook = async () => {
    setIsSendingTest(true);
    try {
      await onTestWebhook();
      setTestSuccess(true);
      setTimeout(() => setTestSuccess(false), 3000);
    } catch (e) {
      alert('Webhook test failed: ' + e.message);
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 w-full">
      
      {/* Top Header */}
      <div className="panel flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-main)] tracking-tight">
            Detection & Tamper Event Logs
          </h1>
          <p className="text-xs text-[var(--text-sub)] mt-1">
            Audit history of confirmed detections, active learning events, and camera faults.
          </p>
        </div>

        {/* Webhook Test Button */}
        <div className="flex items-center gap-2">
          {testSuccess && (
            <span className="text-xs text-green-500 font-medium">
              Dispatched!
            </span>
          )}
          <button
            onClick={handleTestWebhook}
            disabled={isSendingTest}
            className="btn btn-secondary text-xs py-2 px-3.5"
            title="Sends a test notification to configured Discord/Telegram webhooks"
          >
            {isSendingTest ? 'Sending...' : 'Test Webhook Notification'}
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="panel p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        
        {/* Search */}
        <div className="flex-1 max-w-sm">
          <input 
            type="text"
            placeholder="Search by label or camera..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-input text-xs py-1.5"
          />
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            onClick={() => setFilterType('all')}
            className={`btn text-xs py-1 px-2.5 ${filterType === 'all' ? 'btn-primary' : 'btn-secondary'}`}
          >
            All ({alerts.length})
          </button>
          <button
            onClick={() => setFilterType('confirmed')}
            className={`btn text-xs py-1 px-2.5 ${filterType === 'confirmed' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Confirmed
          </button>
          <button
            onClick={() => setFilterType('uncertain')}
            className={`btn text-xs py-1 px-2.5 ${filterType === 'uncertain' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Uncertain
          </button>
          <button
            onClick={() => setFilterType('tamper')}
            className={`btn text-xs py-1 px-2.5 ${filterType === 'tamper' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Tamper Events
          </button>
        </div>
      </div>

      {/* Alerts Table */}
      <div className="panel overflow-hidden">
        {filteredAlerts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-muted)] text-[var(--text-sub)] font-medium">
                  <th className="py-2.5 px-3.5">Snapshot</th>
                  <th className="py-2.5 px-3.5">Event / Target</th>
                  <th className="py-2.5 px-3.5">Camera</th>
                  <th className="py-2.5 px-3.5">Confidence</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredAlerts.map(alert => {
                  const isTamper = alert.status?.includes('Tamper') || alert.target_id === 'system_tamper';
                  const confPct = Math.round((alert.confidence || 0) * 100);

                  return (
                    <tr key={alert.id} className="hover:bg-[var(--bg-card-hover)]">
                      {/* Thumbnail */}
                      <td className="py-2.5 px-3.5">
                        {alert.snapshot_path ? (
                          <button
                            onClick={() => setLightboxImg(assetUrl(alert.snapshot_path))}
                            className="w-10 h-10 rounded overflow-hidden border border-[var(--border)] block cursor-pointer bg-slate-800"
                            title="Click to view image"
                          >
                            <img 
                              src={assetUrl(alert.snapshot_path)}
                              alt="Crop"
                              className="w-full h-full object-cover"
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                          </button>
                        ) : (
                          <div className="w-10 h-10 rounded bg-[var(--bg-muted)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] text-[10px]">
                            N/A
                          </div>
                        )}
                      </td>

                      {/* Label & Details */}
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-[var(--text-main)]">
                          {alert.target_label || (isTamper ? 'Tamper Alarm' : 'Unknown')}
                        </div>
                        {alert.reason && (
                          <p className="text-[11px] text-red-500 font-mono">{alert.reason}</p>
                        )}
                      </td>

                      {/* Camera */}
                      <td className="py-2.5 px-3.5 text-[var(--text-sub)]">
                        {alert.camera_name || alert.camera_id}
                      </td>

                      {/* Confidence */}
                      <td className="py-2.5 px-3.5 font-mono font-medium">
                        {isTamper ? (
                          <span className="text-red-500">Security Fault</span>
                        ) : (
                          <span>{confPct}%</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3.5">
                        <span className={`tag text-[10px] ${
                          alert.status === 'Confirmed' ? 'tag-green' :
                          alert.status === 'Uncertain' ? 'tag-yellow' : 'tag-red'
                        }`}>
                          {alert.status || 'Alert'}
                        </span>
                      </td>

                      {/* Time */}
                      <td className="py-2.5 px-3.5 text-[var(--text-sub)] font-mono text-[11px] whitespace-nowrap">
                        {new Date(alert.timestamp).toLocaleString([], { 
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' 
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-[var(--text-muted)] text-xs">
            No events found matching criteria.
          </div>
        )}
      </div>

      {/* Snapshot Modal */}
      {lightboxImg && (
        <div 
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-2xl max-h-[85vh] panel p-2 bg-black border border-gray-700">
            <img 
              src={lightboxImg} 
              alt="Snapshot" 
              className="max-w-full max-h-[80vh] object-contain"
            />
            <button
              onClick={() => setLightboxImg(null)}
              className="absolute top-3 right-3 px-2 py-1 rounded bg-gray-900 text-white text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
