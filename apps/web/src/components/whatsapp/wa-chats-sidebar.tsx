'use client';

import React, { useState } from 'react';
import { ContactItem } from '../data/whatsapp-types';

export type FilterChipType = 'ALL' | 'UNREAD' | 'FAVOURITES' | 'GROUPS';

interface WAChatsSidebarProps {
  contacts?: ContactItem[];
  labels?: Array<{chatId:string;favourite:boolean;lists:string[]}>;
  activeContactId: string;
  onSelectContact: (id: string) => void;
  onNewChat?: () => void;
  onAction?: (action:string) => void;
  onAvatarError?: (id: string) => void;
}

export function WAChatsSidebar({
  contacts = [],
  labels = [],
  onAction,
  activeContactId,
  onSelectContact,
  onNewChat,
  onAvatarError,
}: WAChatsSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChipType>('ALL');
  const [showMenu, setShowMenu] = useState(false);
  const [selectedList,setSelectedList]=useState('');
  const listNames=[...new Set(labels.flatMap(l=>l.lists))];

  const isRowVisible = (idx: number, name: string, isGroup: boolean, hasUnread: boolean) => {
    if (activeFilter === 'UNREAD' && !hasUnread) return false;
    if (activeFilter === 'GROUPS' && !isGroup) return false;
    const contact=contacts[idx]; const saved=labels.find(l=>l.chatId===contact?.id||l.chatId===contact?.destinationJid);
    if (activeFilter === 'FAVOURITES'&&!saved?.favourite) return false;
    if(selectedList&&!saved?.lists.includes(selectedList))return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return name.toLowerCase().includes(q);
    }
    return true;
  };

  return (
    <div
      id="wa-sidebar-root"
      className="w-full shrink-0 border-r border-[#e9edef] h-full flex flex-col bg-[#FFFFFF] select-none overflow-hidden relative"
      style={{ width: '100%', height: '100%', flex: '1 1 100%' }}
    >
      {/* 100% Exact WhatsApp Web CSS Rules Strictly Scoped to Sidebar */}
      <style dangerouslySetInnerHTML={{
        __html: `
          #wa-sidebar-root {
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            flex: 1 1 100% !important;
            height: 100% !important;
            background-color: #FFFFFF !important;
            display: flex !important;
            flex-direction: column !important;
            overflow: hidden !important;
            border-right: 1px solid #e9edef !important;
            box-sizing: border-box !important;
          }
          #wa-sidebar-root > .x9f619 {
            width: 100% !important;
            height: 100% !important;
            display: flex !important;
            flex-direction: column !important;
            overflow: hidden !important;
            flex: 1 1 auto !important;
            min-height: 0 !important;
            max-width: 100% !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"],
          #wa-sidebar-root header.x570efc {
            height: 59px !important;
            min-height: 59px !important;
            max-height: 59px !important;
            background-color: #FFFFFF !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            padding: 0 16px !important;
            width: 100% !important;
            flex-shrink: 0 !important;
            border-bottom: 1px solid #f0f2f5 !important;
            box-sizing: border-box !important;
            position: relative !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"] > div.x78zum5,
          #wa-sidebar-root header.x570efc > div.x78zum5 {
            width: 100% !important;
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            justify-content: space-between !important;
            height: 100% !important;
            box-sizing: border-box !important;
          }
          #wa-sidebar-root [data-testid="drawer-title-body"] {
            display: flex !important;
            align-items: center !important;
            height: 100% !important;
          }
          #wa-sidebar-root [data-testid="drawer-title-body"] h2 {
            margin: 0 !important;
            padding: 0 !important;
            display: flex !important;
            align-items: center !important;
          }
          #wa-sidebar-root [data-testid="wa-wordmark"] {
            color: #111b21 !important;
            display: flex !important;
            align-items: center !important;
          }
          #wa-sidebar-root [data-testid="wa-wordmark"] svg {
            display: block !important;
            color: #111b21 !important;
            fill: #111b21 !important;
            height: 28px !important;
            width: 104px !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"] span.x1okw0bk {
            display: flex !important;
            align-items: center !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"] .x1s70e7g {
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            gap: 10px !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"] button {
            width: 40px !important;
            height: 40px !important;
            border-radius: 50% !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            color: #54656f !important;
            background: transparent !important;
            border: none !important;
            cursor: pointer !important;
            padding: 0 !important;
            margin: 0 !important;
            outline: none !important;
            transition: background-color 0.15s ease, color 0.15s ease !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"] button:hover {
            background-color: #f5f6f6 !important;
            color: #111b21 !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"] button div {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
          #wa-sidebar-root [data-testid="chatlist-header"] button svg {
            width: 24px !important;
            height: 24px !important;
            fill: currentColor !important;
            color: inherit !important;
            display: block !important;
          }
          #wa-sidebar-root #side {
            width: 100% !important;
            display: flex !important;
            flex-direction: column !important;
            flex: 1 1 auto !important;
            min-height: 0 !important;
            overflow: hidden !important;
            background-color: #FFFFFF !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] {
            padding: 7px 12px 6px 12px !important;
            width: 100% !important;
            flex-shrink: 0 !important;
            box-sizing: border-box !important;
            background-color: #FFFFFF !important;
            border-bottom: 1px solid #f0f2f5 !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] > div,
          #wa-sidebar-root [data-testid="chat-list-search-container"] .x1gxa6cn,
          #wa-sidebar-root [data-testid="chat-list-search-container"] [dir="ltr"],
          #wa-sidebar-root [data-testid="chat-list-search-container"] .x5yr21d {
            width: 100% !important;
            display: flex !important;
            align-items: center !important;
            box-sizing: border-box !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] .x4wrhlh {
            background-color: #f0f2f5 !important;
            border-radius: 8px !important;
            height: 35px !important;
            display: flex !important;
            align-items: center !important;
            padding: 0 12px !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] .xw4jnvo {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            color: #54656f !important;
            flex-shrink: 0 !important;
            margin-right: 10px !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] .xw4jnvo svg {
            color: #54656f !important;
            fill: currentColor !important;
            width: 18px !important;
            height: 18px !important;
            display: block !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] .x1iyjqo2 {
            flex: 1 1 auto !important;
            display: flex !important;
            align-items: center !important;
            min-width: 0 !important;
            height: 100% !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] input {
            background: transparent !important;
            border: none !important;
            outline: none !important;
            color: #111b21 !important;
            font-size: 14.5px !important;
            line-height: 20px !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            caret-color: #00a884 !important;
          }
          #wa-sidebar-root [data-testid="chat-list-search-container"] input::placeholder {
            color: #667781 !important;
            font-size: 14.5px !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] {
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            gap: 8px !important;
            padding: 8px 12px 10px 12px !important;
            overflow-x: auto !important;
            scrollbar-width: none !important;
            flex-shrink: 0 !important;
            background-color: #FFFFFF !important;
            border-bottom: 1px solid #f0f2f5 !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"]::-webkit-scrollbar {
            display: none !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] button {
            background: transparent !important;
            background-color: transparent !important;
            color: #54656f !important;
            border-radius: 9999px !important;
            border: 1px solid #e9edef !important;
            height: 32px !important;
            padding: 0 12px !important;
            font-size: 14px !important;
            font-weight: 500 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            white-space: nowrap !important;
            transition: all 0.15s ease !important;
            box-sizing: border-box !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] button span {
            color: inherit !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] button:hover {
            background-color: #f5f6f6 !important;
            border-color: #8696a0 !important;
            color: #111b21 !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] button[aria-selected="true"] {
            background: transparent !important;
            background-color: transparent !important;
            color: #008069 !important;
            border: 1px solid #00a884 !important;
            font-weight: 600 !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] button[aria-selected="true"]:hover {
            background-color: rgba(0, 168, 132, 0.05) !important;
            border-color: #00a884 !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] button[aria-selected="true"] span {
            color: #008069 !important;
            font-weight: 600 !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] #new-filter {
            min-width: 32px !important;
            width: 32px !important;
            height: 32px !important;
            padding: 0 !important;
            border-radius: 50% !important;
            border: 1px solid #e9edef !important;
            background: transparent !important;
            background-color: transparent !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] #new-filter:hover {
            background-color: #f5f6f6 !important;
            border-color: #8696a0 !important;
          }
          #wa-sidebar-root [role="tablist"][aria-label="chat-list-filters"] #new-filter svg {
            color: #54656f !important;
            fill: currentColor !important;
            width: 20px !important;
            height: 20px !important;
          }
          #wa-sidebar-root .xof6966.xqnxcvj {
            padding: 0 12px 8px 12px !important;
            width: 100% !important;
            flex-shrink: 0 !important;
            background-color: #FFFFFF !important;
          }
          #wa-sidebar-root .xof6966.xqnxcvj > div {
            background-color: #f0f2f5 !important;
            border: 1px solid #e9edef !important;
            border-radius: 10px !important;
            padding: 10px 12px !important;
            display: flex !important;
            align-items: flex-start !important;
            gap: 12px !important;
            position: relative !important;
            color: #111b21 !important;
          }
          #wa-sidebar-root .xof6966.xqnxcvj button {
            color: #54656f !important;
          }
          #wa-sidebar-root #pane-side {
            width: 100% !important;
            flex: 1 1 auto !important;
            min-height: 0 !important;
            overflow-y: auto !important;
            position: relative !important;
            background-color: #FFFFFF !important;
            scrollbar-width: thin !important;
            scrollbar-color: rgba(11, 20, 26, 0.2) transparent !important;
          }
          #wa-sidebar-root #pane-side::-webkit-scrollbar {
            width: 6px !important;
          }
          #wa-sidebar-root #pane-side::-webkit-scrollbar-thumb {
            background-color: rgba(11, 20, 26, 0.2) !important;
            border-radius: 3px !important;
          }
          #wa-sidebar-root #pane-side::-webkit-scrollbar-track {
            background: transparent !important;
          }
          #wa-sidebar-root [role="grid"][aria-label="Chat list"] {
            display: flex !important;
            flex-direction: column !important;
            height: auto !important;
            width: 100% !important;
            background-color: #FFFFFF !important;
          }
          #wa-sidebar-root [role="row"] {
            position: relative !important;
            transform: none !important;
            width: 100% !important;
            height: 76px !important;
            min-height: 76px !important;
            display: flex !important;
            align-items: center !important;
            cursor: pointer !important;
            transition: background-color 0.12s ease !important;
            border-bottom: none !important;
            background-color: #FFFFFF !important;
          }
          #wa-sidebar-root [role="row"]:hover {
            background-color: #f5f6f6 !important;
          }
          #wa-sidebar-root [role="row"][aria-selected="true"] {
            background-color: #f0f2f5 !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-container"] {
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            width: 100% !important;
            height: 76px !important;
            padding-left: 14px !important;
            padding-right: 0 !important;
            gap: 14px !important;
            box-sizing: border-box !important;
            border-bottom: none !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-container"] > .x78zum5:first-child,
          #wa-sidebar-root [data-testid="cell-frame-container"] > div:first-child {
            width: 48px !important;
            height: 48px !important;
            flex-shrink: 0 !important;
            position: relative !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-container"] img {
            width: 48px !important;
            height: 48px !important;
            border-radius: 50% !important;
            object-fit: cover !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-container"] > .x78zum5:last-child,
          #wa-sidebar-root [data-testid="cell-frame-container"] > div:last-child {
            flex: 1 1 auto !important;
            min-width: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: center !important;
            height: 100% !important;
            padding: 10px 28px 10px 0 !important;
            border-bottom: 1px solid #f0f2f5 !important;
            box-sizing: border-box !important;
          }
          #wa-sidebar-root [role="gridcell"][aria-colindex="2"] {
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
            margin-bottom: 2px !important;
            box-sizing: border-box !important;
          }
          #wa-sidebar-root [role="gridcell"][aria-colindex="1"] {
            display: flex !important;
            align-items: center !important;
            flex-shrink: 0 !important;
            margin-left: 8px !important;
            margin-right: 6px !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-title"] {
            font-size: 16px !important;
            color: #111b21 !important;
            font-weight: 500 !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
            flex: 1 1 auto !important;
            min-width: 0 !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-title"] span {
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
            color: #111b21 !important;
            font-weight: 500 !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-primary-detail"] {
            font-size: 12px !important;
            color: #667781 !important;
            flex-shrink: 0 !important;
            margin-left: 8px !important;
            margin-right: 6px !important;
            white-space: nowrap !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-primary-detail"] span {
            color: #667781 !important;
            font-size: 12px !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-primary-detail"].x1v5yvga span,
          #wa-sidebar-root [data-testid="cell-frame-primary-detail"] .x1v5yvga {
            color: #00a884 !important;
            font-weight: 500 !important;
          }
          #wa-sidebar-root [data-testid="cell-frame-secondary"] {
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
            font-size: 13.5px !important;
            color: #667781 !important;
          }
          #wa-sidebar-root [data-testid="last-msg-status"] {
            display: flex !important;
            align-items: center !important;
            gap: 4px !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
            flex: 1 1 auto !important;
            min-width: 0 !important;
            color: #667781 !important;
          }
          #wa-sidebar-root [data-testid="last-msg-status"] span {
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
            color: #667781 !important;
          }
          #wa-sidebar-root [data-testid="last-msg-status"] svg {
            color: #667781 !important;
            fill: currentColor !important;
          }
          #wa-sidebar-root [data-testid="last-msg-status"] svg title+path[d*="M14.73"],
          #wa-sidebar-root [data-testid="last-msg-status"] svg[fill="currentColor"] path[d*="M14.73"] {
            color: #53bdeb !important;
            fill: #53bdeb !important;
          }
          #wa-sidebar-root [data-testid="icon-unread-count"] {
            background-color: #25d366 !important;
            color: #FFFFFF !important;
            border-radius: 9999px !important;
            font-weight: 700 !important;
            font-size: 11px !important;
            height: 20px !important;
            min-width: 20px !important;
            padding: 0 6px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            line-height: 1 !important;
          }
          #wa-sidebar-root [data-testid="icon-unread-count"] span {
            color: #FFFFFF !important;
            font-weight: 700 !important;
          }
          #wa-sidebar-root [data-testid="mute-notifications-refreshed"],
          #wa-sidebar-root [aria-label="Pinned chat"] {
            color: #8696a0 !important;
            display: flex !important;
            align-items: center !important;
          }
          #wa-sidebar-root [aria-label="Pinned chat"] svg,
          #wa-sidebar-root [data-testid="mute-notifications-refreshed"] svg {
            color: #8696a0 !important;
            fill: currentColor !important;
          }
          #wa-sidebar-root [data-testid="you-label"] {
            color: #667781 !important;
            font-size: 13px !important;
            margin-left: 4px !important;
          }
          #wa-sidebar-root .html-div,
          #wa-sidebar-root .html-span,
          #wa-sidebar-root .html-button,
          #wa-sidebar-root .html-h2,
          #wa-sidebar-root .html-input {
            box-sizing: border-box;
          }
          #wa-integrated #wa-sidebar-root button[data-testid="real-chat-row"] {
            box-sizing: border-box !important;
            display: flex !important;
            flex-flow: row nowrap !important;
            align-items: center !important;
            gap: 13px !important;
            width: 100% !important;
            max-width: 100% !important;
            height: 76px !important;
            min-height: 76px !important;
            padding: 10px 14px !important;
            overflow: hidden !important;
          }
          #wa-integrated #wa-sidebar-root div[data-testid="real-chat-avatar"] {
            box-sizing: border-box !important;
            width: 48px !important;
            min-width: 48px !important;
            max-width: 48px !important;
            height: 48px !important;
            min-height: 48px !important;
            max-height: 48px !important;
            flex: 0 0 48px !important;
            border-radius: 50% !important;
            overflow: hidden !important;
            contain: strict !important;
          }
          #wa-integrated #wa-sidebar-root div[data-testid="real-chat-avatar"] > span {
            position: absolute !important;
            inset: 0 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            margin: 0 !important;
            padding: 0 !important;
            text-align: center !important;
          }
          #wa-integrated #wa-sidebar-root [data-testid="real-chat-avatar-icon"] {
            position: absolute !important;
            left: 50% !important;
            top: 50% !important;
            width: 26px !important;
            height: 26px !important;
            transform: translate(-50%, -50%) !important;
            color: #667781 !important;
          }
          #wa-integrated #wa-sidebar-root div[data-testid="real-chat-content"] {
            box-sizing: border-box !important;
            display: block !important;
            flex: 1 1 0% !important;
            width: auto !important;
            min-width: 0 !important;
            max-width: calc(100% - 61px) !important;
            height: auto !important;
            padding: 0 !important;
            overflow: hidden !important;
          }
          #wa-integrated #wa-sidebar-root div[data-testid="real-chat-title-line"] {
            display: flex !important;
            flex-flow: row nowrap !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
            min-width: 0 !important;
            height: 22px !important;
            line-height: 22px !important;
            overflow: hidden !important;
          }
          #wa-integrated #wa-sidebar-root [data-testid="real-chat-title"] {
            line-height: 22px !important;
            height: 22px !important;
          }
          #wa-integrated #wa-sidebar-root [data-testid="real-chat-preview"] {
            display: block !important;
            height: 20px !important;
            line-height: 20px !important;
            margin-top: 2px !important;
            padding: 0 !important;
            overflow: hidden !important;
          }
          #wa-sidebar-root .html-button {
            background: transparent;
            border: none;
            cursor: pointer;
            padding: 0;
            outline: none;
          }
          #wa-sidebar-root .html-h2 {
            margin: 0;
            padding: 0;
            font-weight: normal;
          }
          #wa-sidebar-root .html-input {
            border: none;
            outline: none;
          }
        `
      }} />

      <div className="x9f619 x1n2onr6 x5yr21d x17dzmu4 x1i1dayz x2ipvbc xjdofhw x78zum5 xdt5ytf x12xzxwr x1plvlek xryxfnj x570efc x18dvir5 xxljpkc x18pi947 xck4lzl x1gluznb xahwd2o x10fiusa x1a0bplq xc995h1">
        <header
          data-testid="chatlist-header"
          className="x570efc x9f619 x78zum5 x1okw0bk x6s0dn4 x1peatla x14ug900 x1280gxy x889kno x1a8lsjc x106a9eq x1xnnf8n relative"
        >
          <div className="x78zum5 x1okw0bk x6s0dn4 xh8yej3 x14wi4xw xexx8yu xyri2b x18d9i69 x1c1uobl">
            <div data-testid="drawer-title-body" className="x1iyjqo2 x6ikm8r x10wlt62 x1mzt3pk">
              <h2 className="html-h2 xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1vvkbs x1heor9g x1qlqyl8 x1pd3egz x1a2a7pz x193iq5w xeuugli">
                <span
                  className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x1hx0egp x1aueamr xjb2p0i xo1l8bm xladpa3 x1ic7a3i"
                  style={{
                    '--x-fontSize': '22px',
                    '--x-lineHeight': '15.6406px',
                    '--x-8dd7yt': '-0.0137em',
                    '--x-hxtmnb': '0.0137em',
                  } as React.CSSProperties}
                >
                  <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6">
                    <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">
                      <span data-testid="wa-wordmark" aria-hidden={false} aria-label="WhatsApp" data-icon="wa-wordmark" className="x17t9dm2">
                        <svg viewBox="0 0 104 28" height="28" width="104" preserveAspectRatio="xMidYMid meet" className="" fill="none">
                          <title>wa-wordmark</title>
                          <path
                            fill="currentColor"
                            d="m69.56 15.13 2.05-6.26 2.07 6.26zm28.8 3.94c-1.49 0-2.33-1.04-2.33-3.16v-.54c0-1.92.89-3.09 2.42-3.09 1.25 0 2.27.89 2.27 3.35s-.93 3.44-2.36 3.44m-5.55 6.43h3.2v-5.36a3.8 3.8 0 0 0 3.15 1.52c2.98 0 4.84-2.34 4.84-6.12 0-3.77-1.6-5.85-4.62-5.85-1.5 0-2.61.54-3.46 1.67v-1.32h-3.1zm-7.04-6.43c-1.49 0-2.33-1.04-2.33-3.16v-.54c0-1.92.89-3.09 2.42-3.09 1.25 0 2.27.89 2.27 3.35s-.93 3.44-2.36 3.44m-5.55 6.43h3.2v-5.36a3.8 3.8 0 0 0 3.15 1.52c2.98 0 4.84-2.34 4.84-6.12 0-3.77-1.6-5.85-4.62-5.85-1.5 0-2.61.54-3.46 1.67v-1.32h-3.1zm-16.06-4.19h3.41l1.14-3.41h5.81l1.15 3.41h3.52L73.69 5.9h-4zm-5.42.35c3.26 0 4.92-1.34 4.92-3.54S62.62 15 59.64 14.5l-1.4-.24c-1.2-.2-1.58-.58-1.58-1.2 0-.63.48-1.13 1.84-1.13 1.27 0 1.8.47 2 1.68h2.99c-.17-2.57-1.82-3.93-4.99-3.93-2.96 0-4.86 1.28-4.86 3.46s1.27 3.02 4.13 3.5l1.3.21c1.18.2 1.46.63 1.46 1.28 0 .75-.5 1.23-1.86 1.23s-2.14-.52-2.26-1.7h-3.05c.1 2.8 2.16 3.99 5.38 3.99m-8.86-.09c1 0 2.01-.28 2.62-.7v-2.41q-.92.52-1.73.52c-.93 0-1.43-.39-1.43-1.58v-4.86h3.16v-2.5h-3.16v-3.1H46.5v1.73c0 .97-.23 1.38-1.2 1.38h-.85v2.5h1.7v4.97c0 2.61 1 4.06 3.74 4.06m-11.96-2.16c-1.04 0-1.62-.45-1.62-1.25 0-.9.67-1.34 2.22-1.6a5 5 0 0 0 2.06-.7v1.11c0 1.49-1.06 2.44-2.66 2.44m-.82 2.25c1.66 0 2.83-.7 3.74-1.7q.16.8.56 1.35h3.02q-.8-1.27-.78-3.76v-3.6c0-2.68-1.42-4.26-4.8-4.26-2.97 0-4.72 1.23-5.07 3.93h2.92c.17-1.03.8-1.64 2.05-1.64 1.17 0 1.84.48 1.84 1.3s-.5 1.1-2.7 1.42c-2.4.35-4.6 1.21-4.6 3.63 0 2.16 1.53 3.33 3.82 3.33m-15.61-.35h3.2v-6.6c0-.79.19-1.15.66-1.63a2.5 2.5 0 0 1 1.77-.73c1.06 0 1.62.58 1.62 2v6.96h3.2v-7.56c0-2.61-1.3-4.06-3.74-4.06-1.25 0-2.42.4-3.52 1.69V5.89h-3.2zm-17.34 0h3.52l2.55-11.12 2.59 11.12h3.56L20.45 5.9h-3.54l-2.42 11.38-2.59-11.3H8.7L6.07 17.33 3.65 5.89H0z"
                          />
                        </svg>
                      </span>
                    </span>
                  </span>
                </span>
              </h2>
            </div>
            <span className="x1okw0bk">
              <div className="x1s70e7g x78zum5 x6s0dn4 x1afcbsf x14ug900">
                <div className="x150mmf0">
                  <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j">
                    <button
                      aria-label="Menu"
                      aria-disabled={false}
                      aria-expanded={showMenu}
                      aria-haspopup="menu"
                      tabIndex={0}
                      type="button"
                      className="html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w xuwfzo9 x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf"
                      data-tab="2"
                      onClick={() => setShowMenu(!showMenu)}
                    >
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                          <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                            <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                              <svg viewBox="0 0 24 24" height="24" width="24" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                                <title>ic-more-vert</title>
                                <path
                                  fill="currentColor"
                                  d="M12 20c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41 0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41 0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Zm0-6c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41 0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41 0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Zm0-6c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41 0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41 0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Z"
                                />
                              </svg>
                            </span>
                          </div>
                          <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x6s0dn4 x78zum5 x1vjfegm x1c4vz4f" />
                        </div>
                      </div>
                    </button>
                  </span>
                </div>
                <div>
                  <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j">
                    <div className="x1n2onr6">
                      <button
                        data-tab="2"
                        aria-label="New chat"
                        aria-disabled={false}
                        tabIndex={0}
                        type="button"
                        className="html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xfn3atn x1pse0pq x1yxkqql xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf"
                        onClick={onNewChat}
                      >
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                          <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                            <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                              <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                                <svg viewBox="0 0 24 24" height="24" width="24" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                                  <title>wds-ic-new-chat-filled</title>
                                  <path
                                    fill="currentColor"
                                    fillRule="evenodd"
                                    d="M19.33 4C20.81 4 22 5.2 22 6.67v10.66c0 1.48-1.2 2.67-2.67 2.67H5.67A2.67 2.67 0 0 1 3 17.33V8.85L.94 5.53A1 1 0 0 1 1.8 4h17.54Zm-9.8 9h1.98v1.97c0 .43.25.85.67.98a1 1 0 0 0 1.31-.94v-2.02h1.98c.43 0 .85-.25.98-.67a1 1 0 0 0-.94-1.31h-2.02V9.03c0-.43-.25-.85-.67-.98a1 1 0 0 0-1.31.94v2.02H9.49a1 1 0 0 0-.94 1.31c.13.42.55.67.98.67Z"
                                    clipRule="evenodd"
                                  />
                                </svg>
                              </span>
                            </div>
                            <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x6s0dn4 x78zum5 x1vjfegm x1c4vz4f" />
                          </div>
                        </div>
                      </button>
                    </div>
                  </span>
                </div>
              </div>
            </span>
          </div>
          {/* Dropdown Menu when 3-dots clicked */}
          {showMenu && <div role="menu" style={{position:'absolute',right:12,top:50,zIndex:50,padding:8,borderRadius:16,background:'#fff',color:'#000',boxShadow:'0 8px 24px #0002'}}>{['New group','New list','Settings'].map(action=><button role="menuitem" key={action} style={{display:'block',padding:10}} onClick={()=>{setShowMenu(false);onAction?.(action)}}>{action}</button>)}</div>}
        </header>
        <div style={{display:'flex',gap:8,padding:'4px 16px'}}><select aria-label="Custom chat list" value={selectedList} onChange={e=>setSelectedList(e.target.value)} style={{flex:1,minWidth:0,background:'#fff',color:'#000',borderRadius:10,border:'1px solid var(--ui-line)',padding:6}}><option value="">All lists</option>{listNames.map(name=><option key={name}>{name}</option>)}</select><button onClick={()=>onAction?.('New list')}>New list</button></div>
        <div id="side" className="x78zum5 x1n2onr6 xdt5ytf x5yr21d x6ikm8r x10wlt62 x1280gxy"><div className="x1c4vz4f x2lah0s xdl72j9 x1280gxy"><div className="x1n2onr6 x11uqc5h x9f619 x78zum5 x1okw0bk xdj0cbh xexx8yu x18d9i69 x1280gxy x1qhh985 x1sy0etr x1phvje8 xcldk2z x7a106z x4tpdpg" data-testid="chat-list-search-container"><div className="x1n2onr6 x9f619 x98rzlu x1plvlek xryxfnj"><div className="x1gxa6cn xa0aww2"><div dir="ltr" className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x5yr21d xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1q0g3np xh8yej3 x78zum5 x6s0dn4 x9f619 x4wrhlh x1w9h8z1 xn2mukg x1yo0frk x2b5yea x1vqgdyp xq91m4v x1fxkg6m x1x15s1u x17mvztg x1bsbh89 xxyb0qf x8qhm2e"><div className="html-div xdj266r xat24cr xexx8yu xyri2b x18d9i69 x1c1uobl xw4jnvo x1qx5ct2 x1yzq74r xv4jd37 xhslqc4"><span aria-hidden="true"><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-search</title><path fill="currentColor" d="M9.5 16a6.27 6.27 0 0 1-4.61-1.89A6.27 6.27 0 0 1 3 9.5c0-1.82.63-3.35 1.89-4.61A6.27 6.27 0 0 1 9.5 3c1.82 0 3.35.63 4.61 1.89A6.27 6.27 0 0 1 16 9.5a6.1 6.1 0 0 1-1.3 3.8l5.6 5.6c.18.18.27.42.27.7 0 .28-.09.52-.27.7a.95.95 0 0 1-.7.27.95.95 0 0 1-.7-.27l-5.6-5.6A5.96 5.96 0 0 1 9.5 16Zm0-2c1.25 0 2.31-.44 3.19-1.31A4.34 4.34 0 0 0 14 9.5c0-1.25-.44-2.31-1.31-3.19A4.34 4.34 0 0 0 9.5 5c-1.25 0-2.31.44-3.19 1.31A4.34 4.34 0 0 0 5 9.5c0 1.25.44 2.31 1.31 3.19A4.34 4.34 0 0 0 9.5 14Z"></path></svg></span></div><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1iyjqo2"><input role="textbox" aria-label="Search or start a new chat" autoComplete="off" dir="ltr" id="_r_a_" placeholder="Search or start a new chat" className="html-input xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x1c1uobl x14ug900 xjbqb8w x1v8p93f x1o3jo1z x16stqrj xv5lvn5 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x972fbf x10w94by x1qhh985 x14e42zd x9f619 x1qx5ct2 xlyipyv xh8yej3 x1uvtmcs x1hcheoe x1nzty39 xkrh14z x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu" type="text" data-tab="3" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />{searchQuery && (<button type="button" aria-label="Clear search" onClick={() => setSearchQuery("")} className="html-button" style={{ "color": "#54656f", "display": "flex", "alignItems": "center", "justifyContent": "center", "padding": "2px", "cursor": "pointer", "marginLeft": "6px", "flexShrink": 0 } as React.CSSProperties}><svg viewBox="0 0 24 24" height="18" width="18" fill="currentColor"><path d="m19.6 17.2-5.3-5.3 5.3-5.3-1.8-1.8-5.3 5.4-5.3-5.3-1.8 1.7 5.3 5.3-5.3 5.3L7.2 19l5.3-5.3 5.3 5.3 1.8-1.8Z"></path></svg></button>)}</div></div></div></div></div></div></div><div><span className=""></span></div></div><div tabIndex={-1} className="x1iorvi4 x10b6aqq x106a9eq x2vl965 x1280gxy x78zum5 x1q0g3np xozqiw3 x2lah0s xfex06f xeuugli x2lwn1j x6ikm8r x10wlt62" role="tablist" aria-label="chat-list-filters"><div hidden></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "ALL"} aria-controls="chat-list" data-tab="3" id="all-filter" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "ALL" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("ALL")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="All"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "ALL" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">All</span></span></span></span></div></div></div></button></span></div></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "UNREAD"} aria-controls="chat-list" id="label_item_9" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "UNREAD" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("UNREAD")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="Unread"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "UNREAD" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">Unread</span></span></span></span></div></div></div></button></span></div></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "FAVOURITES"} aria-controls="chat-list" id="label_item_10" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "FAVOURITES" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("FAVOURITES")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="Favourites"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "FAVOURITES" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">Favourites</span></span></span></span></div></div></div></button></span></div></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "GROUPS"} aria-controls="chat-list" id="label_item_11" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "GROUPS" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("GROUPS")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="Groups"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "GROUPS" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">Groups</span></span></span></span></div></div></div></button></span></div></div><div tabIndex={-1} data-tab="3"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected="false" aria-controls="chat-list" aria-label="New list" id="new-filter" role="tab" tabIndex={0} type="button" className="html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne xjbqb8w xhslqc4 xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x14qfxbe" onClick={() => onAction?.('New list')}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span aria-hidden="true" className="x1qx5ct2 xw4jnvo"><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-add</title><path fill="currentColor" d="M11 13H6a.97.97 0 0 1-.71-.29A.97.97 0 0 1 5 12c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h5V6c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v5h5c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 18 13h-5v5c0 .28-.1.52-.29.71A.94.94 0 0 1 12 19a.97.97 0 0 1-.71-.29A.97.97 0 0 1 11 18v-5Z"></path></svg></span></div></div></div></button></span></div></div><div id="pane-side" data-scrolltracepolicy="wa.web.chatlist" className="x1n2onr6 x1vjfegm x78zum5 xdt5ytf x1iyjqo2 x1odjw0f x1280gxy"><div tabIndex={0} className="" data-tab="4"><div tabIndex={-1} className="" data-testid="chat-list" style={{ "pointerEvents": "auto" } as React.CSSProperties}><div aria-label="Chat list" className="x1y332i5 x1n2onr6 x6ikm8r x10wlt62 x16ovd2e" role="grid" aria-rowcount={contacts.length} style={{ "height": "auto" } as React.CSSProperties}>
          {contacts.filter((c,index) => isRowVisible(index, c.displayName + ' ' + c.phone, !!c.isGroup, c.unreadCount > 0)).map(contact => (
            <button key={contact.id} role="row" data-testid="real-chat-row" data-contact-id={contact.id} aria-selected={activeContactId === contact.id}
              onClick={() => onSelectContact(contact.id)} style={{display:'flex',alignItems:'center',gap:13,width:'100%',height:76,padding:'10px 14px',textAlign:'left',background:activeContactId===contact.id?'#f0f2f5':'#fff',borderBottom:'1px solid #f0f2f5',color:'#111b21'}}>
              <div data-testid="real-chat-avatar" style={{width:48,height:48,borderRadius:'50%',background:'#dfe5e7',display:'grid',placeItems:'center',position:'relative',flexShrink:0,color:'#54656f'}}>{contact.avatarInitials?<span style={{fontSize:20,lineHeight:1,textTransform:'uppercase'}}>{contact.avatarInitials}</span>:<svg data-testid="real-chat-avatar-icon" aria-label="No profile photo" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.8 20c.7-4 3.1-6 7.2-6s6.5 2 7.2 6"/></svg>}{contact.avatarUrl&&<img src={contact.avatarUrl} alt="" referrerPolicy="no-referrer" style={{position:'absolute',inset:0,width:48,height:48,borderRadius:'50%',objectFit:'cover'}} onError={event=>{event.currentTarget.style.display='none';onAvatarError?.(contact.id)}}/>}</div>
              <div data-testid="real-chat-content" style={{minWidth:0,flex:1}}><div data-testid="real-chat-title-line" style={{display:'flex',justifyContent:'space-between',gap:8}}><span data-testid="real-chat-title" style={{fontSize:17,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{contact.displayName}</span><span style={{fontSize:11,color:'#667781',whiteSpace:'nowrap'}}>{contact.lastMessageTime}</span></div>
              <div data-testid="real-chat-preview" style={{fontSize:13,color:'#667781',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',marginTop:2}}>{contact.lastMessage}</div></div>
              {contact.unreadCount>0 && <span style={{background:'#25d366',borderRadius:20,padding:'2px 7px',fontSize:12}}>{contact.unreadCount}</span>}
            </button>
          ))}
          {!contacts.length && <p style={{padding:24,color:'#667781'}}>No conversations yet.</p>}
        </div></div></div></div></div></div>

      {/* Dropdown Menu for 3-dots */}
      {showMenu && <div role="menu" style={{position:'absolute',right:12,top:50,zIndex:50,padding:8,borderRadius:16,background:'#fff',color:'#000',boxShadow:'0 8px 24px #0002'}}>{['New group','New list','Settings'].map(action=><button role="menuitem" key={action} style={{display:'block',padding:10}} onClick={()=>{setShowMenu(false);onAction?.(action)}}>{action}</button>)}</div>}
    </div>
  );
}
