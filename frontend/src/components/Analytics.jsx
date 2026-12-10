import React from 'react';
import { TrendingUp, AlertTriangle, ShieldCheck, Activity, Layers, PieChart } from 'lucide-react';

export default function Analytics({ alerts, targets, cameras }) {
  const totalDetections = alerts.length;
  const criticalCount = alerts.filter(a => a.priority === 'Critical').length;
  const uncertainCount = alerts.filter(a => a.status === 'Uncertain').length;
  const tamperCount = alerts.filter(a => a.status === 'Tamper Detected' || a.status === 'Tamper').length;
  
  const targetCounts = {};
  targets.forEach(t => { targetCounts[t.label] = 0; });
  alerts.forEach(a => {
    if (a.target_label && a.target_label !== 'Tamper Event' && a.target_label !== 'Signature Mismatch (Spoofing Attempt)') {
      targetCounts[a.target_label] = (targetCounts[a.target_label] || 0) + 1;
    }
  });

  const targetData = Object.entries(targetCounts)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const maxTargetVal = Math.max(...targetData.map(d => d.value), 1);

  const priorityCounts = { Critical: 0, Normal: 0, Info: 0 };
  alerts.forEach(a => {
    if (priorityCounts[a.priority] !== undefined) {
      priorityCounts[a.priority] += 1;
    } else if (a.priority && a.priority.includes('Critical')) {
      priorityCounts.Critical += 1;
    }
  });
  
  const totalPriority = priorityCounts.Critical + priorityCounts.Normal + priorityCounts.Info || 1;

  const hourlyBuckets = Array(7).fill(0).map((_, idx) => {
    const d = new Date();
    d.setHours(d.getHours() - idx);
    return {
      hour: d.getHours(),
      label: `${d.getHours()}:00`,
      count: 0
    };
  }).reverse();

  alerts.forEach(alert => {
    const alertTime = new Date(alert.timestamp);
    const diffHours = Math.floor((new Date() - alertTime) / (1000 * 60 * 60));
    if (diffHours >= 0 && diffHours < 7) {
      const bucketIdx = 6 - diffHours;
      if (hourlyBuckets[bucketIdx]) {
        hourlyBuckets[bucketIdx].count += 1;
      }
    }
  });

  const maxHourlyVal = Math.max(...hourlyBuckets.map(b => b.count), 1);

  return (
    <div className="flex flex-col gap-8 animate-fade-in w-full">
      {/* Metrics Row (Centered) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="stat-card p-6 flex flex-col items-center justify-center text-center">
          <div className="p-3.5 bg-indigo-500/10 rounded-2xl text-indigo-400 border border-indigo-500/20 mb-2">
            <Activity size={24} />
          </div>
          <span className="text-xs text-secondary font-semibold uppercase tracking-wider block">Total Detections</span>
          <span className="text-3xl font-extrabold text-white mt-1 block">{totalDetections}</span>
        </div>

        <div className="stat-card p-6 flex flex-col items-center justify-center text-center">
          <div className="p-3.5 bg-rose-500/10 rounded-2xl text-rose-400 border border-rose-500/20 mb-2">
            <AlertTriangle size={24} />
          </div>
          <span className="text-xs text-secondary font-semibold uppercase tracking-wider block">Critical Threats</span>
          <span className="text-3xl font-extrabold text-rose-400 mt-1 block">{criticalCount}</span>
        </div>

        <div className="stat-card p-6 flex flex-col items-center justify-center text-center">
          <div className="p-3.5 bg-amber-500/10 rounded-2xl text-amber-400 border border-amber-500/20 mb-2">
            <TrendingUp size={24} />
          </div>
          <span className="text-xs text-secondary font-semibold uppercase tracking-wider block">Uncertain Queue</span>
          <span className="text-3xl font-extrabold text-amber-400 mt-1 block">{uncertainCount}</span>
        </div>

        <div className="stat-card p-6 flex flex-col items-center justify-center text-center">
          <div className="p-3.5 bg-cyan-500/10 rounded-2xl text-cyan-400 border border-cyan-500/20 mb-2">
            <ShieldCheck size={24} />
          </div>
          <span className="text-xs text-secondary font-semibold uppercase tracking-wider block">Tamper Events</span>
          <span className="text-3xl font-extrabold text-cyan-400 mt-1 block">{tamperCount}</span>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Hourly Trend Line Chart */}
        <div className="glass-panel p-6 sm:p-8 flex flex-col gap-6 items-center text-center">
          <div className="flex flex-col items-center text-center border-b border-color pb-4 w-full">
            <h2 className="text-base font-bold text-white uppercase tracking-wider flex items-center justify-center gap-2 font-mono">
              <TrendingUp size={18} className="text-indigo-400" /> Hourly Detection Velocity
            </h2>
            <span className="text-xs font-mono text-secondary mt-1">Last 7 Hours Trend</span>
          </div>

          <div className="h-56 w-full flex items-end justify-between gap-3 pt-4 px-2">
            {hourlyBuckets.map((bucket, idx) => {
              const heightPct = (bucket.count / maxHourlyVal) * 100;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <span className="text-[11px] font-mono font-bold text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    {bucket.count}
                  </span>
                  <div className="w-full bg-slate-900 rounded-t-xl overflow-hidden h-full max-h-[160px] flex items-end border border-indigo-500/15">
                    <div 
                      className="w-full bg-gradient-to-t from-indigo-600 to-cyan-400 rounded-t-xl transition-all duration-500 group-hover:brightness-125"
                      style={{ height: `${Math.max(8, heightPct)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-secondary">{bucket.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority Breakdown & Target Rankings */}
        <div className="glass-panel p-6 sm:p-8 flex flex-col gap-6 items-center text-center">
          <div className="flex flex-col items-center text-center border-b border-color pb-4 w-full">
            <h2 className="text-base font-bold text-white uppercase tracking-wider flex items-center justify-center gap-2 font-mono">
              <PieChart size={18} className="text-cyan-400" /> Target Detection Breakdown
            </h2>
            <span className="text-xs font-mono text-secondary mt-1">Top Target Detections</span>
          </div>

          <div className="flex flex-col gap-4 w-full">
            {targetData.length > 0 ? (
              targetData.map((item, idx) => {
                const widthPct = (item.value / maxTargetVal) * 100;
                return (
                  <div key={idx} className="flex flex-col gap-1.5 w-full">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-white">{item.label}</span>
                      <span className="font-mono font-bold text-cyan-300">{item.value} matches</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-color">
                      <div 
                        className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(6, widthPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-muted">
                <Layers size={36} className="opacity-25 mb-2" />
                <p className="text-xs text-secondary">No target data points logged yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
