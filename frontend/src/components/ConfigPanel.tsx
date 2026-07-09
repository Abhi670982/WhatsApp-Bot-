import React, { useState, useEffect } from 'react';
import { Settings, Save, Sliders, ShieldAlert, Loader2 } from 'lucide-react';
import axios from 'axios';

interface SystemConfig {
  operatingMode: 'learning' | 'assist' | 'auto';
  autoReplyFilters: {
    whitelistContacts: string[];
    blacklistContacts: string[];
    allowGroups: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  };
  minDelaySeconds: number;
  maxDelaySeconds: number;
  grokConfig: {
    model: string;
    temperature: number;
    maxContextTokens: number;
  };
}

interface ConfigPanelProps {
  initialConfig: SystemConfig | null;
  onConfigSaved: () => void;
}

export const ConfigPanel: React.FC<ConfigPanelProps> = ({ initialConfig, onConfigSaved }) => {
  const [config, setConfig] = useState<SystemConfig | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [whitelistText, setWhitelistText] = useState('');
  const [blacklistText, setBlacklistText] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (initialConfig) {
      setConfig(initialConfig);
      setWhitelistText(initialConfig.autoReplyFilters.whitelistContacts.join(', '));
      setBlacklistText(initialConfig.autoReplyFilters.blacklistContacts.join(', '));
    }
  }, [initialConfig]);

  if (!config) {
    return (
      <div className="glass-panel rounded-2xl p-8 flex items-center justify-center text-gray-500">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading system configs...
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveMessage('');

    // Parse whitelists and blacklists
    const whitelist = whitelistText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s !== '');
    const blacklist = blacklistText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s !== '');

    const payload = {
      ...config,
      autoReplyFilters: {
        ...config.autoReplyFilters,
        whitelistContacts: whitelist,
        blacklistContacts: blacklist
      }
    };

    try {
      await axios.post('/api/config', payload);
      setSaveMessage('Settings updated successfully!');
      onConfigSaved();
      setTimeout(() => setSaveMessage(''), 3000);
    } catch (err: any) {
      console.error('Failed to update config:', err);
      setSaveMessage(`Error: ${err.response?.data?.error || err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="glass-panel rounded-2xl p-6 flex flex-col gap-6 animate-fade-in">
      {/* Panel Title */}
      <h3 className="font-bold text-lg font-['Outfit'] flex items-center gap-2 border-b border-panelBorder pb-3 text-gray-200">
        <Settings size={18} className="text-accent-blue" />
        Agent Operations Configurations
      </h3>

      {/* Mode Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Learning Mode CARD */}
        <label
          className={`flex flex-col p-4 border rounded-2xl cursor-pointer transition-all ${
            config.operatingMode === 'learning'
              ? 'bg-accent-purple/10 border-accent-purple/40 ring-2 ring-accent-purple/10'
              : 'bg-[#101018]/40 border-panelBorder hover:bg-white/[0.01]'
          }`}
        >
          <input
            type="radio"
            name="operatingMode"
            value="learning"
            checked={config.operatingMode === 'learning'}
            onChange={() => setConfig({ ...config, operatingMode: 'learning' })}
            className="sr-only"
          />
          <span className="font-bold text-sm text-gray-200 font-['Outfit']">Learning Mode</span>
          <span className="text-xs text-gray-400 mt-1">
            Silently generate AI replies on incoming messages and compare vs your manual answers to improve cloning.
          </span>
        </label>

        {/* Assist Mode CARD */}
        <label
          className={`flex flex-col p-4 border rounded-2xl cursor-pointer transition-all ${
            config.operatingMode === 'assist'
              ? 'bg-accent-blue/10 border-accent-blue/40 ring-2 ring-accent-blue/10'
              : 'bg-[#101018]/40 border-panelBorder hover:bg-white/[0.01]'
          }`}
        >
          <input
            type="radio"
            name="operatingMode"
            value="assist"
            checked={config.operatingMode === 'assist'}
            onChange={() => setConfig({ ...config, operatingMode: 'assist' })}
            className="sr-only"
          />
          <span className="font-bold text-sm text-gray-200 font-['Outfit']">Assist Mode</span>
          <span className="text-xs text-gray-400 mt-1">
            Suggestions are held on the dashboard. You review, edit, approve, or reject replies manually before sending.
          </span>
        </label>

        {/* Auto Mode CARD */}
        <label
          className={`flex flex-col p-4 border rounded-2xl cursor-pointer transition-all ${
            config.operatingMode === 'auto'
              ? 'bg-accent-green/10 border-accent-green/40 ring-2 ring-accent-green/10'
              : 'bg-[#101018]/40 border-panelBorder hover:bg-white/[0.01]'
          }`}
        >
          <input
            type="radio"
            name="operatingMode"
            value="auto"
            checked={config.operatingMode === 'auto'}
            onChange={() => setConfig({ ...config, operatingMode: 'auto' })}
            className="sr-only"
          />
          <span className="font-bold text-sm text-gray-200 font-['Outfit']">Auto Mode</span>
          <span className="text-xs text-gray-400 mt-1">
            Automatically replies to messages using natural typing animations, random delays, and active contact filters.
          </span>
        </label>
      </div>

      {/* Human Behavior Delays */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-[#0a0a0f]/40 p-4 rounded-xl border border-panelBorder">
        <h4 className="md:col-span-2 font-bold text-xs uppercase tracking-wider text-accent-blue flex items-center gap-1.5">
          <Sliders size={14} /> Human Behavior Tuning
        </h4>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Minimum Response Delay (seconds)</label>
          <input
            type="number"
            value={config.minDelaySeconds}
            onChange={(e) => setConfig({ ...config, minDelaySeconds: Number(e.target.value) })}
            className="bg-[#101018] border border-panelBorder rounded-xl px-3 py-2 text-sm focus:outline-none text-gray-200"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Maximum Response Delay (seconds)</label>
          <input
            type="number"
            value={config.maxDelaySeconds}
            onChange={(e) => setConfig({ ...config, maxDelaySeconds: Number(e.target.value) })}
            className="bg-[#101018] border border-panelBorder rounded-xl px-3 py-2 text-sm focus:outline-none text-gray-200"
          />
        </div>
      </div>

      {/* Whitelist and Blacklist Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-[#0a0a0f]/40 p-4 rounded-xl border border-panelBorder">
        <h4 className="md:col-span-2 font-bold text-xs uppercase tracking-wider text-accent-purple flex items-center gap-1.5">
          <ShieldAlert size={14} /> Auto-Reply Safety Filters
        </h4>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Whitelist Contacts (Comma separated IDs)</label>
          <textarea
            value={whitelistText}
            onChange={(e) => setWhitelistText(e.target.value)}
            rows={2}
            placeholder="e.g. 123456789@c.us, 987654321@c.us"
            className="bg-[#101018] border border-panelBorder rounded-xl p-3 text-xs focus:outline-none text-gray-200 resize-none"
          />
          <span className="text-[10px] text-gray-600">If empty, auto-replies apply to all incoming chats.</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Blacklist Contacts (Comma separated IDs)</label>
          <textarea
            value={blacklistText}
            onChange={(e) => setBlacklistText(e.target.value)}
            rows={2}
            placeholder="e.g. 555666777@c.us"
            className="bg-[#101018] border border-panelBorder rounded-xl p-3 text-xs focus:outline-none text-gray-200 resize-none"
          />
          <span className="text-[10px] text-gray-600">Never auto-reply to these phone IDs.</span>
        </div>
        <div className="flex items-center gap-2 md:col-span-2">
          <input
            type="checkbox"
            id="allowGroups"
            checked={config.autoReplyFilters.allowGroups}
            onChange={(e) =>
              setConfig({
                ...config,
                autoReplyFilters: { ...config.autoReplyFilters, allowGroups: e.target.checked }
              })
            }
            className="rounded border-panelBorder bg-[#101018] text-accent-purple"
          />
          <label htmlFor="allowGroups" className="text-xs text-gray-400 font-medium">
            Allow AI automated replies in Group Chats
          </label>
        </div>
      </div>

      {/* Grok API Model config */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#0a0a0f]/40 p-4 rounded-xl border border-panelBorder">
        <h4 className="md:col-span-3 font-bold text-xs uppercase tracking-wider text-accent-pink flex items-center gap-1.5">
          🧠 Grok API Tuning
        </h4>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Grok Model</label>
          <input
            type="text"
            value={config.grokConfig.model}
            onChange={(e) =>
              setConfig({
                ...config,
                grokConfig: { ...config.grokConfig, model: e.target.value }
              })
            }
            className="bg-[#101018] border border-panelBorder rounded-xl px-3 py-2 text-xs focus:outline-none text-gray-200"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Temperature ({config.grokConfig.temperature})</label>
          <input
            type="range"
            min="0"
            max="1.5"
            step="0.05"
            value={config.grokConfig.temperature}
            onChange={(e) =>
              setConfig({
                ...config,
                grokConfig: { ...config.grokConfig, temperature: Number(e.target.value) }
              })
            }
            className="bg-[#101018] border border-panelBorder rounded-xl py-2 text-xs focus:outline-none text-gray-200"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Max Context Window Tokens</label>
          <input
            type="number"
            value={config.grokConfig.maxContextTokens}
            onChange={(e) =>
              setConfig({
                ...config,
                grokConfig: { ...config.grokConfig, maxContextTokens: Number(e.target.value) }
              })
            }
            className="bg-[#101018] border border-panelBorder rounded-xl px-3 py-2 text-xs focus:outline-none text-gray-200"
          />
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-between border-t border-panelBorder pt-4">
        {saveMessage && (
          <span
            className={`text-xs font-semibold ${
              saveMessage.startsWith('Error') ? 'text-red-400' : 'text-accent-green'
            }`}
          >
            {saveMessage}
          </span>
        )}
        <button
          type="submit"
          disabled={isSaving}
          className="ml-auto flex items-center gap-1.5 px-6 py-2.5 bg-accent-blue hover:bg-accent-blue/80 disabled:opacity-50 text-white font-bold rounded-xl transition-all shadow-md shadow-accent-blue/10 text-xs"
        >
          {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save Configurations
        </button>
      </div>
    </form>
  );
};
