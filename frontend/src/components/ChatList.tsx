import React, { useState, useMemo } from 'react';
import { MessageSquare, Heart, Briefcase, User, Users, Search, Sparkles } from 'lucide-react';

interface Chat {
  id: string;
  whatsappId: string;
  name: string;
  nickname?: string;
  relationship: 'friend' | 'family' | 'work' | 'acquaintance' | 'unknown' | string;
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
}

interface ChatListProps {
  chats: Chat[];
  selectedChatId: string | null;
  onSelectChat: (chatId: string) => void;
}

export const ChatList: React.FC<ChatListProps> = React.memo(({ chats, selectedChatId, onSelectChat }) => {
  const [search, setSearch] = useState('');

  const filteredChats = useMemo(() => {
    const query = search.toLowerCase();
    return chats.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        (c.nickname && c.nickname.toLowerCase().includes(query)) ||
        c.whatsappId.includes(query)
    );
  }, [chats, search]);

  const getRelationshipIcon = (rel: string) => {
    switch (rel.toLowerCase()) {
      case 'friend':
        return <Heart className="text-accent-pink w-3.5 h-3.5 fill-accent-pink/20" />;
      case 'family':
        return <Users className="text-accent-purple w-3.5 h-3.5" />;
      case 'work':
        return <Briefcase className="text-accent-blue w-3.5 h-3.5" />;
      case 'acquaintance':
        return <User className="text-gray-400 w-3.5 h-3.5" />;
      default:
        return <User className="text-gray-500 w-3.5 h-3.5" />;
    }
  };

  const getMoodEmoji = (mood: string) => {
    const m = mood.toLowerCase();
    if (m.includes('friendly') || m.includes('happy')) return '😊';
    if (m.includes('urgent') || m.includes('tense')) return '⚡';
    if (m.includes('sad') || m.includes('down')) return '😔';
    if (m.includes('angry')) return '😠';
    if (m.includes('professional') || m.includes('formal')) return '💼';
    return '💬';
  };

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full overflow-hidden">
      {/* Header Search */}
      <div className="p-4 border-b border-panelBorder flex flex-col gap-3">
        <h3 className="text-lg font-bold font-['Outfit'] flex items-center gap-2">
          <MessageSquare size={18} className="text-accent-blue" />
          Active Conversations
        </h3>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="Search contact or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#0d0d14]/60 border border-panelBorder rounded-xl py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-accent-blue/50 text-gray-200 placeholder-gray-500"
          />
        </div>
      </div>

      {/* List content */}
      <div className="flex-1 overflow-y-auto divide-y divide-panelBorder">
        {filteredChats.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No chats found.</div>
        ) : (
          filteredChats.map((chat) => {
            const isSelected = selectedChatId === chat.id;
            const time = new Date(chat.lastMessageTime).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            });

            return (
              <button
                key={chat.id}
                onClick={() => onSelectChat(chat.id)}
                className={`w-full p-4 flex flex-col text-left transition-all duration-200 ${
                  isSelected
                    ? 'bg-accent-blue/10 border-l-2 border-accent-blue'
                    : 'hover:bg-white/[0.02]'
                }`}
              >
                {/* Contact Name & Time */}
                <div className="flex items-center justify-between w-full mb-1">
                  <span className="font-semibold text-sm text-gray-200 flex items-center gap-2 truncate">
                    {chat.nickname || chat.name}
                    {chat.pendingDraft && (
                      <span className="flex items-center gap-0.5 text-xs text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded-full font-bold animate-pulse-subtle">
                        <Sparkles size={10} className="fill-amber-400" />
                        AI Draft
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-gray-500 font-medium shrink-0">{time}</span>
                </div>

                {/* Relationship and Mood badges */}
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="flex items-center gap-1 text-[10px] bg-[#12121e] border border-panelBorder px-2 py-0.5 rounded-md text-gray-400 font-medium uppercase tracking-wide">
                    {getRelationshipIcon(chat.relationship)}
                    {chat.relationship}
                  </span>
                  {chat.mood && (
                    <span className="text-[10px] bg-[#12121e] px-1.5 py-0.5 rounded-md text-gray-400 font-medium uppercase tracking-wide">
                      {getMoodEmoji(chat.mood)} {chat.mood}
                    </span>
                  )}
                </div>

                {/* Message preview */}
                <p className="text-xs text-gray-400 line-clamp-1 break-all pr-4">
                  {chat.lastMessage || <span className="italic text-gray-600">No messages logged yet</span>}
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
});
