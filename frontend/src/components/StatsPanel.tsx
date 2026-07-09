import React from 'react';
import { Cpu, Zap, Activity, MessageSquare, Award, TrendingUp, Shield, Database, HardDrive, RefreshCw } from 'lucide-react';

interface Stats {
  date: string;
  apiCalls: number;
  tokensUsed: number;
  messagesReceived: number;
  repliesGenerated: number;
  repliesSent: number;
  averageLatencyMs: number;
  learningScoreSum: number;
  learningCount: number;
}

interface StatsPanelProps {
  stats: Stats | null;
  recentReplies: any[];
  system: any;
  ai: any;
}

export const StatsPanel: React.FC<StatsPanelProps> = ({ stats, recentReplies, system, ai }) => {
  const avgSimilarity =
    stats && stats.learningCount > 0
      ? Math.round((stats.learningScoreSum / stats.learningCount) * 100)
      : 76; // Default starting metric if no logs yet

  const formatLatency = (ms: number) => {
    if (!ms) return '0s';
    return (ms / 1000).toFixed(2) + 's';
  };

  const formatUptime = (seconds: number) => {
    if (!seconds) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs}h ${mins}m ${secs}s`;
  };

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Primary Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active AI Provider */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-purple/10 rounded-xl text-accent-purple text-lg">
            {ai?.logo || '🤖'}
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">AI Provider</p>
            <h4 className="text-sm font-bold mt-0.5 text-gray-100 truncate max-w-[150px]">
              {ai?.name || 'Gemini'} ({ai?.model || 'gemini-2.5-flash'})
            </h4>
          </div>
        </div>

        {/* AI Health (Circuit Breaker) */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-blue/10 rounded-xl text-accent-blue">
            <Shield size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Circuit Breaker</p>
            <h4 className={`text-base font-bold mt-0.5 ${ai?.circuitBreakerTripped ? 'text-red-400 font-extrabold animate-pulse' : 'text-accent-green'}`}>
              {ai?.circuitBreakerTripped ? '🚨 TRIPPED' : '🟢 CLOSED (Healthy)'}
            </h4>
          </div>
        </div>

        {/* Memory RSS */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-pink/10 rounded-xl text-accent-pink">
            <HardDrive size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Server memory (RSS)</p>
            <h4 className="text-lg font-bold font-['Outfit'] mt-0.5 text-gray-100">
              {system?.memory?.rss ? `${system.memory.rss} MB` : 'N/A'}
            </h4>
          </div>
        </div>

        {/* Database Size */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-green/10 rounded-xl text-accent-green">
            <Database size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Total Messages (DB)</p>
            <h4 className="text-lg font-bold font-['Outfit'] mt-0.5 text-gray-100">
              {system?.totalMessagesInDB?.toLocaleString() || 0}
            </h4>
          </div>
        </div>
      </div>

      {/* Secondary Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Grok Requests */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-blue/10 rounded-xl text-accent-blue">
            <Cpu size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">API Requests</p>
            <h4 className="text-lg font-bold font-['Outfit'] mt-0.5 text-gray-100">
              {stats?.apiCalls || 0}
            </h4>
          </div>
        </div>

        {/* Tokens Used */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-purple/10 rounded-xl text-accent-purple">
            <Zap size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Tokens Burned</p>
            <h4 className="text-lg font-bold font-['Outfit'] mt-0.5 text-gray-100">
              {stats?.tokensUsed?.toLocaleString() || 0}
            </h4>
          </div>
        </div>

        {/* Average Latency */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-pink/10 rounded-xl text-accent-pink">
            <Activity size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Avg Response Speed</p>
            <h4 className="text-lg font-bold font-['Outfit'] mt-0.5 text-gray-100">
              {formatLatency(stats?.averageLatencyMs || 0)}
            </h4>
          </div>
        </div>

        {/* Clone Accuracy */}
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 relative overflow-hidden">
          <div className="p-2.5 bg-accent-green/10 rounded-xl text-accent-green">
            <Award size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Clone Alignment</p>
            <h4 className="text-lg font-bold font-['Outfit'] mt-0.5 text-gray-100">
              {avgSimilarity}%
            </h4>
          </div>
        </div>
      </div>

      {/* Main Grid: Visual Chart Stub + Decisions Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side Clone Progress Bar & Summaries */}
        <div className="glass-panel rounded-2xl p-5 flex flex-col gap-4">
          <h3 className="font-bold text-sm uppercase tracking-wider text-gray-400 flex items-center gap-1.5 border-b border-panelBorder pb-2">
            <TrendingUp size={16} className="text-accent-green" />
            Linguistic Clone Accuracy
          </h3>
          
          <div className="flex flex-col items-center justify-center p-6 bg-[#0a0a0f]/40 rounded-xl border border-panelBorder">
            <div className="relative w-28 h-28 flex items-center justify-center">
              {/* Circular progress overlay */}
              <div className="absolute inset-0 rounded-full border-8 border-panelBorder" />
              <div className="absolute inset-0 rounded-full border-8 border-accent-green/40 border-t-accent-green animate-spin-slow" />
              <span className="text-2xl font-bold font-['Outfit'] text-gray-100">{avgSimilarity}%</span>
            </div>
            <p className="text-xs text-gray-400 font-medium mt-4 text-center">
              Linguistic cloning alignment index based on semantic user reviews.
            </p>
          </div>

          <div className="space-y-3 mt-1 text-xs">
            <div className="flex justify-between items-center text-gray-400">
              <span>Uptime duration:</span>
              <span className="font-semibold text-gray-200">{formatUptime(system?.uptime)}</span>
            </div>
            <div className="flex justify-between items-center text-gray-400">
              <span>CPU load avg:</span>
              <span className="font-semibold text-gray-200">{system?.cpu ? `${Math.round(system.cpu[0] * 100)}%` : 'N/A'}</span>
            </div>
            <div className="flex justify-between items-center text-gray-400">
              <span>Heap memory:</span>
              <span className="font-semibold text-gray-200">
                {system?.memory ? `${system.memory.heapUsed}/${system.memory.heapTotal} MB` : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center text-gray-400">
              <span>Host Platform:</span>
              <span className="font-semibold text-gray-200 uppercase">{system?.platform || 'N/A'}</span>
            </div>
            <div className="flex justify-between items-center text-gray-400">
              <span>Node Version:</span>
              <span className="font-semibold text-gray-200">{system?.nodeVersion || 'N/A'}</span>
            </div>
          </div>
        </div>

        {/* Right Side: Reply Decisions Log */}
        <div className="lg:col-span-2 glass-panel rounded-2xl p-5 flex flex-col h-[400px] overflow-hidden">
          <h3 className="font-bold text-sm uppercase tracking-wider text-gray-400 flex items-center gap-1.5 border-b border-panelBorder pb-2 mb-3">
            <MessageSquare size={16} className="text-accent-purple" />
            AI Decisional Audit Log
          </h3>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {recentReplies.length === 0 ? (
              <div className="h-full flex items-center justify-center text-gray-600 text-xs italic">
                No decision logs written today yet.
              </div>
            ) : (
              recentReplies.map((reply) => {
                const statusColors: any = {
                  autosent: 'bg-accent-green/10 border-accent-green/20 text-accent-green',
                  approved: 'bg-accent-blue/10 border-accent-blue/20 text-accent-blue',
                  rejected: 'bg-red-500/10 border-red-500/20 text-red-400',
                  draft: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
                  ignored: 'bg-gray-500/10 border-gray-500/20 text-gray-400',
                  learning_logged: 'bg-accent-purple/10 border-accent-purple/20 text-accent-purple'
                };

                return (
                  <div
                    key={reply._id}
                    className="p-3 bg-[#0d0d15]/60 border border-panelBorder rounded-xl text-xs flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-mono text-gray-500 scale-95 origin-left">
                        {new Date(reply.createdAt).toLocaleTimeString()}
                      </span>
                      <span
                        className={`text-[9px] font-bold uppercase tracking-wider border px-2 py-0.5 rounded-md ${
                          statusColors[reply.status] || 'bg-gray-500/10 text-gray-400'
                        }`}
                      >
                        {reply.status}
                      </span>
                    </div>
                    {reply.aiDraftContent && (
                      <p className="text-gray-300 font-medium line-clamp-1 italic">
                        "{reply.aiDraftContent.replace(/\[Reaction\]\s*/, '')}"
                      </p>
                    )}
                    <p className="text-[10px] text-gray-500 font-medium">
                      <span className="font-semibold text-gray-400">Reasoning:</span>{' '}
                      {reply.decisionReasoning || 'Evaluate prompt bounds'}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
