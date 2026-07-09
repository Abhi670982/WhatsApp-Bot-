import React, { useState, useEffect, useRef } from 'react';
import { Terminal, Trash2, ShieldAlert } from 'lucide-react';
import axios from 'axios';

interface SystemLog {
  _id?: string;
  level: string;
  message: string;
  timestamp: string;
  meta?: any;
}

interface LogsViewerProps {
  realtimeLogs: SystemLog[];
  onClearLocalLogs: () => void;
}

export const LogsViewer: React.FC<LogsViewerProps> = ({ realtimeLogs, onClearLocalLogs }) => {
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');
  const consoleEndRef = useRef<HTMLDivElement>(null);

  // Load initial logs from REST endpoint
  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const response = await axios.get('/api/logs');
        setLogs(response.data);
      } catch (err) {
        console.error('Failed to load initial logs:', err);
      }
    };
    fetchLogs();
  }, [realtimeLogs]); // Trigger fetch on new socket arrivals to keep lists aligned

  // Auto-scroll to bottom of terminal
  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const filteredLogs = logs.filter((log) => {
    if (levelFilter === 'ALL') return true;
    return log.level.toUpperCase() === levelFilter;
  });

  const getLogColors = (lvl: string) => {
    const l = lvl.toUpperCase();
    if (l.includes('WARN')) return 'text-amber-400';
    if (l.includes('ERROR')) return 'text-red-400 font-bold';
    return 'text-blue-300';
  };

  const handleClearLogs = () => {
    setLogs([]);
    onClearLocalLogs();
  };

  return (
    <div className="glass-panel rounded-2xl p-5 flex flex-col h-[520px] overflow-hidden animate-fade-in font-mono">
      {/* Panel Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-panelBorder pb-4 mb-4">
        <h3 className="font-bold text-sm uppercase tracking-wider text-gray-300 flex items-center gap-2">
          <Terminal size={18} className="text-accent-blue" />
          Terminal Execution Logs
        </h3>
        
        {/* Actions Row */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Level Filter */}
          <select
            value={levelFilter}
            onChange={(e: any) => setLevelFilter(e.target.value)}
            className="bg-[#0b0b12] border border-panelBorder rounded-xl px-3 py-1.5 text-xs text-gray-300 focus:outline-none"
          >
            <option value="ALL">All Levels</option>
            <option value="INFO">Info</option>
            <option value="WARN">Warnings</option>
            <option value="ERROR">Errors</option>
          </select>

          {/* Clear Logs */}
          <button
            onClick={handleClearLogs}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-panelBorder text-xs text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-all font-semibold ml-auto"
          >
            <Trash2 size={13} />
            Clear
          </button>
        </div>
      </div>

      {/* Terminal Screen */}
      <div className="flex-1 bg-[#050508]/85 border border-[#11111e] rounded-xl p-4 overflow-y-auto space-y-2 text-xs leading-relaxed text-gray-400 select-all scrollbar-thin">
        {filteredLogs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-600 text-xs italic">
            Console log feed is empty. Waiting for events...
          </div>
        ) : (
          filteredLogs.map((log, idx) => {
            const time = new Date(log.timestamp).toLocaleTimeString();
            return (
              <div key={log._id || idx} className="flex gap-2.5 items-start font-mono tracking-tight hover:bg-white/[0.01] py-0.5 rounded px-1 transition-all">
                <span className="text-gray-600 shrink-0 select-none">[{time}]</span>
                <span className={`shrink-0 select-none uppercase font-bold text-[10px] px-1.5 py-0.2 rounded bg-opacity-10 border border-opacity-20 ${getLogColors(log.level)}`}>
                  {log.level}
                </span>
                <span className="text-gray-300 flex-1 word-break break-all">{log.message}</span>
                {log.meta && Object.keys(log.meta).length > 0 && (
                  <span className="text-[10px] text-gray-500 scale-90 select-none">
                    {JSON.stringify(log.meta)}
                  </span>
                )}
              </div>
            );
          })
        )}
        <div ref={consoleEndRef} />
      </div>
    </div>
  );
};
