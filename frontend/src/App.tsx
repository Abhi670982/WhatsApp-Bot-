import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import axios from 'axios';
import { MessageSquare, Settings, Activity, Terminal, Bot, Sparkles, Wifi, WifiOff, RefreshCw } from 'lucide-react';

// Components
import { QRCodeScanner } from './components/QRCodeScanner';
import { ChatList } from './components/ChatList';
import { ChatDetail } from './components/ChatDetail';
import { ConfigPanel } from './components/ConfigPanel';
import { StatsPanel } from './components/StatsPanel';
import { LogsViewer } from './components/LogsViewer';

// API base config (Vite proxies /api to http://localhost:5000)
const SOCKET_URL = 'http://localhost:5000';
const socket = io(SOCKET_URL);

interface Chat {
  id: string;
  whatsappId: string;
  name: string;
  nickname?: string;
  relationship: string;
  mood?: string;
  topic?: string;
  summary?: string;
  lastMessage: string;
  lastMessageTime: string;
  pendingDraft: {
    replyRecordId: string;
    aiDraftContent: string;
    reasoning: string;
  } | null;
  contactId?: string;
  preferences?: string[];
  topicsDiscussed?: string[];
}

interface Message {
  _id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: string;
  isFromMe: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'chats' | 'config' | 'stats' | 'logs'>('chats');
  const [connection, setConnection] = useState<{
    status: 'DISCONNECTED' | 'INITIALIZING' | 'QR_READY' | 'CONNECTED';
    qr: string;
  }>({ status: 'DISCONNECTED', qr: '' });

  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  
  const [config, setConfig] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [recentReplies, setRecentReplies] = useState<any[]>([]);
  const [realtimeLogs, setRealtimeLogs] = useState<any[]>([]);
  const [systemInfo, setSystemInfo] = useState<any>(null);
  const [aiInfo, setAiInfo] = useState<any>(null);

  // Establish Sockets
  useEffect(() => {
    socket.on('connect', () => {
      console.log('Connected to socket gateway');
    });

    socket.on('connection_status', (statusData) => {
      setConnection(statusData);
    });

    socket.on('dashboard_state', (stateData) => {
      setChats(stateData.chats || []);
      setConfig(stateData.config);
      setStats(stateData.stats);
      setRecentReplies(stateData.recentReplies || []);
      setSystemInfo(stateData.system || null);
      setAiInfo(stateData.ai || null);
    });

    socket.on('new_message', (payload: { chatId: string; message: Message }) => {
      // 1. Update messages thread if currently viewing this chat
      setSelectedChatId((currentId) => {
        if (currentId === payload.chatId) {
          setMessages((prev) => {
            // Avoid duplicate additions
            if (prev.some((m) => m._id === payload.message._id)) return prev;
            return [...prev, payload.message];
          });
        }
        return currentId;
      });

      // 2. Refresh active chats info from backend
      socket.emit('dashboard_state');
    });

    socket.on('reply_drafted', (payload: {
      chatId: string;
      replyRecordId: string | null;
      draft: string;
      action: string;
      reasoning: string;
    }) => {
      setChats((prevChats) =>
        prevChats.map((c) => {
          if (c.id === payload.chatId) {
            return {
              ...c,
              pendingDraft: payload.replyRecordId
                ? {
                    replyRecordId: payload.replyRecordId,
                    aiDraftContent: payload.draft,
                    reasoning: payload.reasoning
                  }
                : null
            };
          }
          return c;
        })
      );
    });

    socket.on('system_log', (logData) => {
      setRealtimeLogs((prev) => [logData, ...prev].slice(0, 100));
    });

    return () => {
      socket.off('connect');
      socket.off('connection_status');
      socket.off('dashboard_state');
      socket.off('new_message');
      socket.off('reply_drafted');
      socket.off('system_log');
    };
  }, []);

  // Fetch messages when a chat is selected
  useEffect(() => {
    if (selectedChatId) {
      axios
        .get(`/api/chats/${selectedChatId}/messages`)
        .then((res) => {
          setMessages(res.data);
        })
        .catch((err) => {
          console.error('Failed to fetch chat messages:', err);
        });
    } else {
      setMessages([]);
    }
  }, [selectedChatId]);

  const handleSendMessage = async (content: string) => {
    if (!selectedChatId) return;
    const targetChat = chats.find((c) => c.id === selectedChatId);
    if (!targetChat) return;

    // Send a message using the manual Express endpoint on the WhatsApp Client
    // We send manually to a mock endpoint, or let the WhatsAppService know we approved a text
    // Let's implement manual send by creating a draft and immediately approving it
    try {
      // Find or create a draft reply entry, or post manual text
      // We will make a generic endpoint for sending manual message on WhatsApp: POST /api/chats/:id/send
      // Let's create this endpoint in api.ts to let manual inputs work!
      // In the meantime, we call api approve or post to send
      await axios.post('/api/replies/manual-send', {
        toChatId: targetChat.whatsappId,
        content: content
      });
    } catch (err) {
      console.error('Manual transmission failed:', err);
    }
  };

  const handleApproveDraft = async (replyRecordId: string, finalContent: string) => {
    try {
      await axios.post(`/api/replies/${replyRecordId}/approve`, {
        overriddenContent: finalContent
      });
      // Clear pending draft locally
      setChats((prev) =>
        prev.map((c) => (c.id === selectedChatId ? { ...c, pendingDraft: null } : c))
      );
    } catch (err) {
      console.error('Failed to approve draft:', err);
    }
  };

  const handleRejectDraft = async (replyRecordId: string) => {
    try {
      await axios.post(`/api/replies/${replyRecordId}/reject`);
      setChats((prev) =>
        prev.map((c) => (c.id === selectedChatId ? { ...c, pendingDraft: null } : c))
      );
    } catch (err) {
      console.error('Failed to reject draft:', err);
    }
  };

  const handleRefreshConfig = () => {
    axios.get('/api/config').then((res) => setConfig(res.data));
  };

  // Find selected chat details
  const activeChat = chats.find((c) => c.id === selectedChatId) || null;

  return (
    <div className="flex min-h-screen bg-[#040407]">
      {/* Decorative Blur Orbs */}
      <div className="fixed top-[-20%] left-[-20%] w-[60%] h-[60%] bg-accent-blue/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[-20%] right-[-20%] w-[60%] h-[60%] bg-accent-purple/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Side Navigation Bar */}
      <aside className="w-[260px] glass-panel border-r border-panelBorder flex flex-col shrink-0 relative z-10">
        {/* Brand logo */}
        <div className="p-6 border-b border-panelBorder flex items-center gap-3">
          <div className="p-2 bg-gradient-to-r from-accent-purple to-accent-blue rounded-xl shadow-lg shadow-accent-purple/20">
            <Bot size={22} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg font-['Outfit'] tracking-tight bg-gradient-to-r from-white via-gray-200 to-gray-400 bg-clip-text text-transparent">
              Abhi AI
            </h1>
            <p className="text-[10px] text-gray-500 font-semibold tracking-wider uppercase">Linguistic Clone</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex-1 p-4 space-y-1.5">
          {/* Chats Tab */}
          <button
            onClick={() => setActiveTab('chats')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all duration-200 ${
              activeTab === 'chats'
                ? 'bg-[#151525] text-white border border-panelBorder shadow-inner'
                : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.01]'
            }`}
          >
            <MessageSquare size={16} className={activeTab === 'chats' ? 'text-accent-blue' : 'text-gray-500'} />
            Chats Manager
          </button>

          {/* Config Tab */}
          <button
            onClick={() => setActiveTab('config')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all duration-200 ${
              activeTab === 'config'
                ? 'bg-[#151525] text-white border border-panelBorder shadow-inner'
                : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.01]'
            }`}
          >
            <Settings size={16} className={activeTab === 'config' ? 'text-accent-purple' : 'text-gray-500'} />
            Configuration
          </button>

          {/* Stats Tab */}
          <button
            onClick={() => setActiveTab('stats')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all duration-200 ${
              activeTab === 'stats'
                ? 'bg-[#151525] text-white border border-panelBorder shadow-inner'
                : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.01]'
            }`}
          >
            <Activity size={16} className={activeTab === 'stats' ? 'text-accent-pink' : 'text-gray-500'} />
            Telemetry Metrics
          </button>

          {/* Logs Tab */}
          <button
            onClick={() => setActiveTab('logs')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all duration-200 ${
              activeTab === 'logs'
                ? 'bg-[#151525] text-white border border-panelBorder shadow-inner'
                : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.01]'
            }`}
          >
            <Terminal size={16} className={activeTab === 'logs' ? 'text-accent-blue' : 'text-gray-500'} />
            System Console
          </button>
        </nav>

        {/* Connection Widget footer */}
        <div className="p-4 border-t border-panelBorder flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 font-semibold">CLIENT STATUS</span>
            {connection.status === 'CONNECTED' ? (
              <span className="flex items-center gap-1.5 text-[10px] font-bold text-accent-green bg-accent-green/10 border border-accent-green/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                <Wifi size={12} /> Connected
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-[10px] font-bold text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                <WifiOff size={12} /> Offline
              </span>
            )}
          </div>
          {connection.status !== 'CONNECTED' && (
            <div className="text-[10px] text-amber-400 font-semibold bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl">
              QR Code awaiting authentication. Select system console to monitor.
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header */}
        <header className="h-[76px] glass-panel border-b border-panelBorder flex items-center justify-between px-8 relative z-10 bg-white/[0.01]">
          <h2 className="text-xl font-bold font-['Outfit'] text-gray-100 flex items-center gap-2">
            {activeTab === 'chats' && 'Chats Overview'}
            {activeTab === 'config' && 'Configurations Console'}
            {activeTab === 'stats' && 'System Analytics'}
            {activeTab === 'logs' && 'Debugger Shell'}
            <Sparkles size={16} className="text-accent-blue animate-pulse-subtle" />
          </h2>
          {config && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 font-medium">MODE:</span>
              <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                config.operatingMode === 'auto' ? 'bg-accent-green/10 text-accent-green border border-accent-green/20' :
                config.operatingMode === 'assist' ? 'bg-accent-blue/10 text-accent-blue border border-accent-blue/20' :
                'bg-accent-purple/10 text-accent-purple border border-accent-purple/20'
              }`}>
                {config.operatingMode}
              </span>
            </div>
          )}
        </header>

        {/* Tab Components Wrapper */}
        <div className="flex-1 overflow-y-auto p-8 relative z-0">
          {/* Show QR scanner floating/prominently if offline */}
          {connection.status !== 'CONNECTED' && activeTab === 'chats' ? (
            <div className="max-w-md mx-auto mt-12">
              <QRCodeScanner connection={connection} />
            </div>
          ) : (
            <>
              {activeTab === 'chats' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-full items-stretch">
                  <div className="md:col-span-1 h-[620px]">
                    <ChatList
                      chats={chats}
                      selectedChatId={selectedChatId}
                      onSelectChat={setSelectedChatId}
                    />
                  </div>
                  <div className="md:col-span-2 h-[620px]">
                    {activeChat ? (
                      <ChatDetail
                        chat={activeChat}
                        messages={messages}
                        config={config}
                        onSendMessage={handleSendMessage}
                        onApproveDraft={handleApproveDraft}
                        onRejectDraft={handleRejectDraft}
                        onContactUpdated={() => socket.emit('dashboard_state')}
                      />
                    ) : (
                      <div className="glass-panel rounded-2xl h-full flex flex-col items-center justify-center text-center text-gray-500 p-8">
                        <MessageSquare size={36} className="text-gray-600 mb-2" />
                        <h4 className="font-bold text-gray-300">No Chat Selected</h4>
                        <p className="text-xs max-w-xs mt-1">
                          Choose a contact from the active list to view thread logs and AI recommendations.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'config' && (
                <div className="max-w-4xl mx-auto">
                  <ConfigPanel initialConfig={config} onConfigSaved={handleRefreshConfig} />
                </div>
              )}

              {activeTab === 'stats' && (
                <div className="max-w-5xl mx-auto">
                  <StatsPanel stats={stats} recentReplies={recentReplies} system={systemInfo} ai={aiInfo} />
                </div>
              )}

              {activeTab === 'logs' && (
                <div className="max-w-5xl mx-auto">
                  <LogsViewer
                    realtimeLogs={realtimeLogs}
                    onClearLocalLogs={() => setRealtimeLogs([])}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
