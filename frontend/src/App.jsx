import React, { useState, useEffect, useRef } from 'react';

import LiveMonitor from './components/LiveMonitor';
import ActiveLearningReview from './components/ActiveLearningReview';
import TargetManager from './components/TargetManager';
import ActivityLogs from './components/ActivityLogs';
import SettingsView from './components/SettingsView';
import { API_BASE_URL, WS_BASE_URL } from './config';

// Reusable Audio synthesizer for alerts with AudioContext unlock support
let sharedAudioContext = null;

const getAudioContext = () => {
  if (!sharedAudioContext) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      sharedAudioContext = new AudioContext();
    }
  }
  if (sharedAudioContext && sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume();
  }
  return sharedAudioContext;
};

const playAlertSound = (type = 'normal') => {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === 'critical') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.linearRampToValueAtTime(880, now + 0.3);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    } else if (type === 'normal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'tamper') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.setValueAtTime(180, now + 0.2);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  } catch (e) {
    console.error('Audio synthesizer error:', e);
  }
};

export default function App() {
  const [activeTab, setActiveTab] = useState('monitor');
  const [cameras, setCameras] = useState([]);
  const [targets, setTargets] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [settings, setSettings] = useState({ cooldown_seconds: 5, discord_webhook_url: '', enable_tamper_detection: true });

  const [isConnected, setIsConnected] = useState(false);
  const [liveStreams, setLiveStreams] = useState({});
  const [soundEnabled, setSoundEnabled] = useState(() => {
    const saved = localStorage.getItem('soundEnabled');
    return saved !== null ? saved === 'true' : true;
  });
  const soundEnabledRef = useRef(soundEnabled);
  const [theme, setTheme] = useState(() => localStorage.getItem('ui_theme') || 'light');

  const wsRef = useRef(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    localStorage.setItem('soundEnabled', soundEnabled);
  }, [soundEnabled]);

  const toggleSound = () => {
    setSoundEnabled(prev => {
      const next = !prev;
      soundEnabledRef.current = next;
      localStorage.setItem('soundEnabled', next);
      if (next) {
        // Unlock AudioContext and play instant confirmation beep
        playAlertSound('normal');
      }
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ui_theme', theme);
  }, [theme]);

  const fetchData = async () => {
    try {
      const camsRes = await fetch(`${API_BASE_URL}/api/cameras`);
      setCameras(await camsRes.json());

      const tgtsRes = await fetch(`${API_BASE_URL}/api/targets`);
      setTargets(await tgtsRes.json());

      const alertsRes = await fetch(`${API_BASE_URL}/api/alerts`);
      setAlerts(await alertsRes.json());

      const settingsRes = await fetch(`${API_BASE_URL}/api/settings`);
      setSettings(await settingsRes.json());
    } catch (e) {
      console.error('Error fetching data from gateway:', e);
    }
  };

  useEffect(() => {
    fetchData();
    connectWebSocket();
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const connectWebSocket = () => {
    const ws = new WebSocket(`${WS_BASE_URL}/ws/dashboard`);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
    };

    ws.onclose = () => {
      setIsConnected(false);
      setTimeout(connectWebSocket, 3000);
    };

    ws.onerror = () => {
      setIsConnected(false);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        if (message.type === 'stream_frame') {
          setLiveStreams(prev => ({
            ...prev,
            [message.camera_id]: message.frame
          }));
        } else if (message.type === 'alert') {
          if (soundEnabledRef.current) {
            if (message.alert.status === 'Tamper Detected') {
              playAlertSound('tamper');
            } else if (message.alert.priority === 'Critical') {
              playAlertSound('critical');
            } else {
              playAlertSound('normal');
            }
          }

          setAlerts(prev => {
            if (prev.some(a => a.id === message.alert.id)) return prev;
            return [message.alert, ...prev];
          });
        } else if (message.type === 'camera_status_change' || message.type === 'model_trained') {
          fetchData();
        }
      } catch (e) {
        // Ignored
      }
    };
  };

  const handleAddTarget = async (formData) => {
    const res = await fetch(`${API_BASE_URL}/api/targets`, {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || 'Feature extraction failed');
    }
    await fetchData();
  };

  const handleDeleteTarget = async (targetId) => {
    if (confirm('Delete this target profile and remove its keypoint features?')) {
      await fetch(`${API_BASE_URL}/api/targets/${targetId}`, {
        method: 'DELETE'
      });
      await fetchData();
    }
  };

  const handleAlertAction = async (alertId, actionStatus) => {
    await fetch(`${API_BASE_URL}/api/alerts/${alertId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: actionStatus })
    });
    await fetchData();
  };

  const handleTestWebhook = async () => {
    const res = await fetch(`${API_BASE_URL}/api/test-webhook`, { method: 'POST' });
    if (!res.ok) throw new Error('Could not trigger test webhook');
  };

  const handleSaveSettings = async (updatedSettings) => {
    const res = await fetch(`${API_BASE_URL}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedSettings)
    });
    if (res.ok) {
      setSettings(updatedSettings);
    }
  };

  const uncertainCount = alerts.filter(a => a.status === 'Uncertain').length;

  return (
    <div className="flex flex-col min-h-screen w-full">

      {/* Top Academic Header with generous left & right padding */}
      <header className="sticky top-0 z-50 bg-[var(--bg-card)] border-b border-[var(--border)]">
        <div className="app-container h-16 flex items-center justify-between gap-6">

          {/* Project Title */}
          <div
            className="flex flex-col cursor-pointer select-none shrink-0"
            onClick={() => setActiveTab('monitor')}
          >
            <span className="font-bold text-base text-[var(--text-main)] tracking-tight">
              IoT Visual Detection System
            </span>
            <span className="text-xs text-[var(--text-sub)]">
              Major Project • Department of CSE
            </span>
          </div>

          {/* Simple Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('monitor')}
              className={`tab-link ${activeTab === 'monitor' ? 'active' : ''}`}
            >
              Live Camera
            </button>

            <button
              onClick={() => setActiveTab('review')}
              className={`tab-link ${activeTab === 'review' ? 'active' : ''}`}
            >
              Active Learning
              {uncertainCount > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-500 text-black text-xs font-bold">
                  {uncertainCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('targets')}
              className={`tab-link ${activeTab === 'targets' ? 'active' : ''}`}
            >
              Target Database
            </button>

            <button
              onClick={() => setActiveTab('logs')}
              className={`tab-link ${activeTab === 'logs' ? 'active' : ''}`}
            >
              Detection Logs
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`tab-link ${activeTab === 'settings' ? 'active' : ''}`}
            >
              Settings
            </button>
          </nav>

          {/* Right Controls: Status, Audio, Theme */}
          <div className="flex items-center gap-2.5 shrink-0">

            {/* Status */}
            <span className={`tag text-xs ${isConnected ? 'tag-green' : 'tag-red'}`}>
              {isConnected ? '● Connected' : '○ Offline'}
            </span>

            {/* Audio Toggle */}
            <button
              onClick={toggleSound}
              className={`btn text-xs py-1 px-3 flex items-center gap-1.5 transition-all ${
                soundEnabled 
                  ? 'btn-secondary text-green-400 border-green-500/40 bg-green-500/10' 
                  : 'btn-secondary text-[var(--text-sub)] opacity-70'
              }`}
              title={soundEnabled ? 'Click to Mute Alert Sounds' : 'Click to Enable Alert Sounds'}
            >
              <span className={`inline-block w-2 h-2 rounded-full ${soundEnabled ? 'bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.6)]' : 'bg-gray-500'}`} />
              <span>Sound: {soundEnabled ? 'On' : 'Muted'}</span>
            </button>

            {/* Theme Toggle */}
            <button
              onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
              className="btn btn-secondary text-xs py-1 px-2.5"
              title="Toggle theme"
            >
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>

          </div>
        </div>

        {/* Mobile Sub-Navigation Bar */}
        <div className="md:hidden border-t border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 overflow-x-auto">
          <nav className="flex items-center gap-1.5 text-xs">
            <button
              onClick={() => setActiveTab('monitor')}
              className={`tab-link text-xs py-1.5 px-3 ${activeTab === 'monitor' ? 'active' : ''}`}
            >
              Camera
            </button>
            <button
              onClick={() => setActiveTab('review')}
              className={`tab-link text-xs py-1.5 px-3 ${activeTab === 'review' ? 'active' : ''}`}
            >
              Active Learning {uncertainCount > 0 && `(${uncertainCount})`}
            </button>
            <button
              onClick={() => setActiveTab('targets')}
              className={`tab-link text-xs py-1.5 px-3 ${activeTab === 'targets' ? 'active' : ''}`}
            >
              Targets
            </button>
            <button
              onClick={() => setActiveTab('logs')}
              className={`tab-link text-xs py-1.5 px-3 ${activeTab === 'logs' ? 'active' : ''}`}
            >
              Logs
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`tab-link text-xs py-1.5 px-3 ${activeTab === 'settings' ? 'active' : ''}`}
            >
              Settings
            </button>
          </nav>
        </div>
      </header>

      {/* Main Container with generous left & right padding */}
      <main className="app-container flex-1 py-8">
        {activeTab === 'monitor' && (
          <LiveMonitor
            cameras={cameras}
            liveStreams={liveStreams}
            alerts={alerts}
            targets={targets}
            setTab={setActiveTab}
          />
        )}

        {activeTab === 'review' && (
          <ActiveLearningReview
            alerts={alerts}
            targets={targets}
            onAlertAction={handleAlertAction}
          />
        )}

        {activeTab === 'targets' && (
          <TargetManager
            targets={targets}
            onAddTarget={handleAddTarget}
            onDeleteTarget={handleDeleteTarget}
          />
        )}

        {activeTab === 'logs' && (
          <ActivityLogs
            alerts={alerts}
            targets={targets}
            onTestWebhook={handleTestWebhook}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onSave={handleSaveSettings}
          />
        )}
      </main>

      {/* Footer with matching padding */}
      <footer className="py-4 border-t border-[var(--border)] bg-[var(--bg-card)] text-xs text-[var(--text-sub)] w-full">
        <div className="app-container flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Smart IoT-Based Visual Detection System</span>
          <span className="text-[11px] text-[var(--text-muted)]">
            B.Tech Major Project • Balaji Institute of Technology & Science
          </span>
        </div>
      </footer>

    </div>
  );
}
