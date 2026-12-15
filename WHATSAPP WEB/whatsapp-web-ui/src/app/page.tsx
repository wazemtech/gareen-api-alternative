'use client';

import React, { useState, useEffect } from 'react';
import { WANavRail, NavTabType } from '../components/wa-nav-rail';
import { WAChatsSidebar } from '../components/wa-chats-sidebar';
import { WAChatWindow } from '../components/wa-chat-window';
import { WAComposer } from '../components/wa-composer';
import { WASettingsModal } from '../components/wa-settings-modal';
import { WACallModal } from '../components/wa-call-modal';
import { INITIAL_CONTACTS, ContactItem, MessageItem } from '../data/mock-chats';
import { DroppedFile } from '../components/wa-drag-drop';
import { StatusIcon, ChannelsIcon, CommunitiesIcon, MetaAIIcon } from '../components/wa-icons';
import { WAChatContextMenu } from '../components/wa-chat-context-menu';
import { WASidebarContextMenu } from '../components/wa-sidebar-context-menu';

export default function WhatsAppWebPage() {
  const [activeTab, setActiveTab] = useState<NavTabType>('CHATS');
  const [contacts, setContacts] = useState<ContactItem[]>(INITIAL_CONTACTS);
  const [activeContactId, setActiveContactId] = useState<string>('sir_adnan');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [callModal, setCallModal] = useState<{
    isOpen: boolean;
    type: 'VOICE' | 'VIDEO';
  }>({
    isOpen: false,
    type: 'VOICE',
  });
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
  });

  const handleChatContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({
      isOpen: true,
      position: { x: e.clientX, y: e.clientY },
    });
  };

  const handleContextMenuAction = (action: string) => {
    switch (action) {
      case 'Close chat':
        setActiveContactId('');
        break;
      case 'Clear chat':
        if (activeContact) {
          setContacts((prev) =>
            prev.map((c) =>
              c.id === activeContactId
                ? { ...c, messages: [], lastMessage: '' }
                : c
            )
          );
        }
        break;
      case 'Delete chat':
        if (activeContact) {
          const idToDelete = activeContactId;
          setContacts((prev) => prev.filter((c) => c.id !== idToDelete));
          const remaining = contacts.filter((c) => c.id !== idToDelete);
          setActiveContactId(remaining[0]?.id || '');
        }
        break;
      case 'AI replies':
        handleSendMessage('🤖 Summarize our conversation so far and suggest response options.');
        break;
      case 'Mute notifications':
        alert(`Muted notifications for ${activeContact?.displayName}`);
        break;
      case 'Block':
        alert(`Blocked ${activeContact?.displayName}`);
        break;
      case 'Report':
        alert(`Reported ${activeContact?.displayName} to WhatsApp`);
        break;
      case 'Select messages':
        alert('Select messages mode enabled');
        break;
      case 'Lock chat':
        alert(`Chat with ${activeContact?.displayName} is now locked`);
        break;
      case 'Chat theme':
        alert('Chat theme settings opened');
        break;
      case 'Add to favourites':
        alert(`Added ${activeContact?.displayName} to Favourites`);
        break;
      case 'Add to list':
        alert(`Added ${activeContact?.displayName} to custom list`);
        break;
      case 'Export chat':
        alert(`Exporting chat history for ${activeContact?.displayName}...`);
        break;
      case 'Send call link':
        alert(`Call link created & copied: https://call.whatsapp.com/${Math.random().toString(36).substring(7)}`);
        break;
      case 'New group call':
        setCallModal({ isOpen: true, type: 'VOICE' });
        break;
      case 'Contact info':
        alert(`Contact Info:\nName: ${activeContact?.displayName}\nPhone: ${activeContact?.phone}`);
        break;
      case 'Search':
        alert('Search inside chat activated');
        break;
      default:
        break;
    }
  };

  const [sidebarContextMenu, setSidebarContextMenu] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
    contactName: string;
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
    contactName: '',
  });

  const handleSidebarRowContextMenu = (e: React.MouseEvent) => {
    const row = (e.target as HTMLElement).closest('[role="row"], [data-testid^="list-item-"], [data-testid="cell-frame-container"]');
    if (row) {
      e.preventDefault();
      e.stopPropagation();
      const titleSpan =
        row.querySelector('[data-testid="cell-frame-title"] span[title]') ||
        row.querySelector('[data-testid="cell-frame-title"] span') ||
        row.querySelector('span[title]') ||
        row.querySelector('span');
      const title =
        titleSpan?.getAttribute('title') ||
        titleSpan?.textContent?.trim() ||
        'Chat';

      setSidebarContextMenu({
        isOpen: true,
        position: { x: e.clientX, y: e.clientY },
        contactName: title,
      });
    }
  };

  const handleSidebarMenuAction = (action: string, contactName?: string) => {
    switch (action) {
      case 'Archive chat':
        alert(`Archived chat: ${contactName}`);
        break;
      case 'Lock chat':
        alert(`Locked chat: ${contactName}`);
        break;
      case 'Mute notifications':
        alert(`Muted notifications for ${contactName}`);
        break;
      case 'Pin chat':
        alert(`Pinned chat: ${contactName}`);
        break;
      case 'Mark as unread':
        alert(`Marked as unread: ${contactName}`);
        break;
      case 'Add to favourites':
        alert(`Added ${contactName} to favourites`);
        break;
      case 'Add to list':
        alert(`Added ${contactName} to custom list`);
        break;
      case 'Block':
        alert(`Blocked ${contactName}`);
        break;
      case 'Clear chat':
        alert(`Cleared chat with ${contactName}`);
        break;
      case 'Delete chat':
        alert(`Deleted chat with ${contactName}`);
        break;
      default:
        break;
    }
  };

  // Calculate total unread messages across all contacts
  const totalUnreadCount = contacts.reduce((acc, c) => acc + c.unreadCount, 0);

  // Active contact object
  const activeContact = contacts.find((c) => c.id === activeContactId) || contacts[0];

  // Select contact handler: marks unread as 0
  const handleSelectContact = (id: string) => {
    setActiveContactId(id);
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c))
    );
  };

  // Send message handler with realistic delivery progression & auto-reply
  const handleSendMessage = (text: string) => {
    if (!text.trim()) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newOutboundMsg: MessageItem = {
      id: `msg_out_${Date.now()}`,
      messageId: `3EB_${Date.now().toString(16).toUpperCase()}`,
      toJid: activeContact.phone,
      direction: 'OUTBOUND',
      type: 'TEXT',
      status: 'SENT',
      content: text,
      timestamp: timeStr,
    };

    // Optimistic append
    setContacts((prev) =>
      prev.map((c) => {
        if (c.id === activeContactId) {
          return {
            ...c,
            lastMessage: text,
            lastMessageTime: timeStr,
            lastMessageStatus: 'SENT',
            messages: [...c.messages, newOutboundMsg],
          };
        }
        return c;
      })
    );

    // Progression 1: Delivered (Double Gray Tick) after 400ms
    setTimeout(() => {
      setContacts((prev) =>
        prev.map((c) => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessageStatus: 'DELIVERED',
              messages: c.messages.map((m) =>
                m.id === newOutboundMsg.id ? { ...m, status: 'DELIVERED' } : m
              ),
            };
          }
          return c;
        })
      );
    }, 450);

    // Progression 2: Read (Double Blue Tick) after 900ms
    setTimeout(() => {
      setContacts((prev) =>
        prev.map((c) => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessageStatus: 'READ',
              messages: c.messages.map((m) =>
                m.id === newOutboundMsg.id ? { ...m, status: 'READ' } : m
              ),
            };
          }
          return c;
        })
      );
    }, 1000);

    // Simulated instant smart AI reply for demo responsiveness
    setTimeout(() => {
      const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      let autoReplyText = 'Received on enterprise gateway. Processing query...';

      if (activeContact.id === 'sir_adnan') {
        autoReplyText = 'G theek hai. Kal dekhte hain.';
      } else if (activeContact.id === 'sir_kamran') {
        autoReplyText = 'Hmm theek hai... chhor diya gussa! 😊❤️';
      } else if (activeContact.id === 'muhammad_fasih') {
        autoReplyText = 'Haan bhai sun liya! Mast tha.';
      } else if (activeContact.id === 'yasir_jameel') {
        autoReplyText = 'Ok bhai, kar leta hoon.';
      }

      const inboundReplyMsg: MessageItem = {
        id: `msg_in_${Date.now()}`,
        messageId: `IN_${Date.now().toString(16).toUpperCase()}`,
        toJid: 'me',
        fromJid: activeContact.phone,
        direction: 'INBOUND',
        type: 'TEXT',
        status: 'READ',
        content: autoReplyText,
        timestamp: replyTime,
      };

      setContacts((prev) =>
        prev.map((c) => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessage: autoReplyText,
              lastMessageTime: replyTime,
              messages: [...c.messages, inboundReplyMsg],
            };
          }
          return c;
        })
      );
    }, 2200);
  };

  // Handle interactive button click demo
  const handleButtonClick = (buttonTitle: string) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const clickMsg: MessageItem = {
      id: `click_${Date.now()}`,
      messageId: `click_${Date.now().toString(16)}`,
      toJid: 'me',
      fromJid: activeContact.phone,
      direction: 'INBOUND',
      type: 'TEXT',
      status: 'READ',
      content: `[BUTTON_CLICK] ${buttonTitle}`,
      timestamp: timeStr,
    };

    setContacts((prev) =>
      prev.map((c) => {
        if (c.id === activeContactId) {
          return {
            ...c,
            lastMessage: `[BUTTON_CLICK] ${buttonTitle}`,
            lastMessageTime: timeStr,
            messages: [...c.messages, clickMsg],
          };
        }
        return c;
      })
    );

    // Gateway responds with contextual module or info
    setTimeout(() => {
      const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const gatewayResponseMsg: MessageItem = {
        id: `reply_btn_${Date.now()}`,
        messageId: `3EB_RESP_${Date.now().toString(16)}`,
        toJid: activeContact.phone,
        direction: 'OUTBOUND',
        type: 'TEXT',
        status: 'READ',
        content: `⚡ *Gateway Automated Response:*\nAap ne "${buttonTitle}" select kiya hai. Hamare live multi-instance REST engine par iska callback trigger ho chuka hai (Status: 200 OK).`,
        timestamp: replyTime,
      };

      setContacts((prev) =>
        prev.map((c) => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessage: gatewayResponseMsg.content,
              lastMessageTime: replyTime,
              lastMessageStatus: 'READ',
              messages: [...c.messages, gatewayResponseMsg],
            };
          }
          return c;
        })
      );
    }, 1200);
  };

  // Handle Voice/Video Call Suppression Trigger
  const handleCallSuppressed = () => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const noticeMsg: MessageItem = {
      id: `notice_cut_${Date.now()}`,
      messageId: `cut_${Date.now().toString(16)}`,
      toJid: activeContact.phone,
      direction: 'OUTBOUND',
      type: 'CALL_NOTICE',
      status: 'READ',
      content: '📵 *Incoming Call Declined by Gateway*\n\nVoice calls are not supported on this enterprise line. Call was automatically declined. Caller dispatched auto-reply notice.',
      timestamp: timeStr,
    };

    setContacts((prev) =>
      prev.map((c) => {
        if (c.id === activeContactId) {
          return {
            ...c,
            lastMessage: '📵 Call automatically declined by gateway',
            lastMessageTime: timeStr,
            lastMessageStatus: 'READ',
            messages: [...c.messages, noticeMsg],
          };
        }
        return c;
      })
    );
  };

  const [pendingFiles, setPendingFiles] = useState<DroppedFile[] | null>(null);

  const handleSendMediaMessage = (media: {
    type: 'IMAGE' | 'DOCUMENT';
    mediaUrl?: string;
    fileName?: string;
    fileSize?: string;
    caption?: string;
  }) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMediaMsg: MessageItem = {
      id: `msg_media_${Date.now()}`,
      messageId: `3EB_${Date.now().toString(16).toUpperCase()}`,
      toJid: activeContact.phone,
      direction: 'OUTBOUND',
      type: media.type,
      status: 'SENT',
      content: media.caption || media.fileName || 'Media',
      mediaUrl: media.mediaUrl,
      fileName: media.fileName,
      fileSize: media.fileSize,
      caption: media.caption,
      timestamp: timeStr,
    };

    setContacts((prev) =>
      prev.map((c) => {
        if (c.id === activeContactId) {
          return {
            ...c,
            lastMessage:
              media.type === 'IMAGE'
                ? media.caption
                  ? `📷 ${media.caption}`
                  : '📷 Photo'
                : `📄 ${media.fileName || 'Document'}`,
            lastMessageTime: timeStr,
            lastMessageStatus: 'SENT',
            messages: [...c.messages, newMediaMsg],
          };
        }
        return c;
      })
    );

    // Delivered
    setTimeout(() => {
      setContacts((prev) =>
        prev.map((c) => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessageStatus: 'DELIVERED',
              messages: c.messages.map((m) =>
                m.id === newMediaMsg.id ? { ...m, status: 'DELIVERED' } : m
              ),
            };
          }
          return c;
        })
      );
    }, 450);

    // Read
    setTimeout(() => {
      setContacts((prev) =>
        prev.map((c) => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessageStatus: 'READ',
              messages: c.messages.map((m) =>
                m.id === newMediaMsg.id ? { ...m, status: 'READ' } : m
              ),
            };
          }
          return c;
        })
      );
    }, 1000);

    // Smart contextual reply
    setTimeout(() => {
      const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const replyText =
        media.type === 'IMAGE'
          ? 'Wah mast picture hai!'
          : 'File receive ho gayi hai, review kar leta hoon.';

      const inboundReplyMsg: MessageItem = {
        id: `msg_in_${Date.now()}`,
        messageId: `IN_${Date.now().toString(16).toUpperCase()}`,
        toJid: 'me',
        fromJid: activeContact.phone,
        direction: 'INBOUND',
        type: 'TEXT',
        status: 'READ',
        content: replyText,
        timestamp: replyTime,
      };

      setContacts((prev) =>
        prev.map((c) => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessage: replyText,
              lastMessageTime: replyTime,
              messages: [...c.messages, inboundReplyMsg],
            };
          }
          return c;
        })
      );
    }, 2200);
  };

  return (
    <div className="flex h-screen w-screen bg-[#efeae2] overflow-hidden select-none fixed inset-0">
      {/* ── Phase 2: Modern WhatsApp Leftmost Navigation Rail ──────── */}
      <WANavRail
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unreadCount={totalUnreadCount}
        userName="Waseem"
        userPhone="+92 323 0284330"
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* ── Main View Switcher depending on Left Rail Tab ───────────── */}
      {activeTab === 'CHATS' && (
        <div className="flex-1 flex h-full min-w-0 overflow-hidden">
          {/* Phase 3: Chats List Sidebar (30% width) */}
          <div
            className="h-full flex flex-col shrink-0 w-[30%] min-w-[300px] bg-[#FFFFFF] border-r border-[#e9edef]"
            style={{ width: '30%', flex: '0 0 30%' }}
            onContextMenu={handleSidebarRowContextMenu}
          >
            <WAChatsSidebar
              contacts={contacts}
              activeContactId={activeContactId}
              onSelectContact={handleSelectContact}
              onNewChat={() => alert('Start a new chat: Select contact')}
            />
          </div>

          {/* Phase 4: Authentic Conversation Stream & Wallpaper (70% width) */}
          <div
            className="flex-1 flex flex-col h-full min-h-0 min-w-0 bg-[#efeae2] overflow-hidden w-[70%]"
            style={{ width: '70%', flex: '1 1 70%' }}
            onContextMenu={handleChatContextMenu}
          >
            {activeContact ? (
              <>
                <WAChatWindow
                  contact={activeContact}
                  onButtonClick={handleButtonClick}
                  onVoiceCall={() => setCallModal({ isOpen: true, type: 'VOICE' })}
                  onVideoCall={() => setCallModal({ isOpen: true, type: 'VIDEO' })}
                  onOpenMenu={(pos) => setContextMenu({ isOpen: true, position: pos })}
                  onSendMediaMessage={handleSendMediaMessage}
                  pendingDroppedFiles={pendingFiles}
                  onClearPendingDroppedFiles={() => setPendingFiles(null)}
                />

                {/* Phase 5: Authentic Bottom Message Composer */}
                <WAComposer
                  onSendMessage={handleSendMessage}
                  onSendMedia={(_type, files) => {
                    if (files && files.length > 0) {
                      setPendingFiles(files);
                    }
                  }}
                />
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-[#8696a0]">
                <p className="text-lg">Select a chat to start messaging</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Alternate Tab 1: Status / Stories View */}
      {activeTab === 'STATUS' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center text-[#00c298]">
            <StatusIcon className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-white">Status Updates</h2>
          <p className="text-sm max-w-sm text-center">
            View end-to-end encrypted 24-hour status updates from your synced contacts.
          </p>
          <button
            onClick={() => setActiveTab('CHATS')}
            className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
          >
            Back to Chats
          </button>
        </div>
      )}

      {/* Alternate Tab 2: Channels View */}
      {activeTab === 'CHANNELS' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center text-[#00c298]">
            <ChannelsIcon className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-white">WhatsApp Channels &amp; Newsletters</h2>
          <p className="text-sm max-w-sm text-center">
            Follow broadcast channels from companies, creators, and official gateways.
          </p>
          <button
            onClick={() => setActiveTab('CHATS')}
            className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
          >
            Back to Chats
          </button>
        </div>
      )}

      {/* Alternate Tab 3: Communities View */}
      {activeTab === 'COMMUNITIES' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center text-[#00c298]">
            <CommunitiesIcon className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-white">Communities</h2>
          <p className="text-sm max-w-sm text-center">
            Easily organize related groups and send announcements to everyone at once.
          </p>
          <button
            onClick={() => setActiveTab('CHATS')}
            className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
          >
            Back to Chats
          </button>
        </div>
      )}

      {/* Alternate Tab 4: Calls View */}
      {activeTab === 'CALLS' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center text-[#00c298]">
            <svg viewBox="0 0 24 24" height="32" width="32" fill="currentColor">
              <path d="M19.95 21c-2.08 0-4.14-.45-6.17-1.36a18.3 18.3 0 0 1-5.55-3.87 18.47 18.47 0 0 1-3.87-5.54C3.46 8.18 3 6.13 3 4.04A1.02 1.02 0 0 1 4.05 3H8.1c.23 0 .44.08.63.24a.9.9 0 0 1 .32.56l.65 3.5c.03.27.03.5-.02.67-.05.19-.15.35-.28.48L6.97 10.9c.34.62.73 1.21 1.2 1.79.45.57.96 1.13 1.5 1.66A17.59 17.59 0 0 0 13.1 17l2.35-2.35a1.61 1.61 0 0 1 1.3-.4l3.45.7c.23.07.43.19.57.36.16.18.23.37.23.59v4.05A1.02 1.02 0 0 1 19.95 21Z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Call Logs &amp; Suppression</h2>
          <p className="text-sm max-w-sm text-center">
            View incoming voice and video calls, with automated gateway call suppression and instant caller notices.
          </p>
          <div className="flex space-x-3">
            <button
              onClick={() => setCallModal({ isOpen: true, type: 'VOICE' })}
              className="px-4 py-2 rounded-lg bg-[#202c33] hover:bg-[#374248] text-[#00c298] font-bold text-xs shadow border border-[#2a3942]"
            >
              Simulate Test Call
            </button>
            <button
              onClick={() => setActiveTab('CHATS')}
              className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
            >
              Back to Chats
            </button>
          </div>
        </div>
      )}

      {/* Alternate Tab 5: Tools View */}
      {activeTab === 'TOOLS' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center text-[#00c298]">
            <svg viewBox="0 0 24 24" height="32" width="32" fill="none">
              <path fill="currentColor" d="M4 3h16c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 20 5H4a.97.97 0 0 1-.71-.29A.97.97 0 0 1 3 4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29Zm0 18a.97.97 0 0 1-.71-.29A.97.97 0 0 1 3 20v-6h-.17a.96.96 0 0 1-.78-.36.94.94 0 0 1-.2-.84l1-6a.99.99 0 0 1 .35-.58c.18-.14.4-.22.63-.22h16.35a.99.99 0 0 1 .98.8l.99 6c.07.32 0 .6-.2.84a.96.96 0 0 1-.77.36H21v6c0 .28-.1.52-.29.71A.94.94 0 0 1 20 21a.97.97 0 0 1-.71-.29A.97.97 0 0 1 19 20v-6h-4v6c0 .28-.1.52-.29.71A.94.94 0 0 1 14 21H4Zm1-2h8v-5H5v5Zm-.95-7h15.9l-.6-4H4.65l-.6 4Z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Business Tools &amp; Catalog</h2>
          <p className="text-sm max-w-sm text-center">
            Manage your storefront, product catalogs, automated greetings, and away messages.
          </p>
          <button
            onClick={() => setActiveTab('CHATS')}
            className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
          >
            Back to Chats
          </button>
        </div>
      )}

      {/* Alternate Tab 6: Advertise View */}
      {activeTab === 'ADVERTISE' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center text-[#00c298]">
            <svg viewBox="0 0 24 24" height="32" width="32" fill="currentColor">
              <path d="M21 13h-2a.97.97 0 0 1-.71-.29A.97.97 0 0 1 18 12c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h2c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 21 13Zm-4.4 3.8a.91.91 0 0 1 .65-.4c.27-.03.52.03.75.2l1.6 1.2c.23.17.37.38.4.65.03.27-.03.52-.2.75a.91.91 0 0 1-.65.4c-.27.03-.52-.03-.75-.2l-1.6-1.2a.91.91 0 0 1-.4-.65c-.03-.27.03-.52.2-.75Zm3-10.6L18 7.4c-.23.17-.48.23-.75.2a.91.91 0 0 1-.65-.4 1.03 1.03 0 0 1-.2-.75.91.91 0 0 1 .4-.65l1.6-1.2c.23-.17.48-.23.75-.2s.48.17.65.4c.17.23.23.48.2.75a.91.91 0 0 1-.4.65ZM5 15H4c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41v-2c0-.55.2-1.02.59-1.41C2.98 9.19 3.45 9 4 9h4l3.47-2.1c.34-.2.68-.2 1.02 0 .34.2.51.5.51.87v8.45c0 .39-.17.68-.51.88-.34.2-.68.2-1.02 0L8 15H7v3c0 .28-.1.52-.29.71A.94.94 0 0 1 6 19a.97.97 0 0 1-.71-.29A.97.97 0 0 1 5 18v-3Zm6-.55v-4.9L8.55 11H4v2h4.55L11 14.45Zm3 .9v-6.7A4.57 4.57 0 0 1 15.5 12a4.57 4.57 0 0 1-1.5 3.35Z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Advertise on Facebook &amp; Instagram</h2>
          <p className="text-sm max-w-sm text-center">
            Create click-to-WhatsApp ads to drive high-intent leads straight to your WhatsApp line.
          </p>
          <button
            onClick={() => setActiveTab('CHATS')}
            className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
          >
            Back to Chats
          </button>
        </div>
      )}

      {/* Alternate Tab 7: Media & Filter View */}
      {activeTab === 'MEDIA' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center text-[#00c298]">
            <svg viewBox="0 0 24 24" height="32" width="32" fill="currentColor">
              <path d="M13.25 12.5 12.1 11a.48.48 0 0 0-.4-.2c-.17 0-.3.07-.4.2l-1.68 2.2a.47.47 0 0 0-.06.53c.1.18.25.27.46.27h7.96c.21 0 .37-.1.46-.28.09-.18.07-.35-.07-.52l-2.42-3.17a.48.48 0 0 0-.4-.2c-.17 0-.3.06-.4.2l-1.9 2.47ZM8 18c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V4c0-.55.2-1.02.59-1.41C6.98 2.19 7.45 2 8 2h12c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v12c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H8Zm0-2h12V4H8v12Zm-4 6c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v13h13c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 17 22H4Z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Media, Links &amp; Docs Filter</h2>
          <p className="text-sm max-w-sm text-center">
            Search across shared photos, videos, voice notes, and documents across all synced conversations.
          </p>
          <button
            onClick={() => setActiveTab('CHATS')}
            className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
          >
            Back to Chats
          </button>
        </div>
      )}

      {/* Alternate Tab 8: Meta AI Assistant */}
      {activeTab === 'AI' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#111b21] text-[#8696a0] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#202c33] flex items-center justify-center">
            <MetaAIIcon className="w-10 h-10" />
          </div>
          <h2 className="text-xl font-bold text-white">Meta AI &amp; 24/7 Bot Assistant</h2>
          <p className="text-sm max-w-sm text-center">
            Self-hosted AI assistant integrated with ChatGPT &amp; Claude for zero-handoff automatic replies.
          </p>
          <button
            onClick={() => setActiveTab('CHATS')}
            className="px-4 py-2 rounded-lg bg-[#00a884] text-[#111b21] font-bold text-xs shadow"
          >
            Back to Chats
          </button>
        </div>
      )}

      {/* ── Settings & Configuration Modal ─────────────────────────── */}
      <WASettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        userName="Waseem"
        userPhone="+92 323 0284330"
      />

      {/* ── Simulated Call Suppression Modal ───────────────────────── */}
      <WACallModal
        isOpen={callModal.isOpen}
        onClose={() => setCallModal({ ...callModal, isOpen: false })}
        contactName={activeContact.displayName}
        contactPhone={activeContact.phone}
        callType={callModal.type}
        onCallSuppressed={handleCallSuppressed}
      />

      {/* ── Custom WhatsApp Web Right-Click Context Menu ─────────────── */}
      <WAChatContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={() => setContextMenu((prev) => ({ ...prev, isOpen: false }))}
        contactName={activeContact?.displayName}
        onAction={handleContextMenuAction}
      />

      {/* ── Custom WhatsApp Web Sidebar Chat Row Context Menu ───────── */}
      <WASidebarContextMenu
        isOpen={sidebarContextMenu.isOpen}
        position={sidebarContextMenu.position}
        contactName={sidebarContextMenu.contactName}
        onClose={() => setSidebarContextMenu((prev) => ({ ...prev, isOpen: false }))}
        onAction={handleSidebarMenuAction}
      />
    </div>
  );
}
