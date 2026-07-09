import React, { useState, useEffect, useRef } from 'react';
import { Send, Check, X, Sparkles, User, Brain, Plus, Loader2, ShieldAlert, Star } from 'lucide-react';
import axios from 'axios';

interface Message {
  _id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: string;
  isFromMe: boolean;
}

interface Chat {
  id: string;
  whatsappId: string;
  name: string;
  nickname?: string;
  relationship: string;
  mood?: string;
  topic?: string;
  summary?: string;
  pendingDraft: {
    replyRecordId: string;
    aiDraftContent: string;
    reasoning: string;
  } | null;
}

interface ChatDetailProps {
  chat: Chat;
  messages: Message[];
  config: any;
  onSendMessage: (content: string) => Promise<void>;
  onApproveDraft: (replyRecordId: string, finalContent: string) => Promise<void>;
  onRejectDraft: (replyRecordId: string) => Promise<void>;
  onContactUpdated: () => void;
}

export const ChatDetail: React.FC<ChatDetailProps> = ({
  chat,
  messages,
  config,
  onSendMessage,
  onApproveDraft,
  onRejectDraft,
  onContactUpdated
}) => {
  const [inputText, setInputText] = useState('');
  const [draftOverride, setDraftOverride] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isActioningDraft, setIsActioningDraft] = useState(false);
  
  // Profile edit fields
  const [nickname, setNickname] = useState('');
  const [relationship, setRelationship] = useState('');
  const [newPreference, setNewPreference] = useState('');
  const [contactDbId, setContactDbId] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [generalSummary, setGeneralSummary] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Sync draft override when pendingDraft updates
  useEffect(() => {
    if (chat.pendingDraft) {
      setDraftOverride(chat.pendingDraft.aiDraftContent);
    } else {
      setDraftOverride('');
    }
  }, [chat.pendingDraft]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Sync states directly from passed chat prop (zero API calls!)
  useEffect(() => {
    if (chat) {
      setContactDbId(chat.contactId || null);
      setNickname(chat.nickname || '');
      setRelationship(chat.relationship || 'unknown');
      setPreferences(chat.preferences || []);
      setTopics(chat.topicsDiscussed || []);
      setGeneralSummary(chat.summary || '');
    }
  }, [chat]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending) return;

    setIsSending(true);
    try {
      await onSendMessage(inputText);
      setInputText('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  const handleApprove = async () => {
    if (!chat.pendingDraft || isActioningDraft) return;
    setIsActioningDraft(true);
    try {
      await onApproveDraft(chat.pendingDraft.replyRecordId, draftOverride);
    } catch (err) {
      console.error(err);
    } finally {
      setIsActioningDraft(false);
    }
  };

  const handleReject = async () => {
    if (!chat.pendingDraft || isActioningDraft) return;
    setIsActioningDraft(true);
    try {
      await onRejectDraft(chat.pendingDraft.replyRecordId);
    } catch (err) {
      console.error(err);
    } finally {
      setIsActioningDraft(false);
    }
  };

  const saveProfile = async () => {
    if (!contactDbId) return;
    setIsSavingProfile(true);
    try {
      await axios.patch(`/api/contacts/${contactDbId}`, {
        nickname: nickname,
        relationshipType: relationship,
        preferences: preferences,
        summary: generalSummary
      });
      onContactUpdated();
    } catch (err) {
      console.error('Failed to update contact:', err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const addPreference = () => {
    if (!newPreference.trim()) return;
    setPreferences([...preferences, newPreference.trim()]);
    setNewPreference('');
  };

  const removePreference = (index: number) => {
    setPreferences(preferences.filter((_, i) => i !== index));
  };

  const handleToggleWhitelist = async () => {
    try {
      await axios.post('/api/config/whitelist', { whatsappId: chat.whatsappId });
      onContactUpdated();
    } catch (err) {
      console.error('Failed to whitelist contact:', err);
    }
  };

  const handleToggleBlacklist = async () => {
    try {
      await axios.post('/api/config/blacklist', { whatsappId: chat.whatsappId });
      onContactUpdated();
    } catch (err) {
      console.error('Failed to blacklist contact:', err);
    }
  };

  const handleResetFilters = async () => {
    try {
      await axios.post('/api/config/remove-filter', { whatsappId: chat.whatsappId });
      onContactUpdated();
    } catch (err) {
      console.error('Failed to reset filters:', err);
    }
  };

  const isWhitelisted = config?.autoReplyFilters?.whitelistContacts?.includes(chat.whatsappId);
  const isBlacklisted = config?.autoReplyFilters?.blacklistContacts?.includes(chat.whatsappId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full min-h-[500px]">
      {/* Left Chat Window & Draft Area */}
      <div className="lg:col-span-2 flex flex-col glass-panel rounded-2xl overflow-hidden h-[620px]">
        {/* Chat Header */}
        <div className="p-4 border-b border-panelBorder flex justify-between items-center bg-white/[0.01]">
          <div>
            <h3 className="font-bold text-base text-gray-200">{chat.nickname || chat.name}</h3>
            <p className="text-xs text-gray-500 font-mono mt-0.5">{chat.whatsappId}</p>
          </div>
          {chat.mood && (
            <div className="px-3 py-1 bg-accent-blue/10 border border-accent-blue/20 rounded-full text-xs text-accent-blue font-semibold uppercase tracking-wider">
              Mood: {chat.mood}
            </div>
          )}
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#08080f]/40">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-500 text-sm">
              No messages logged for this chat.
            </div>
          ) : (
            messages.map((msg) => {
              const time = new Date(msg.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              });

              return (
                <div
                  key={msg._id}
                  className={`flex flex-col max-w-[75%] ${
                    msg.isFromMe ? 'ml-auto items-end' : 'mr-auto items-start'
                  }`}
                >
                  <div className="text-[10px] text-gray-500 mb-1 font-medium px-1">
                    {msg.isFromMe ? 'Me' : msg.senderName || chat.name} &bull; {time}
                  </div>
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-all ${
                      msg.isFromMe
                        ? 'bg-gradient-to-r from-accent-purple to-accent-blue text-white shadow-md shadow-accent-purple/5'
                        : 'bg-[#151522] border border-panelBorder text-gray-200'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* AI Reply Drafting Panel (Assist Mode) */}
        {chat.pendingDraft && (
          <div className="p-4 bg-[#0d0d18] border-t border-panelBorder flex flex-col gap-3 relative animate-slide-up">
            <div className="absolute top-3 right-3 text-amber-500 flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
              <Sparkles size={10} className="fill-amber-500" />
              AI Draft Suggestion
            </div>
            
            <div className="text-xs text-gray-400 font-medium">
              <span className="font-semibold text-amber-400">Decision Reasoning:</span>{' '}
              {chat.pendingDraft.reasoning}
            </div>

            <textarea
              value={draftOverride}
              onChange={(e) => setDraftOverride(e.target.value)}
              rows={2}
              className="w-full bg-[#151526] border border-panelBorder rounded-xl p-3 text-sm focus:outline-none focus:ring-1 focus:ring-amber-500/50 text-gray-200 resize-none font-['Plus_Jakarta_Sans']"
            />

            {config?.operatingMode === 'auto' ? (
              <div className="flex gap-2 justify-between items-center mt-1">
                <span className="text-xs text-accent-green font-semibold animate-pulse flex items-center gap-1.5 bg-accent-green/10 px-3 py-1.5 rounded-full border border-accent-green/20">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green"></span>
                  </span>
                  Auto-sending soon...
                </span>
                
                <div className="flex gap-2">
                  <button
                    onClick={handleReject}
                    disabled={isActioningDraft}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all font-semibold"
                  >
                    <X size={14} />
                    Cancel Auto-send
                  </button>
                  <button
                    onClick={handleApprove}
                    disabled={isActioningDraft}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-accent-green hover:bg-accent-green/80 text-gray-900 transition-all font-bold"
                  >
                    {isActioningDraft ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Check size={14} />
                    )}
                    Send Now
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2 justify-end">
                <button
                  onClick={handleReject}
                  disabled={isActioningDraft}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all font-semibold"
                >
                  <X size={14} />
                  Reject
                </button>
                <button
                  onClick={handleApprove}
                  disabled={isActioningDraft}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs bg-accent-green hover:bg-accent-green/80 text-gray-900 transition-all font-bold"
                >
                  {isActioningDraft ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Check size={14} />
                  )}
                  Approve & Send
                </button>
              </div>
            )}
          </div>
        )}

        {/* Manual Reply Form */}
        <form onSubmit={handleSend} className="p-4 border-t border-panelBorder flex gap-2 bg-[#09090f]">
          <input
            type="text"
            placeholder="Type your message manually..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isSending}
            className="flex-1 bg-[#10101a] border border-panelBorder rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-accent-blue/50 text-gray-200"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isSending}
            className="p-3 bg-accent-blue hover:bg-accent-blue/80 disabled:opacity-50 text-white rounded-xl transition-all shadow-lg shadow-accent-blue/10 flex items-center justify-center shrink-0"
          >
            {isSending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </form>
      </div>

      {/* Right Column Profile Details */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col gap-4 h-[620px] overflow-y-auto">
        <h3 className="font-bold text-lg font-['Outfit'] flex items-center gap-2 border-b border-panelBorder pb-3 text-gray-200">
          <Brain size={18} className="text-accent-purple" />
          AI Clone Memory
        </h3>

        {/* Nickname Form */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Nickname</label>
          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="w-full bg-[#101018] border border-panelBorder rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent-purple/50 text-gray-200"
            placeholder="e.g. Bro, Sis, Boss"
          />
        </div>

        {/* Relationship Type */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Relationship Type</label>
          <select
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            className="w-full bg-[#101018] border border-panelBorder rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent-purple/50 text-gray-200"
          >
            <option value="unknown">Unknown</option>
            <option value="friend">Friend</option>
            <option value="family">Family</option>
            <option value="work">Work Partner / Client</option>
            <option value="acquaintance">Acquaintance</option>
          </select>
        </div>

        {/* Relationship summary */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Dynamic Summary</label>
          <textarea
            value={generalSummary}
            onChange={(e) => setGeneralSummary(e.target.value)}
            rows={2}
            className="w-full bg-[#101018] border border-panelBorder rounded-xl p-3 text-sm focus:outline-none focus:ring-1 focus:ring-accent-purple/50 text-gray-200 resize-none"
            placeholder="Grok will update this, or write custom summaries here..."
          />
        </div>

        {/* Preferences Editor */}
        <div className="flex flex-col gap-2">
          <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Contact Preferences</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newPreference}
              onChange={(e) => setNewPreference(e.target.value)}
              className="flex-1 bg-[#101018] border border-panelBorder rounded-xl px-3 py-1.5 text-xs text-gray-200"
              placeholder="e.g. prefers short messages"
            />
            <button
              type="button"
              onClick={addPreference}
              className="p-2 bg-[#1b1b2f] hover:bg-[#25253f] border border-panelBorder rounded-xl text-gray-300 transition-all shrink-0"
            >
              <Plus size={14} />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {preferences.map((p, idx) => (
              <span
                key={idx}
                className="flex items-center gap-1.5 text-[10px] bg-accent-purple/10 border border-accent-purple/20 text-accent-purple px-2 py-1 rounded-md"
              >
                {p}
                <button
                  type="button"
                  onClick={() => removePreference(idx)}
                  className="hover:text-red-400 font-bold"
                >
                  &times;
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Topics discussed List */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Topics Discussed</label>
          <div className="flex flex-wrap gap-1.5 max-h-[80px] overflow-y-auto">
            {topics.length === 0 ? (
              <span className="text-xs text-gray-600 italic">No topics logged yet.</span>
            ) : (
              topics.map((t, idx) => (
                <span
                  key={idx}
                  className="text-[10px] bg-[#12121c] border border-panelBorder text-gray-400 px-2 py-0.5 rounded-md"
                >
                  {t}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Whitelist / Blacklist toggle */}
        <div className="flex flex-col gap-1.5 border-t border-panelBorder pt-4">
          <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Auto-Reply Configuration</label>
          <div className="grid grid-cols-2 gap-2 mt-1">
            <button
              onClick={handleToggleWhitelist}
              type="button"
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                isWhitelisted
                  ? 'bg-accent-green/20 border-accent-green text-accent-green shadow-sm'
                  : 'bg-[#101018] border-panelBorder text-gray-400 hover:text-gray-200 hover:bg-white/[0.01]'
              }`}
            >
              <Star size={13} className={isWhitelisted ? 'fill-accent-green' : ''} />
              Whitelist
            </button>

            <button
              onClick={handleToggleBlacklist}
              type="button"
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                isBlacklisted
                  ? 'bg-red-500/20 border-red-500 text-red-400 shadow-sm'
                  : 'bg-[#101018] border-panelBorder text-gray-400 hover:text-red-400 hover:bg-red-500/5'
              }`}
            >
              <ShieldAlert size={13} />
              Blacklist
            </button>
          </div>
          {(isWhitelisted || isBlacklisted) && (
            <button
              onClick={handleResetFilters}
              type="button"
              className="w-full text-center text-[10px] text-gray-500 hover:text-gray-300 font-semibold mt-1"
            >
              Reset Auto-Reply Filter
            </button>
          )}
        </div>

        {/* Action Button */}
        <button
          onClick={saveProfile}
          disabled={!contactDbId || isSavingProfile}
          className="mt-auto w-full py-2.5 bg-accent-purple hover:bg-accent-purple/80 text-white font-bold rounded-xl transition-all shadow-md shadow-accent-purple/10 text-xs flex items-center justify-center gap-2"
        >
          {isSavingProfile ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Brain size={14} />
          )}
          Update Clone Memory
        </button>
      </div>
    </div>
  );
};
