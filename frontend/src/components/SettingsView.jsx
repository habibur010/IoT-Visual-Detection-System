import React, { useState } from 'react';
import { API_BASE_URL } from '../config';

export default function SettingsView({ settings, onSave }) {
  const [discord, setDiscord] = useState(settings.discord_webhook_url || '');
  const [telegramToken, setTelegramToken] = useState(settings.telegram_token || '');
  const [telegramChat, setTelegramChat] = useState(settings.telegram_chat_id || '');
  const [cooldown, setCooldown] = useState(settings.cooldown_seconds || 5);
  const [enableTamper, setEnableTamper] = useState(settings.enable_tamper_detection !== false);
  const [savedStatus, setSavedStatus] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      discord_webhook_url: discord,
      telegram_token: telegramToken,
      telegram_chat_id: telegramChat,
      cooldown_seconds: parseInt(cooldown),
      enable_tamper_detection: enableTamper
    });
    setSavedStatus(true);
    setTimeout(() => setSavedStatus(false), 2500);
  };

  return (
    <div className="flex flex-col gap-5 w-full">

      {/* Top Header */}
      <div className="panel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-main)] tracking-tight">
            System Configuration
          </h1>
          <p className="text-xs text-[var(--text-sub)] mt-1">
            Manage external alert endpoints, snapshot intervals, and camera security analytics.
          </p>
        </div>

        {savedStatus && (
          <span className="tag tag-green text-xs px-3 py-1 font-medium">
            Settings Saved
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Form: 8 cols */}
        <div className="lg:col-span-8 panel flex flex-col gap-5">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-xs">

            {/* Discord Webhook */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-main)] block">
                Discord Webhook URL
              </label>
              <input
                type="url"
                placeholder="https://discord.com/api/webhooks/..."
                value={discord}
                onChange={(e) => setDiscord(e.target.value)}
                className="form-input text-xs font-mono"
              />
              <p className="text-[11px] text-[var(--text-muted)]">
                Sends target detection notifications directly to a Discord channel.
              </p>
            </div>

            {/* Telegram Bot */}
            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              <label className="text-xs font-medium text-[var(--text-main)] block">
                Telegram Bot Alerts
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[11px] text-[var(--text-sub)] block mb-1">Bot Token</span>
                  <input
                    type="text"
                    placeholder="123456789:ABCdef..."
                    value={telegramToken}
                    onChange={(e) => setTelegramToken(e.target.value)}
                    className="form-input text-xs font-mono"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-sub)] block mb-1">Chat ID</span>
                  <input
                    type="text"
                    placeholder="-100123456789"
                    value={telegramChat}
                    onChange={(e) => setTelegramChat(e.target.value)}
                    className="form-input text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Cooldown & Tamper Check */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border)]">
              <div>
                <label className="text-xs font-medium text-[var(--text-main)] block mb-1">
                  Alert Snapshot Cooldown: {cooldown}s
                </label>
                <input
                  type="range"
                  min="1"
                  max="30"
                  value={cooldown}
                  onChange={(e) => setCooldown(e.target.value)}
                  className="w-full mt-1"
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Interval to prevent repeated alerts for the same target.
                </p>
              </div>

              <div className="flex flex-col justify-between">
                <div>
                  <label className="text-xs font-medium text-[var(--text-main)] block">
                    Tamper Detection
                  </label>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    OpenCV lens blockage and optical flow checks.
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="tamperCheck"
                    checked={enableTamper}
                    onChange={(e) => setEnableTamper(e.target.checked)}
                    className="cursor-pointer"
                  />
                  <label htmlFor="tamperCheck" className="text-xs font-medium text-[var(--text-main)] cursor-pointer">
                    Enable Tamper Alarms
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="btn btn-primary py-2 text-xs font-medium"
              >
                Save Configuration
              </button>
            </div>

          </form>
        </div>

        {/* Right Info: 4 cols */}
        <div className="lg:col-span-4 panel flex flex-col gap-4 text-xs">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-sub)]">
            Server Information
          </h2>

          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded bg-[var(--bg-muted)] border border-[var(--border)]">
              <span className="text-[10px] text-[var(--text-sub)] uppercase block">API Host</span>
              <span className="font-mono text-[var(--text-main)]">{API_BASE_URL}</span>
            </div>

            <div className="p-2.5 rounded bg-[var(--bg-muted)] border border-[var(--border)]">
              <span className="text-[10px] text-[var(--text-sub)] uppercase block">Stream Channel</span>
              <span className="font-mono text-[var(--text-main)]">/ws/stream & /ws/dashboard</span>
            </div>

            <div className="p-2.5 rounded bg-[var(--bg-muted)] border border-[var(--border)]">
              <span className="text-[10px] text-[var(--text-sub)] uppercase block">Alert Hashing</span>
              <span className="font-mono text-[var(--text-main)]">HMAC-SHA256</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
