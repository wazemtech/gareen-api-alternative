'use client';

import React from 'react';
import {
  MessageSquare,
  CircleDashed,
  Radio,
  Users2,
  Sparkles,
  Settings,
  Table as TableIcon,
  ShieldCheck,
  User,
} from 'lucide-react';

interface WANavRailProps {
  activeTab: 'CHATS' | 'STATUS' | 'CHANNELS' | 'COMMUNITIES' | 'AI' | 'TABLE';
  setActiveTab: (tab: 'CHATS' | 'STATUS' | 'CHANNELS' | 'COMMUNITIES' | 'AI' | 'TABLE') => void;
  unreadCount?: number;
  instanceName?: string;
  phoneNumber?: string;
  onOpenSettings?: () => void;
}

export function WANavRail({
  activeTab,
  setActiveTab,
  unreadCount = 0,
  instanceName,
  phoneNumber,
  onOpenSettings,
}: WANavRailProps) {
  return (
    <div className="w-[60px] shrink-0 bg-background border-r border-border flex flex-col justify-between py-3 items-center z-20 select-none">
      {/* Top Icons Group */}
      <div className="flex flex-col items-center space-y-3 w-full">
        {/* Chats Tab */}
        <button
          onClick={() => setActiveTab('CHATS')}
          className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all ${
            activeTab === 'CHATS'
              ? 'bg-[#374248] text-foreground shadow-inner'
              : 'text-[#8696a0] hover:text-foreground hover:bg-muted'
          }`}
          title="Chats"
        >
          <MessageSquare className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#00a884] text-[#111b21] text-[9px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Status / Stories Tab */}
        <button
          onClick={() => setActiveTab('STATUS')}
          className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all ${
            activeTab === 'STATUS'
              ? 'bg-[#374248] text-foreground'
              : 'text-[#8696a0] hover:text-foreground hover:bg-muted'
          }`}
          title="Status"
        >
          <CircleDashed className="h-5 w-5" />
        </button>

        {/* Channels Tab */}
        <button
          onClick={() => setActiveTab('CHANNELS')}
          className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all ${
            activeTab === 'CHANNELS'
              ? 'bg-[#374248] text-foreground'
              : 'text-[#8696a0] hover:text-foreground hover:bg-muted'
          }`}
          title="Channels"
        >
          <Radio className="h-5 w-5" />
        </button>

        {/* Communities Tab */}
        <button
          onClick={() => setActiveTab('COMMUNITIES')}
          className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all ${
            activeTab === 'COMMUNITIES'
              ? 'bg-[#374248] text-foreground'
              : 'text-[#8696a0] hover:text-foreground hover:bg-muted'
          }`}
          title="Communities"
        >
          <Users2 className="h-5 w-5" />
        </button>

        {/* Meta AI / Assistant */}
        <button
          onClick={() => setActiveTab('AI')}
          className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all ${
            activeTab === 'AI'
              ? 'bg-[#374248] text-foreground'
              : 'text-[#8696a0] hover:text-foreground hover:bg-muted'
          }`}
          title="Meta AI Assistant"
        >
          <Sparkles className="h-5 w-5" />
        </button>

        {/* Audit Table Toggle */}
        <button
          onClick={() => setActiveTab(activeTab === 'TABLE' ? 'CHATS' : 'TABLE')}
          className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all ${
            activeTab === 'TABLE'
              ? 'bg-[#00a884] text-[#111b21] font-bold'
              : 'text-[#8696a0] hover:text-foreground hover:bg-muted'
          }`}
          title="Audit Table Mode"
        >
          <TableIcon className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Icons Group */}
      <div className="flex flex-col items-center space-y-3 w-full">
        {/* Settings Button */}
        <button
          onClick={onOpenSettings}
          className="h-10 w-10 rounded-full flex items-center justify-center text-[#8696a0] hover:text-foreground hover:bg-muted transition-all"
          title="Settings"
        >
          <Settings className="h-5 w-5" />
        </button>

        {/* Profile / Device Avatar with Online Dot */}
        <div className="relative cursor-pointer" title={`${instanceName || 'WhatsApp'} (+${phoneNumber || ''})`}>
          <div className="h-9 w-9 rounded-full bg-[#005c4b] border border-[#00a884]/40 flex items-center justify-center text-foreground text-xs font-bold shadow">
            {instanceName ? instanceName.slice(0, 2).toUpperCase() : <User className="h-4 w-4" />}
          </div>
          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#00a884] border-2 border-[#202c33]" />
        </div>
      </div>
    </div>
  );
}
