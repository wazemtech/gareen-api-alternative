'use client';

import React, { useState } from 'react';
import { ContactItem } from '../data/mock-chats';

export type FilterChipType = 'ALL' | 'UNREAD' | 'FAVOURITES' | 'GROUPS';

interface WAChatsSidebarProps {
  contacts?: ContactItem[];
  activeContactId: string;
  onSelectContact: (id: string) => void;
  onNewChat?: () => void;
}

export function WAChatsSidebar({
  activeContactId,
  onSelectContact,
  onNewChat,
}: WAChatsSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChipType>('ALL');
  const [showMenu, setShowMenu] = useState(false);

  const isRowVisible = (idx: number, name: string, isGroup: boolean, hasUnread: boolean) => {
    if (activeFilter === 'UNREAD' && !hasUnread) return false;
    if (activeFilter === 'GROUPS' && !isGroup) return false;
    if (activeFilter === 'FAVOURITES' && idx > 1) return false;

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
          {showMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
              <div
                className="absolute right-4 top-[50px] w-[200px] bg-[#ffffff] rounded-md shadow-2xl py-2 z-50 border border-[#e9edef] select-none"
                style={{ boxShadow: '0 4px 16px rgba(11,20,26,0.12)' }}
              >
                <div
                  className="px-6 py-2.5 text-[14.5px] text-[#111b21] hover:bg-[#f5f6f6] cursor-pointer transition-colors"
                  onClick={() => { setShowMenu(false); onNewChat?.(); }}
                >
                  New group
                </div>
                <div
                  className="px-6 py-2.5 text-[14.5px] text-[#111b21] hover:bg-[#f5f6f6] cursor-pointer transition-colors"
                  onClick={() => setShowMenu(false)}
                >
                  New community
                </div>
                <div
                  className="px-6 py-2.5 text-[14.5px] text-[#111b21] hover:bg-[#f5f6f6] cursor-pointer transition-colors"
                  onClick={() => setShowMenu(false)}
                >
                  Starred messages
                </div>
                <div
                  className="px-6 py-2.5 text-[14.5px] text-[#111b21] hover:bg-[#f5f6f6] cursor-pointer transition-colors"
                  onClick={() => setShowMenu(false)}
                >
                  Select chats
                </div>
                <div
                  className="px-6 py-2.5 text-[14.5px] text-[#111b21] hover:bg-[#f5f6f6] cursor-pointer transition-colors"
                  onClick={() => setShowMenu(false)}
                >
                  Settings
                </div>
                <div
                  className="px-6 py-2.5 text-[14.5px] text-[#111b21] hover:bg-[#f5f6f6] cursor-pointer transition-colors"
                  onClick={() => setShowMenu(false)}
                >
                  Log out
                </div>
              </div>
            </>
          )}
        </header>
        <div id="side" className="x78zum5 x1n2onr6 xdt5ytf x5yr21d x6ikm8r x10wlt62 x1280gxy"><div className="x1c4vz4f x2lah0s xdl72j9 x1280gxy"><div className="x1n2onr6 x11uqc5h x9f619 x78zum5 x1okw0bk xdj0cbh xexx8yu x18d9i69 x1280gxy x1qhh985 x1sy0etr x1phvje8 xcldk2z x7a106z x4tpdpg" data-testid="chat-list-search-container"><div className="x1n2onr6 x9f619 x98rzlu x1plvlek xryxfnj"><div className="x1gxa6cn xa0aww2"><div dir="ltr" className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x5yr21d xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1q0g3np xh8yej3 x78zum5 x6s0dn4 x9f619 x4wrhlh x1w9h8z1 xn2mukg x1yo0frk x2b5yea x1vqgdyp xq91m4v x1fxkg6m x1x15s1u x17mvztg x1bsbh89 xxyb0qf x8qhm2e"><div className="html-div xdj266r xat24cr xexx8yu xyri2b x18d9i69 x1c1uobl xw4jnvo x1qx5ct2 x1yzq74r xv4jd37 xhslqc4"><span aria-hidden="true"><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-search</title><path fill="currentColor" d="M9.5 16a6.27 6.27 0 0 1-4.61-1.89A6.27 6.27 0 0 1 3 9.5c0-1.82.63-3.35 1.89-4.61A6.27 6.27 0 0 1 9.5 3c1.82 0 3.35.63 4.61 1.89A6.27 6.27 0 0 1 16 9.5a6.1 6.1 0 0 1-1.3 3.8l5.6 5.6c.18.18.27.42.27.7 0 .28-.09.52-.27.7a.95.95 0 0 1-.7.27.95.95 0 0 1-.7-.27l-5.6-5.6A5.96 5.96 0 0 1 9.5 16Zm0-2c1.25 0 2.31-.44 3.19-1.31A4.34 4.34 0 0 0 14 9.5c0-1.25-.44-2.31-1.31-3.19A4.34 4.34 0 0 0 9.5 5c-1.25 0-2.31.44-3.19 1.31A4.34 4.34 0 0 0 5 9.5c0 1.25.44 2.31 1.31 3.19A4.34 4.34 0 0 0 9.5 14Z"></path></svg></span></div><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1iyjqo2"><input role="textbox" aria-label="Search or start a new chat" autoComplete="off" dir="ltr" id="_r_a_" placeholder="Search or start a new chat" className="html-input xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x1c1uobl x14ug900 xjbqb8w x1v8p93f x1o3jo1z x16stqrj xv5lvn5 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x972fbf x10w94by x1qhh985 x14e42zd x9f619 x1qx5ct2 xlyipyv xh8yej3 x1uvtmcs x1hcheoe x1nzty39 xkrh14z x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu" type="text" data-tab="3" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />{searchQuery && (<button type="button" aria-label="Clear search" onClick={() => setSearchQuery("")} className="html-button" style={{ "color": "#54656f", "display": "flex", "alignItems": "center", "justifyContent": "center", "padding": "2px", "cursor": "pointer", "marginLeft": "6px", "flexShrink": 0 } as React.CSSProperties}><svg viewBox="0 0 24 24" height="18" width="18" fill="currentColor"><path d="m19.6 17.2-5.3-5.3 5.3-5.3-1.8-1.8-5.3 5.4-5.3-5.3-1.8 1.7 5.3 5.3-5.3 5.3L7.2 19l5.3-5.3 5.3 5.3 1.8-1.8Z"></path></svg></button>)}</div></div></div></div></div></div></div><div><span className=""></span></div></div><div tabIndex={-1} className="x1iorvi4 x10b6aqq x106a9eq x2vl965 x1280gxy x78zum5 x1q0g3np xozqiw3 x2lah0s xfex06f xeuugli x2lwn1j x6ikm8r x10wlt62" role="tablist" aria-label="chat-list-filters"><div hidden></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "ALL"} aria-controls="chat-list" data-tab="3" id="all-filter" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "ALL" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("ALL")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="All"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "ALL" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">All</span></span></span></span></div></div></div></button></span></div></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "UNREAD"} aria-controls="chat-list" id="label_item_9" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "UNREAD" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("UNREAD")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="Unread"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "UNREAD" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">Unread</span></span></span></span></div></div></div></button></span></div></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "FAVOURITES"} aria-controls="chat-list" id="label_item_10" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "FAVOURITES" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("FAVOURITES")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="Favourites"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "FAVOURITES" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">Favourites</span></span></span></span></div></div></div></button></span></div></div><div><div data-testid="filter-button" role="none"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected={activeFilter === "GROUPS"} aria-controls="chat-list" id="label_item_11" role="tab" tabIndex={0} type="button" className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu x18d9i69 x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne ${activeFilter === "GROUPS" ? "x1abdmlv xk4n5i7" : "xjbqb8w xhslqc4"} xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x1iw51ew xde1mab`} onClick={() => setActiveFilter("GROUPS")}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span title="Groups"><span className={`x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw ${activeFilter === "GROUPS" ? "xk4n5i7" : "xhslqc4"} x1qh4rir x87ps6o x1f6kntn xjb2p0i xfjzk2p x8r4c90 x1ic7a3i x12xpedu`} style={{ "--x-fontSize": "14px", "--x-lineHeight": "9.9531px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x1plvlek xryxfnj x1n2onr6"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">Groups</span></span></span></span></div></div></div></button></span></div></div><div tabIndex={-1} data-tab="3"><span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j"><button aria-selected="false" aria-controls="chat-list" aria-label="New list" id="new-filter" role="tab" tabIndex={0} type="button" className="html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xnj1f2r x2uibgs xkveyfu x12llq9 x1n2onr6 x1ypdohk x1s928wv x1j6awrg x1m1drc7 x17cx49 xnbfe2x x1xrz1ek x77mdso x1fidlvn x1nys2zw x14gt54a x2q1x1w xmf22ne xjbqb8w xhslqc4 xtnn1bt x9v5kkp xmw7ebm xrdum7p x3oybdh x13t8fmb x11xpdln xum2xem xgqtt45 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x10w6t97 x14qfxbe" onClick={() => {}}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3"><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x1iyjqo2 x6s0dn4 x78zum5 xl56j7k x1vjfegm"><span aria-hidden="true" className="x1qx5ct2 xw4jnvo"><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-add</title><path fill="currentColor" d="M11 13H6a.97.97 0 0 1-.71-.29A.97.97 0 0 1 5 12c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h5V6c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v5h5c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 18 13h-5v5c0 .28-.1.52-.29.71A.94.94 0 0 1 12 19a.97.97 0 0 1-.71-.29A.97.97 0 0 1 11 18v-5Z"></path></svg></span></div></div></div></button></span></div></div><div id="pane-side" data-scrolltracepolicy="wa.web.chatlist" className="x1n2onr6 x1vjfegm x78zum5 xdt5ytf x1iyjqo2 x1odjw0f x1280gxy"><div tabIndex={0} className="" data-tab="4"><div tabIndex={-1} className="" data-testid="chat-list" style={{ "pointerEvents": "auto" } as React.CSSProperties}><div aria-label="Chat list" className="x1y332i5 x1n2onr6 x6ikm8r x10wlt62 x16ovd2e" role="grid" aria-rowcount={431} style={{ "height": "auto" } as React.CSSProperties}>
          {isRowVisible(0, "Sir Adnan Shahib", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-0" style={{ "zIndex": "1000000", "transition": "none", "height": "76px", "transform": "translateY(0px)" } as React.CSSProperties} onClick={() => onSelectContact("sir_adnan")} aria-selected={activeContactId === "sir_adnan"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/631733487_2137414107124300_1232792667046840508_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gEKGmCOdmyvAn-_WO1z99isnFcWw8bJVHp087N6mvifYw&amp;oe=6ABA5E74&amp;_nc_sid=5e03e0&amp;_nc_cat=100" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Sir Adnan Shahib" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Sir Adnan Shahib</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>11:22 AM</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Photo" data-testid="last-msg-status"><div className="x78zum5 x1okw0bk xhslqc4 x1xp8n7a xamitd3 xl56j7k x16q7b9a"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-read</title><path fill="currentColor" d="M14.73 6.01a1 1 0 0 1 1.41-.15l.01.01a1 1 0 0 1 .15 1.41L7.6 18.01a1 1 0 0 1-.73.37h-.05c-.26 0-.52-.11-.71-.3l-4.03-4.09a.99.99 0 0 1 0-1.41.99.99 0 0 1 1.41 0l3.25 3.29 7.99-9.86Zm5.71.12a1 1 0 0 1 1.41-.15h-.01a1 1 0 0 1 .15 1.41l-8.41 10.45a1 1 0 0 1-.73.37h-.05a1 1 0 0 1-.71-.3l-1.36-1.26a.55.55 0 0 1-.02-.81l.56-.68c.21-.2.53-.21.75-.03l.71.58 7.71-9.58Z"></path></svg></span></div><div className="x1rg5ohu x1c4vz4f x2lah0s xdl72j9 xhslqc4 x16dsc37 x1qx5ct2 x1p8j9ns" data-testid="chat-msg-symbol"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-image</title><path fill="currentColor" d="M5 21c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V5c0-.55.2-1.02.59-1.41C3.98 3.19 4.45 3 5 3h14c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v14c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H5Zm0-2h14V5H5v14Zm2-2h10c.2 0 .35-.1.45-.27a.44.44 0 0 0-.05-.53l-2.75-3.67a.48.48 0 0 0-.4-.2c-.17 0-.3.06-.4.2L11.25 16 9.4 13.53a.48.48 0 0 0-.4-.2c-.17 0-.3.06-.4.2l-2 2.67a.44.44 0 0 0-.05.53c.1.18.25.27.45.27Z"></path></svg></span></div><span dir="auto" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Photo</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""><div className="x1rg5ohu xf6vk7d x1j53mea x16dsc37 xhslqc4" aria-label="Pinned chat"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-push-pin</title><path fill="currentColor" d="M16 5v7l1.7 1.7a1 1 0 0 1 .3.73V15c0 .28-.1.52-.29.71A.94.94 0 0 1 17 16h-4v5.85c0 .28-.1.52-.29.71a.94.94 0 0 1-.71.29.97.97 0 0 1-.71-.29.97.97 0 0 1-.29-.71V16H7a.97.97 0 0 1-.71-.29A.97.97 0 0 1 6 15v-.57a1.03 1.03 0 0 1 .3-.73L8 12V5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 7 4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h8c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 16 5Zm-7.15 9h6.3L14 12.85V5h-4v7.85L8.85 14Z"></path></svg></span></div></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(1, "Sir Kamran Shahib", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-1" style={{ "zIndex": "999999", "transition": "none", "height": "76px", "transform": "translateY(76px)" } as React.CSSProperties} onClick={() => onSelectContact("sir_kamran")} aria-selected={activeContactId === "sir_kamran"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xyri2b x18d9i69 x1c1uobl xqtp20y x1n2onr6 xh8yej3 x1jm3axb" style={{ "--x-paddingTop": "100%" } as React.CSSProperties}><div className="html-div x1qjc9v5 x1q0q8m5 x1qhh985 x18b5jzi x10w94by x1t7ytsu x14e42zd x13fuv20 x972fbf x1ey2m1c x9f619 x78zum5 xdt5ytf x1iyjqo2 xs83m0k xtijo5x x1o0tod x1qughib xat24cr x14z9mp x1lziwak xdj266r x2lwn1j xeuugli x18d9i69 xyri2b x1c1uobl xexx8yu x10l6tqk x13vifvy x1ja2u2z"><svg aria-hidden={true} className="x5yr21d xh8yej3" height="48" width="48"><mask id="_r_s0_"><g fill="white"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g><g fill="black"></g></mask><g mask="url(#_r_s0_)"><rect fill="var(--WDS-components-profile-photo-surface-cobalt)" height="calc(100% - 0px)" width="calc(100% - 0px)" x="0" y="0"></rect><g fill="transparent" stroke="var(--WDS-components-outline-profile-photo)" strokeWidth="1"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g><foreignObject x="0" y="0" width="48" height="48"><div className="x6s0dn4 x78zum5 x5yr21d xl56j7k xh8yej3 xfjzk2p xo5v014 xtvhhri x87ps6o x14rh7hd xdmh292" style={{ "--x-color": "var(--WDS-components-profile-photo-content-cobalt)", "--x-fontSize": "20px" } as React.CSSProperties}>SK</div></foreignObject></g></svg></div></div></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Sir Kamran Shahib" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Sir Kamran Shahib</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Thursday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Sir g" data-testid="last-msg-status"><div className="x78zum5 x1okw0bk x1xp8n7a xamitd3 xl56j7k x1rv0e52 x16q7b9a"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-read</title><path fill="currentColor" d="M14.73 6.01a1 1 0 0 1 1.41-.15l.01.01a1 1 0 0 1 .15 1.41L7.6 18.01a1 1 0 0 1-.73.37h-.05c-.26 0-.52-.11-.71-.3l-4.03-4.09a.99.99 0 0 1 0-1.41.99.99 0 0 1 1.41 0l3.25 3.29 7.99-9.86Zm5.71.12a1 1 0 0 1 1.41-.15h-.01a1 1 0 0 1 .15 1.41l-8.41 10.45a1 1 0 0 1-.73.37h-.05a1 1 0 0 1-.71-.3l-1.36-1.26a.55.55 0 0 1-.02-.81l.56-.68c.21-.2.53-.21.75-.03l.71.58 7.71-9.58Z"></path></svg></span></div><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Sir g</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""><div className="x1rg5ohu xf6vk7d x1j53mea x16dsc37 xhslqc4" aria-label="Pinned chat"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-push-pin</title><path fill="currentColor" d="M16 5v7l1.7 1.7a1 1 0 0 1 .3.73V15c0 .28-.1.52-.29.71A.94.94 0 0 1 17 16h-4v5.85c0 .28-.1.52-.29.71a.94.94 0 0 1-.71.29.97.97 0 0 1-.71-.29.97.97 0 0 1-.29-.71V16H7a.97.97 0 0 1-.71-.29A.97.97 0 0 1 6 15v-.57a1.03 1.03 0 0 1 .3-.73L8 12V5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 7 4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h8c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 16 5Zm-7.15 9h6.3L14 12.85V5h-4v7.85L8.85 14Z"></path></svg></span></div></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(2, "Muhammad Fasih", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-2" style={{ "zIndex": "999998", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(152px)" } as React.CSSProperties} onClick={() => onSelectContact("muhammad_fasih")} aria-selected={activeContactId === "muhammad_fasih"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={0} className="" aria-selected="true"><div data-testid="cell-frame-container" className="xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x4wrhlh x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d" data-testid="chatlist-status-ring"><div tabIndex={0} className="" role="button" aria-label="View status"><div className="x3nfvp2 x1n2onr6"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xyri2b x18d9i69 x1c1uobl xqtp20y x1n2onr6 xh8yej3 x1jm3axb" style={{ "--x-paddingTop": "100%" } as React.CSSProperties}><div className="html-div x1qjc9v5 x1q0q8m5 x1qhh985 x18b5jzi x10w94by x1t7ytsu x14e42zd x13fuv20 x972fbf x1ey2m1c x9f619 x78zum5 xdt5ytf x1iyjqo2 xs83m0k xtijo5x x1o0tod x1qughib xat24cr x14z9mp x1lziwak xdj266r x2lwn1j xeuugli x18d9i69 xyri2b x1c1uobl xexx8yu x10l6tqk x13vifvy x1ja2u2z"><svg aria-hidden={true} className="x5yr21d xh8yej3" height="48" width="48"><mask id="_r_3tp_"><g fill="white"><circle cx="50%" cy="50%" r="calc(50% - 4px)"></circle></g><circle cx="50%" cy="50%" fill="transparent" r="calc(50% - 0px)" stroke="white" strokeWidth="0"></circle><g fill="black"></g></mask><g mask="url(#_r_3tp_)"><image x="4" y="4" height="100%" preserveAspectRatio="xMidYMid slice" width="100%" xlinkHref="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/795286556_4403742893207414_1099735576813545091_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gGGUPadmqhaVp_5M1to25q43yocjZJqk1Yul9yXmOQMjA&amp;oe=6ABA5B14&amp;_nc_sid=5e03e0&amp;_nc_cat=108" style={{ "height": "calc(100% - 8px)", "width": "calc(100% - 8px)" } as React.CSSProperties}></image><g fill="transparent" stroke="var(--WDS-components-outline-profile-photo)" strokeWidth="1"><circle cx="50%" cy="50%" r="calc(50% - 4px)"></circle></g><circle cx="50%" cy="50%" fill="transparent" r="calc(50% - 0px)" stroke="transparent" strokeWidth="0"></circle></g></svg></div></div><svg aria-hidden={true} height="48" className="x13vifvy x1o0tod x47corl x10l6tqk" viewBox="0 0 48 48" width="48"><g><circle cx="24" cy="24" fill="none" r="23" stroke="var(--WDS-persistent-activity-indicator)" strokeDasharray="68.25663103256524 76.25663103256524" strokeDashoffset="-38.12831551628262" strokeLinecap="round" strokeWidth="2"></circle><circle cx="24" cy="24" fill="none" r="23" stroke="var(--WDS-systems-status-seen)" strokeDasharray="68.25663103256524 76.25663103256524" strokeDashoffset="34.12831551628262" strokeLinecap="round" strokeWidth="2"></circle></g></svg></div></div></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Muhammad Fasih" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Muhammad Fasih</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>11:52 AM</span></div></div><div className="x6s0dn4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt xhslqc4" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="are bhai heart touching  lyrics" data-testid="last-msg-status"><div className="x78zum5 x1okw0bk xhslqc4 x1xp8n7a xamitd3 xl56j7k x16q7b9a"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-read</title><path fill="currentColor" d="M14.73 6.01a1 1 0 0 1 1.41-.15l.01.01a1 1 0 0 1 .15 1.41L7.6 18.01a1 1 0 0 1-.73.37h-.05c-.26 0-.52-.11-.71-.3l-4.03-4.09a.99.99 0 0 1 0-1.41.99.99 0 0 1 1.41 0l3.25 3.29 7.99-9.86Zm5.71.12a1 1 0 0 1 1.41-.15h-.01a1 1 0 0 1 .15 1.41l-8.41 10.45a1 1 0 0 1-.73.37h-.05a1 1 0 0 1-.71-.3l-1.36-1.26a.55.55 0 0 1-.02-.81l.56-.68c.21-.2.53-.21.75-.03l.71.58 7.71-9.58Z"></path></svg></span></div><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>are bhai heart touching  lyrics</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(3, "+92 308 5273095", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-3" style={{ "zIndex": "999997", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(228px)" } as React.CSSProperties} onClick={() => onSelectContact("contact_308_527")} aria-selected={activeContactId === "contact_308_527"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/676842182_1354402172763405_1690612955896666678_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gHdBvShdSiuyYoLbsNCwWxRARm2LmDTTl7UJSYV1azurQ&amp;oe=6ABA4CDD&amp;_nc_sid=5e03e0&amp;_nc_cat=104" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="+92 308 5273095" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>+92 308 5273095</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>11:48 AM</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="thk ha sir" data-testid="last-msg-status"><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>thk ha sir</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(4, "KhurshidTech Tips", true, true) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-4" style={{ "zIndex": "999996", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(304px)" } as React.CSSProperties} onClick={() => onSelectContact("khurshid_tech")} aria-selected={activeContactId === "khurshid_tech"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/534417882_1533589087924600_4064816874026574991_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gHHIO7znndknSNsQIBlHN2Mzk3BWkFID8KzboC2J00HHw&amp;oe=6ABA1166&amp;_nc_sid=5e03e0&amp;_nc_cat=105" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><span className="xzpqnlu x1hyvwdk xjm9jq1 x6ikm8r x10wlt62 x10l6tqk x1i1rx1s">1 unread message</span><span dir="auto" title="KhurshidTech Tips" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>KhurshidTech Tips</span></div><div className="x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft x1v5yvga x1s688f" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x1v5yvga x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>11:25 AM</span></div></div><div className="x6s0dn4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt xhslqc4 x1fcty0u" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Any Ebay Expert? Who us actually working on eBay." data-testid="last-msg-status"><div className="x1c4vz4f x3nfvp2 xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4"><div className="x78zum5"><span dir="auto" className="x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>~Engr. Khurshid Bilal</span></div></div><span>: </span><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Any Ebay Expert? Who us actually working on eBay.</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""><div className="x1rg5ohu xf6vk7d x1j53mea x16dsc37 xhslqc4" data-testid="mute-notifications-refreshed" aria-label="Muted chat"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-notifications-off</title><path fill="currentColor" d="M16.15 19H5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 4 18c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h1v-7a6.3 6.3 0 0 1 .85-3.15l1.5 1.5A4.2 4.2 0 0 0 8 10v7h6.2L2.1 4.9a.95.95 0 0 1-.27-.7c0-.28.09-.52.27-.7a.95.95 0 0 1 .7-.27c.28 0 .52.09.7.27l17 17a1 1 0 0 1 0 1.4.95.95 0 0 1-.7.28.95.95 0 0 1-.7-.28L16.15 19ZM13.5 4.2a5.77 5.77 0 0 1 3.25 2.11A5.86 5.86 0 0 1 18 10v2.75c0 .33-.1.58-.31.75a1.05 1.05 0 0 1-1.38-.01.98.98 0 0 1-.31-.77V10c0-1.1-.4-2.04-1.18-2.83a3.85 3.85 0 0 0-3.67-1.07c-.3.07-.57.15-.8.25-.28.12-.56.14-.84.08a1 1 0 0 1-.63-.48.96.96 0 0 1-.14-.69.72.72 0 0 1 .39-.54c.21-.11.44-.21.67-.3l.7-.22v-.7c0-.42.15-.77.44-1.06.29-.3.64-.44 1.06-.44.42 0 .77.15 1.06.44.3.29.44.64.44 1.06v.7ZM12 22c-.5 0-.95-.14-1.34-.41a1.3 1.3 0 0 1-.59-1.11c0-.14.06-.25.17-.34a.5.5 0 0 1 .36-.14h2.8c.13 0 .25.05.36.14.11.09.17.2.17.34 0 .46-.2.83-.6 1.1A2.2 2.2 0 0 1 12 22Z"></path></svg></span></div><div className="x1rg5ohu xf6vk7d x1j53mea xhslqc4 x16dsc37 xt4ypqs x2b8uid" aria-hidden={true} style={{ "transform": "scaleX(1) scaleY(1)", "opacity": "1" } as React.CSSProperties}><span data-testid="icon-unread-count" className="x1rg5ohu x1gxa6cn x1j8ymqv xa0aww2 x4tra6z x1pse0pq x16dsc37 xlup9mm x15kz4h8 x2b8uid xt8t1vi x1xc408v x129tdwq x15urzxu xyp3urf" aria-label="1 unread message"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x1vvkbs x1lliihq x1fj9vlw x1pse0pq xdnwjd9 x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>1</span></span></div></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(5, "DIGITAL EMPIRE ARMY 🌍", true, true) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-5" style={{ "zIndex": "999995", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(380px)" } as React.CSSProperties} onClick={() => onSelectContact("digital_empire")} aria-selected={activeContactId === "digital_empire"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xyri2b x18d9i69 x1c1uobl xqtp20y x1n2onr6 xh8yej3 x1jm3axb" style={{ "--x-paddingTop": "100%" } as React.CSSProperties}><div className="html-div x1qjc9v5 x1q0q8m5 x1qhh985 x18b5jzi x10w94by x1t7ytsu x14e42zd x13fuv20 x972fbf x1ey2m1c x9f619 x78zum5 xdt5ytf x1iyjqo2 xs83m0k xtijo5x x1o0tod x1qughib xat24cr x14z9mp x1lziwak xdj266r x2lwn1j xeuugli x18d9i69 xyri2b x1c1uobl xexx8yu x10l6tqk x13vifvy x1ja2u2z"><svg aria-hidden={true} className="x5yr21d xh8yej3" height="48" width="48"><mask id="_r_1e_"><g fill="white"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g><g fill="black"><circle cx="calc(85.35% + -3px)" cy="calc(85.35% + -3px)" r="12"></circle></g></mask><g mask="url(#_r_1e_)"><image x="0" y="0" height="100%" preserveAspectRatio="xMidYMid slice" width="100%" xlinkHref="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/534417256_2076976303111727_696916501743914866_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gHQDwngU3B38PqD3EYKDJBuJ6oAjmRUlxNaMVYPFtxN2Q&amp;oe=6ABA52C5&amp;_nc_sid=5e03e0&amp;_nc_cat=109" style={{ "height": "calc(100% + 0px)", "width": "calc(100% + 0px)" } as React.CSSProperties}></image><g fill="transparent" stroke="var(--WDS-components-outline-profile-photo)" strokeWidth="1"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g></g></svg></div></div><div className="x1ey2m1c xtijo5x x10l6tqk x6s0dn4 x78zum5 xl56j7k x14ju556 x16ye13r x5lhr3w x14rh7hd" style={{ "--x-height": "20px", "--x-width": "20px", "--x-color": "var(--WDS-content-deemphasized)" } as React.CSSProperties}><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-disappearing-messages</title><path fill="currentColor" d="M12 2a10 10 0 1 0 .16 20 1.11 1.11 0 1 0-.03-2.22A7.8 7.8 0 0 1 4.23 12a7.78 7.78 0 0 1 7.9-7.78A1.11 1.11 0 1 0 12.16 2H12Zm4.86 1.26a1.11 1.11 0 1 0-1.08 1.94l.22.13a1.11 1.11 0 1 0 1.14-1.9l-.28-.17Zm2.19 3.22a1.11 1.11 0 0 1 1.53.38l.16.28a1.11 1.11 0 0 1-1.94 1.08 7.86 7.86 0 0 0-.13-.22c-.31-.52-.14-1.2.38-1.52ZM22 11.84a1.11 1.11 0 1 0-2.22.03 7.8 7.8 0 0 1 0 .26 1.11 1.11 0 0 0 2.22.03 9.93 9.93 0 0 0 0-.32Zm-1.69 3.51c.54.3.73.97.43 1.5l-.16.3a1.11 1.11 0 1 1-1.9-1.15l.12-.22c.3-.54.98-.73 1.51-.43Zm-3.17 5.23a1.11 1.11 0 1 0-1.14-1.9l-.22.12a1.11 1.11 0 0 0 1.08 1.94l.28-.16Z"></path><path fill="currentColor" d="M16.78 7.62a.64.64 0 0 0-.84-.06l-4.6 3.46a1.33 1.33 0 0 0-.15 2.01l.18.18c.58.58 1.53.51 2.01-.14l3.46-4.61a.64.64 0 0 0-.06-.84Z"></path></svg></span></div></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><span className="xzpqnlu x1hyvwdk xjm9jq1 x6ikm8r x10wlt62 x10l6tqk x1i1rx1s">2 unread messages</span><span dir="auto" title="DIGITAL EMPIRE ARMY 🌍" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>DIGITAL EMPIRE ARMY <img crossOrigin="anonymous" alt="🌍" draggable={false} className="b20 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} /></span></div><div className="x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft x1v5yvga x1s688f" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x1v5yvga x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>11:33 AM</span></div></div><div className="x6s0dn4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt xhslqc4 x1fcty0u" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="+92 333 1514106 changed this group's settings to allow only admins to send messages to this group" data-testid="last-msg-status"><div className="x6ikm8r x10wlt62 xlyipyv" data-testid="subtype-announce"><div className="x1rg5ohu xhslqc4 x7g7pl8 xg49k01"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="16" width="16" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-campaign-megaphone</title><path fill="currentColor" d="M21 13h-2a.97.97 0 0 1-.71-.29A.97.97 0 0 1 18 12c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h2c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 21 13Zm-4.4 3.8a.91.91 0 0 1 .65-.4c.27-.03.52.03.75.2l1.6 1.2c.23.17.37.38.4.65.03.27-.03.52-.2.75a.91.91 0 0 1-.65.4c-.27.03-.52-.03-.75-.2l-1.6-1.2a.91.91 0 0 1-.4-.65c-.03-.27.03-.52.2-.75Zm3-10.6L18 7.4c-.23.17-.48.23-.75.2a.91.91 0 0 1-.65-.4 1.03 1.03 0 0 1-.2-.75.91.91 0 0 1 .4-.65l1.6-1.2c.23-.17.48-.23.75-.2s.48.17.65.4c.17.23.23.48.2.75a.91.91 0 0 1-.4.65ZM5 15H4c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41v-2c0-.55.2-1.02.59-1.41C2.98 9.19 3.45 9 4 9h4l3.47-2.1c.34-.2.68-.2 1.02 0 .34.2.51.5.51.87v8.45c0 .39-.17.68-.51.88-.34.2-.68.2-1.02 0L8 15H7v3c0 .28-.1.52-.29.71A.94.94 0 0 1 6 19a.97.97 0 0 1-.71-.29A.97.97 0 0 1 5 18v-3Zm6-.55v-4.9L8.55 11H4v2h4.55L11 14.45Zm3 .9v-6.7A4.57 4.57 0 0 1 15.5 12a4.57 4.57 0 0 1-1.5 3.35Z"></path></svg></span></div><div className="x1c4vz4f x3nfvp2 xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4"><div className="x78zum5"><span dir="auto" tabIndex={0} className="x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>~hashim</span></div></div> changed this group's settings to allow only admins to send messages to this group</div></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""><div className="x1rg5ohu xf6vk7d x1j53mea x16dsc37 xhslqc4" data-testid="mute-notifications-refreshed" aria-label="Muted chat"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-notifications-off</title><path fill="currentColor" d="M16.15 19H5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 4 18c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h1v-7a6.3 6.3 0 0 1 .85-3.15l1.5 1.5A4.2 4.2 0 0 0 8 10v7h6.2L2.1 4.9a.95.95 0 0 1-.27-.7c0-.28.09-.52.27-.7a.95.95 0 0 1 .7-.27c.28 0 .52.09.7.27l17 17a1 1 0 0 1 0 1.4.95.95 0 0 1-.7.28.95.95 0 0 1-.7-.28L16.15 19ZM13.5 4.2a5.77 5.77 0 0 1 3.25 2.11A5.86 5.86 0 0 1 18 10v2.75c0 .33-.1.58-.31.75a1.05 1.05 0 0 1-1.38-.01.98.98 0 0 1-.31-.77V10c0-1.1-.4-2.04-1.18-2.83a3.85 3.85 0 0 0-3.67-1.07c-.3.07-.57.15-.8.25-.28.12-.56.14-.84.08a1 1 0 0 1-.63-.48.96.96 0 0 1-.14-.69.72.72 0 0 1 .39-.54c.21-.11.44-.21.67-.3l.7-.22v-.7c0-.42.15-.77.44-1.06.29-.3.64-.44 1.06-.44.42 0 .77.15 1.06.44.3.29.44.64.44 1.06v.7ZM12 22c-.5 0-.95-.14-1.34-.41a1.3 1.3 0 0 1-.59-1.11c0-.14.06-.25.17-.34a.5.5 0 0 1 .36-.14h2.8c.13 0 .25.05.36.14.11.09.17.2.17.34 0 .46-.2.83-.6 1.1A2.2 2.2 0 0 1 12 22Z"></path></svg></span></div><div className="x1rg5ohu xf6vk7d x1j53mea xhslqc4 x16dsc37 xt4ypqs x2b8uid" aria-hidden={true} style={{ "transform": "scaleX(1) scaleY(1)", "opacity": "1" } as React.CSSProperties}><span data-testid="icon-unread-count" className="x1rg5ohu x1gxa6cn x1j8ymqv xa0aww2 x4tra6z x1pse0pq x16dsc37 xlup9mm x15kz4h8 x2b8uid xt8t1vi x1xc408v x129tdwq x15urzxu xyp3urf" aria-label="2 unread messages"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x1vvkbs x1lliihq x1fj9vlw x1pse0pq xdnwjd9 x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>2</span></span></div></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div><span aria-label="New messages will disappear from this chat 24 hours after they're sent, except when kept."></span></div></div></div>
          )}

          {isRowVisible(6, "Yasir Jameel", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-6" style={{ "zIndex": "999994", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(456px)" } as React.CSSProperties} onClick={() => onSelectContact("yasir_jameel")} aria-selected={activeContactId === "yasir_jameel"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/719098499_1018426170958751_1344334674227811315_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gEvgEUN2bbjYOfUWn3PR06TVGcH5xl0izmCE_7RQjAJOA&amp;oe=6ABA4067&amp;_nc_sid=5e03e0&amp;_nc_cat=108" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Yasir Jameel" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Yasir Jameel</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>10:59 AM</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title=".." data-testid="last-msg-status"><span dir="auto" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>..</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(7, "Meta Business Agent", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-7" style={{ "zIndex": "999993", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(532px)" } as React.CSSProperties} onClick={() => onSelectContact("meta_business")} aria-selected={activeContactId === "meta_business"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://static.whatsapp.net/rsrc.php/yO/r/XCAvR7ob-ge.webp" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Meta Business Agent" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Meta Business Agent</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>8:54 AM</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title={"Aapne pehle bataya tha ke aap developer hain aur software solutions dete hain, to maine UC waale products hata diye thay. Lekin mere paas ek aur sawal hai taake main customers ko sahi maloomat de sakoon.\n\nKya aap apne business account numbers aur unke access rules ke baare mein bata sakte hain? Is se mujhe aapke account management aur security ko behtar samajhne mein madad milegi."} data-testid="last-msg-status"><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Aapne pehle bataya tha ke aap developer hain aur software solutions dete hain, to maine UC waale products hata diye thay. Lekin mere paas ek aur sawal hai taake main customers ko sahi maloomat de sakoon.

              Kya aap apne business account numbers aur unke access rules ke baare mein bata sakte hain? Is se mujhe aapke account management aur security ko behtar samajhne mein madad milegi.</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(8, "@wazemtech", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-8" style={{ "zIndex": "999992", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(608px)" } as React.CSSProperties} onClick={() => onSelectContact("wazemtech_self")} aria-selected={activeContactId === "wazemtech_self"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="message-yourself-row" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/808644565_1640686887428166_8087809777940017249_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gFO-DfHl-zratSLSvjSrVrpqDw6TdqwOT22MhZznGP5cA&amp;oe=6ABAFE1F&amp;_nc_sid=5e03e0&amp;_nc_cat=100" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="@wazemtech" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>@wazemtech</span><span data-testid="you-label" dir="auto" className="xjuopq5 xulcptl xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>(You)</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Ghi" data-testid="last-msg-status"><div className="x78zum5 x1okw0bk x1xp8n7a xamitd3 xl56j7k x1rv0e52 x16q7b9a"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-read</title><path fill="currentColor" d="M14.73 6.01a1 1 0 0 1 1.41-.15l.01.01a1 1 0 0 1 .15 1.41L7.6 18.01a1 1 0 0 1-.73.37h-.05c-.26 0-.52-.11-.71-.3l-4.03-4.09a.99.99 0 0 1 0-1.41.99.99 0 0 1 1.41 0l3.25 3.29 7.99-9.86Zm5.71.12a1 1 0 0 1 1.41-.15h-.01a1 1 0 0 1 .15 1.41l-8.41 10.45a1 1 0 0 1-.73.37h-.05a1 1 0 0 1-.71-.3l-1.36-1.26a.55.55 0 0 1-.02-.81l.56-.68c.21-.2.53-.21.75-.03l.71.58 7.71-9.58Z"></path></svg></span></div><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Ghi</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(9, "Graphic Designer", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-9" style={{ "zIndex": "999991", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(684px)" } as React.CSSProperties} onClick={() => onSelectContact("graphic_designer")} aria-selected={activeContactId === "graphic_designer"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/748385055_4532409590307712_7899503446295261834_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gH7kZWlAPdQ13XKjW_ERMT-nGo0bXPaw5BpUZIPAkNbVQ&amp;oe=6ABA337C&amp;_nc_sid=5e03e0&amp;_nc_cat=102" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Graphic Designer" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Graphic Designer</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Khuda Hafiz" data-testid="last-msg-status"><span>Reacted <img crossOrigin="anonymous" alt="❤️" draggable={false} className="x1k0y4fr b7 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} /> to:</span><span> </span>&quot;<span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Khuda Hafiz&quot;</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(10, "MEHMOOD AKHTER", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-10" style={{ "zIndex": "999990", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(760px)" } as React.CSSProperties} onClick={() => onSelectContact("mehmood_akhter")} aria-selected={activeContactId === "mehmood_akhter"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis x1yjtglu xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/636874106_2153368782730017_2801267444650030175_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gGOfLgTGxgnZfbAUgvZ-qvqnavm26GhW8GZyr5K24NeLQ&amp;oe=6ABA3290&amp;_nc_sid=5e03e0&amp;_nc_cat=111" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="MEHMOOD AKHTER" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>MEHMOOD AKHTER</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Mubarak hoo" data-testid="last-msg-status"><span>You reacted <img crossOrigin="anonymous" alt="🙂" draggable={false} className="x1k0y4fr b85 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -20px" } as React.CSSProperties} /> to:</span><span> </span>&quot;<span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Mubarak hoo&quot;</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(11, "Addiztech", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-11" style={{ "zIndex": "999989", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(836px)" } as React.CSSProperties} onClick={() => onSelectContact("addiztech")} aria-selected={activeContactId === "addiztech"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/789827520_1699452944688464_1297561949419762317_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gFnX8UEkLKJzQhLpXuuq2zhC1Q-DGqBHNKCrZg7D2IWCw&amp;oe=6ABA3FFC&amp;_nc_sid=5e03e0&amp;_nc_cat=110" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Addiztech" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Addiztech</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="W.salam sir pata kia tha lekin nhi howe Khair ke mei her soorat mei karwa do ga" data-testid="last-msg-status"><span>Reacted <img crossOrigin="anonymous" alt="👍" draggable={false} className="x1k0y4fr b38 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "0px -40px" } as React.CSSProperties} /> to:</span><span> </span>&quot;<span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>W.salam sir pata kia tha lekin nhi howe Khair ke mei her soorat mei karwa do ga&quot;</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(12, "Ali Hasnain", false, true) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-12" style={{ "zIndex": "999988", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(912px)" } as React.CSSProperties} onClick={() => onSelectContact("ali_hasnain")} aria-selected={activeContactId === "ali_hasnain"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/684150036_1923230375318089_1261063179302382528_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gEveuYl-YKpelpdffAbsJibWwc6LX9elInykB4Nc0Y7tQ&amp;oe=6ABA42B0&amp;_nc_sid=5e03e0&amp;_nc_cat=110" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><span className="xzpqnlu x1hyvwdk xjm9jq1 x6ikm8r x10wlt62 x10l6tqk x1i1rx1s">1 unread message</span><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Ali Hasnain" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Ali Hasnain</span></div></div></div><div className="x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft x1v5yvga x1s688f" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x1v5yvga x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt xhslqc4 x1fcty0u" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Ohh soch joni ke tara" data-testid="last-msg-status"><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Ohh soch joni ke tara</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""><div className="x1rg5ohu xf6vk7d x1j53mea xhslqc4 x16dsc37 xt4ypqs x2b8uid" aria-hidden={true}><span data-testid="icon-unread-count" className="x1rg5ohu x1gxa6cn x1j8ymqv xa0aww2 x4tra6z x1pse0pq x16dsc37 xlup9mm x15kz4h8 x2b8uid xt8t1vi x1xc408v x129tdwq x15urzxu xyp3urf" aria-label="1 unread message"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x1vvkbs x1lliihq x1fj9vlw x1pse0pq xdnwjd9 x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>1</span></span></div></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(13, "Ch Asim Q", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-13" style={{ "zIndex": "999987", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(988px)" } as React.CSSProperties} onClick={() => onSelectContact("ch_asim_q")} aria-selected={activeContactId === "ch_asim_q"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/761179313_2213317892842199_7672564571502571084_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gGmo0AjhZzRCjL80X5gxEVPBCdTH8jfoGVFdE42AqEb9w&amp;oe=6AB9F149&amp;_nc_sid=5e03e0&amp;_nc_cat=111" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Ch Asim Q" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Ch Asim Q</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="وفاقی حکومت کا پٹرول کی قیمت میں 1 روپے 65 پیسے فی لیٹر اور ڈیزل کی قیمت میں 88 پیسے فی لیٹر کمی کا فیصلہ، نوٹیفیکیشن" data-testid="last-msg-status"><div className="x78zum5 x1okw0bk xhslqc4 x1xp8n7a xamitd3 xl56j7k x16q7b9a"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-delivered</title><path fill="currentColor" d="M16.14 5.86a1 1 0 0 0-1.41.15l-7.99 9.86-3.25-3.29a.99.99 0 0 0-1.41 0 .99.99 0 0 0 0 1.41l4.03 4.09c.19.19.45.3.71.3h.05a1 1 0 0 0 .73-.37l8.7-10.73a1 1 0 0 0-.15-1.41l-.01-.01Z"></path></svg></span></div><span dir="rtl" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1lliihq xh8yej3 xp4054r xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>وفاقی حکومت کا پٹرول کی قیمت میں 1 روپے 65 پیسے فی لیٹر اور ڈیزل کی قیمت میں 88 پیسے فی لیٹر کمی کا فیصلہ، نوٹیفیکیشن</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(14, "Rouf Bhai", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-14" style={{ "zIndex": "999986", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(1064px)" } as React.CSSProperties} onClick={() => onSelectContact("rouf_bhai")} aria-selected={activeContactId === "rouf_bhai"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/814734984_1510892814180718_4543784605844038270_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gHIxraYbmvTN-AMnJwOwSWOvzLL2o8rXvd8T7scqLyNfA&amp;oe=6ABB3DC7&amp;_nc_sid=5e03e0&amp;_nc_cat=103" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Rouf Bhai" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Rouf Bhai</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="وفاقی حکومت کا پٹرول کی قیمت میں 1 روپے 65 پیسے فی لیٹر اور ڈیزل کی قیمت میں 88 پیسے فی لیٹر کمی کا فیصلہ، نوٹیفیکیشن" data-testid="last-msg-status"><span>Reacted <img crossOrigin="anonymous" alt="👍" draggable={false} className="x1k0y4fr b38 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "0px -40px" } as React.CSSProperties} /> to:</span><span> </span>&quot;<span dir="rtl" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1lliihq xh8yej3 xp4054r xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>&quot;وفاقی حکومت کا پٹرول کی قیمت میں 1 روپے 65 پیسے فی لیٹر اور ڈیزل کی قیمت میں 88 پیسے فی لیٹر کمی کا فیصلہ، نوٹیفیکیشن</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(15, "Hamza Faiz", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-15" style={{ "zIndex": "999985", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(1140px)" } as React.CSSProperties} onClick={() => onSelectContact("hamza_faiz")} aria-selected={activeContactId === "hamza_faiz"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/656656023_1097026316225010_4753959699962413191_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gFZg2TgTGuo3-loCCe-aKM_S93dd015_W9UoM08NcvT5g&amp;oe=6ABA5CF2&amp;_nc_sid=5e03e0&amp;_nc_cat=111" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Hamza Faiz" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Hamza Faiz</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="وفاقی حکومت کا پٹرول کی قیمت میں 1 روپے 65 پیسے فی لیٹر اور ڈیزل کی قیمت میں 88 پیسے فی لیٹر کمی کا فیصلہ، نوٹیفیکیشن" data-testid="last-msg-status"><div className="x78zum5 x1okw0bk x1xp8n7a xamitd3 xl56j7k x1rv0e52 x16q7b9a"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-read</title><path fill="currentColor" d="M14.73 6.01a1 1 0 0 1 1.41-.15l.01.01a1 1 0 0 1 .15 1.41L7.6 18.01a1 1 0 0 1-.73.37h-.05c-.26 0-.52-.11-.71-.3l-4.03-4.09a.99.99 0 0 1 0-1.41.99.99 0 0 1 1.41 0l3.25 3.29 7.99-9.86Zm5.71.12a1 1 0 0 1 1.41-.15h-.01a1 1 0 0 1 .15 1.41l-8.41 10.45a1 1 0 0 1-.73.37h-.05a1 1 0 0 1-.71-.3l-1.36-1.26a.55.55 0 0 1-.02-.81l.56-.68c.21-.2.53-.21.75-.03l.71.58 7.71-9.58Z"></path></svg></span></div><span dir="rtl" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1lliihq xh8yej3 xp4054r xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>وفاقی حکومت کا پٹرول کی قیمت میں 1 روپے 65 پیسے فی لیٹر اور ڈیزل کی قیمت میں 88 پیسے فی لیٹر کمی کا فیصلہ، نوٹیفیکیشن</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(16, "Arfat Bhai", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-16" style={{ "zIndex": "999984", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(1216px)" } as React.CSSProperties} onClick={() => onSelectContact("arfat_bhai")} aria-selected={activeContactId === "arfat_bhai"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xyri2b x18d9i69 x1c1uobl xqtp20y x1n2onr6 xh8yej3 x1jm3axb" style={{ "--x-paddingTop": "100%" } as React.CSSProperties}><div className="html-div x1qjc9v5 x1q0q8m5 x1qhh985 x18b5jzi x10w94by x1t7ytsu x14e42zd x13fuv20 x972fbf x1ey2m1c x9f619 x78zum5 xdt5ytf x1iyjqo2 xs83m0k xtijo5x x1o0tod x1qughib xat24cr x14z9mp x1lziwak xdj266r x2lwn1j xeuugli x18d9i69 xyri2b x1c1uobl xexx8yu x10l6tqk x13vifvy x1ja2u2z"><svg aria-hidden={true} className="x5yr21d xh8yej3" height="48" width="48"><mask id="_r_2b_"><g fill="white"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g><g fill="black"></g></mask><g mask="url(#_r_2b_)"><rect fill="var(--WDS-components-profile-photo-surface-brown)" height="calc(100% - 0px)" width="calc(100% - 0px)" x="0" y="0"></rect><g fill="transparent" stroke="var(--WDS-components-outline-profile-photo)" strokeWidth="1"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g><foreignObject x="0" y="0" width="48" height="48"><div className="x6s0dn4 x78zum5 x5yr21d xl56j7k xh8yej3 xfjzk2p xo5v014 xtvhhri x87ps6o x14rh7hd xdmh292" style={{ "--x-color": "var(--WDS-components-profile-photo-content-brown)", "--x-fontSize": "20px" } as React.CSSProperties}>A</div></foreignObject></g></svg></div></div></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="Arfat Bhai" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Arfat Bhai</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="jab unko pata cahlega uka to kata gaya  tab maja ayega" data-testid="last-msg-status"><span>You reacted <img crossOrigin="anonymous" alt="😂" draggable={false} className="x1k0y4fr b82 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-40px -60px" } as React.CSSProperties} /> to:</span><span> </span>&quot;<span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>jab unko pata cahlega uka to kata gaya  tab maja ayega&quot;</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(17, "+92 326 0735090", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-17" style={{ "zIndex": "999983", "transition": "transform 200ms ease-in-out", "height": "76px", "transform": "translateY(1292px)" } as React.CSSProperties} onClick={() => onSelectContact("contact_326_073")} aria-selected={activeContactId === "contact_326_073"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/535923868_24613438714959731_6927605258037013802_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gE2m8qHP4GXzKGAbbcc25uteA3IrGhAoKqGhxWRsRDWug&amp;oe=6ABA22AA&amp;_nc_sid=5e03e0&amp;_nc_cat=110" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="+92 326 0735090" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>+92 326 0735090</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Sehi punch maara hai" data-testid="last-msg-status"><span>Reacted <img crossOrigin="anonymous" alt="😂" draggable={false} className="x1k0y4fr b82 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-40px -60px" } as React.CSSProperties} /> to:</span><span> </span>&quot;<span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Sehi punch maara hai&quot;</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(18, "+923003970660 DITTA", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-18" style={{ "zIndex": "999982", "transition": "none", "height": "76px", "transform": "translateY(1368px)" } as React.CSSProperties} onClick={() => onSelectContact("ditta_300")} aria-selected={activeContactId === "ditta_300"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/574252620_796204956509300_4182945727068198821_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gHCIUuhl1fIPG6Pn2IYZIiUOC3xjPf690RH105bxiX3WA&amp;oe=6AB750BE&amp;_nc_sid=5e03e0&amp;_nc_cat=111" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="+923003970660 DITTA" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>+923003970660 DITTA</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Voice call" data-testid="last-msg-status"><div className="x1rg5ohu x1c4vz4f x2lah0s xdl72j9 xhslqc4 x16dsc37 x1qx5ct2 x1p8j9ns" data-testid="chat-msg-symbol"><div className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 x78zum5 xozqiw3 x1oa3qoh x12fk4p8 xeuugli x2lwn1j xl56j7k xdt5ytf x6s0dn4 x5yr21d x1j8ymqv"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="16" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-phone-call-made-filled</title><path fill="currentColor" d="M17.57 5.03h-1.6a.97.97 0 0 1-.7-.3.97.97 0 0 1-.3-.7c0-.29.1-.53.3-.72a.93.93 0 0 1 .7-.29h4c.29 0 .53.1.72.3.19.18.29.42.29.7v4c0 .29-.1.53-.3.72a.93.93 0 0 1-.7.29.97.97 0 0 1-.72-.3.97.97 0 0 1-.29-.7v-1.6l-4.3 4.3a.95.95 0 0 1-.7.27.95.95 0 0 1-.7-.28.95.95 0 0 1-.27-.7c0-.28.1-.51.28-.7l4.3-4.3ZM19.95 21c-2.08 0-4.14-.45-6.17-1.36a18.3 18.3 0 0 1-5.55-3.87 18.47 18.47 0 0 1-3.87-5.54C3.46 8.18 3 6.13 3 4.04A1.02 1.02 0 0 1 4.05 3H8.1c.23 0 .44.08.63.24a.9.9 0 0 1 .32.56l.65 3.5c.03.27.03.5-.02.67-.05.19-.15.35-.28.48L6.97 10.9c.34.62.73 1.21 1.2 1.79.45.57.96 1.13 1.5 1.66A17.59 17.59 0 0 0 13.1 17l2.35-2.35a1.61 1.61 0 0 1 1.3-.4l3.45.7c.23.07.43.19.57.36.16.18.23.37.23.59v4.05A1.02 1.02 0 0 1 19.95 21Z"></path></svg></span></div></div><span dir="auto" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Voice call</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(19, "+92 316 8759727", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-19" style={{ "zIndex": "999981", "transition": "none", "height": "76px", "transform": "translateY(1444px)" } as React.CSSProperties} onClick={() => onSelectContact("contact_316_875")} aria-selected={activeContactId === "contact_316_875"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/540742707_24446594181645970_3471437697655127766_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gGG77K9LjIccHoYQDc1qdx3ZKB4sXw1gWzO_v_0hthDfA&amp;oe=6ABA564B&amp;_nc_sid=5e03e0&amp;_nc_cat=109" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="+92 316 8759727" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>+92 316 8759727</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title={"Starter 2800\nBasic 4200"} data-testid="last-msg-status"><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Starter 2800
              Basic 4200</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(20, "Star Digital Computer ( GROUP 1 )", true, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-20" style={{ "zIndex": "999980", "transition": "none", "height": "76px", "transform": "translateY(1520px)" } as React.CSSProperties} onClick={() => onSelectContact("star_digital_group")} aria-selected={activeContactId === "star_digital_group"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xyri2b x18d9i69 x1c1uobl xqtp20y x1n2onr6 xh8yej3 x1jm3axb" style={{ "--x-paddingTop": "100%" } as React.CSSProperties}><div className="html-div x1qjc9v5 x1q0q8m5 x1qhh985 x18b5jzi x10w94by x1t7ytsu x14e42zd x13fuv20 x972fbf x1ey2m1c x9f619 x78zum5 xdt5ytf x1iyjqo2 xs83m0k xtijo5x x1o0tod x1qughib xat24cr x14z9mp x1lziwak xdj266r x2lwn1j xeuugli x18d9i69 xyri2b x1c1uobl xexx8yu x10l6tqk x13vifvy x1ja2u2z"><svg aria-hidden={true} className="x5yr21d xh8yej3" height="48" width="48"><mask id="_r_2s_"><g fill="white"><svg aria-hidden={true} height="100%" viewBox="0 0 200 200" width="100%"><path d="M 0, 100 C 0, 20 20, 0 100, 0 S 200, 20 200, 100 180, 200 100, 200 0, 180 0, 100"></path></svg></g><g fill="black"></g></mask><g mask="url(#_r_2s_)"><image x="0" y="0" height="100%" preserveAspectRatio="xMidYMid slice" width="100%" xlinkHref="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/639003182_1029380956169487_3722451339213199475_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gEPIoSi9bn56KV2Co919QET78cfW3xwX0sZshx-rSaPkA&amp;oe=6ABA50BB&amp;_nc_sid=5e03e0&amp;_nc_cat=100" style={{ "height": "calc(100% + 0px)", "width": "calc(100% + 0px)" } as React.CSSProperties}></image><g fill="transparent" stroke="var(--WDS-components-outline-profile-photo)" strokeWidth="1"><svg aria-hidden={true} height="100%" viewBox="0 0 200 200" width="100%"><path d="M 0, 100 C 0, 20 20, 0 100, 0 S 200, 20 200, 100 180, 200 100, 200 0, 180 0, 100"></path></svg></g></g></svg></div></div><svg aria-hidden={true} height="48" className="x13vifvy x1o0tod x47corl x10l6tqk" viewBox="0 0 200 200" width="48"><path d="M 0, 100 C 0, 20 20, 0 100, 0 S 200, 20 200, 100 180, 200 100, 200 0, 180 0, 100" fill="none" stroke="var(--WDS-components-outline-profile-photo)" strokeWidth="0.5" vectorEffect="non-scaling-stroke"></path></svg></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><span dir="auto" title="Star Digital Computer ( GROUP 1 )" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Star Digital Computer ( GROUP 1 )</span></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title={"♦️ 10th Gen Combo PKG in Best Price\n♦️ 15 Days CashBack Warranty \n♦️ Unbeatable Best Price As Usual \n\n🔰 MSi H510M-PRO Mobo\n🔰 intel Core i5-10400F Processor ( 10th Gen ) \n🔰 16GB Ram DDR4 2666Mhz \n🔰 XPG 256GB NVMe Gen 3 \n\n⭕ Rs: 60,000 Only  🔥 ( For Complete PKG )\n\n🔸 DDR4 Support\n🔸️ With i/0 Sheild\n🔸 With Stock Cooler\n🔸 1x M.2 NVMe Slot\n🔸️ 2 Ram Slots Mobo \n🔸️ Condition Fresh System Pulled\n🔸️ Only 1x Unit in Stock \n\n\" IF You Want Complete PC Build With This Combo We Will Do it For You Aswell \"\n\n🔎 Delivery Damage Responsibility is Mine Dont Worry Just Buy And Chill But ( Make Sure Make UnBoxing Video Otherwise We Cant Do Anything )\n\n📞 0315-2449692"} data-testid="last-msg-status"><div className="x1c4vz4f x3nfvp2 xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4"><div className="x78zum5"><span dir="auto" className="x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>~sdc</span></div></div><span>: </span><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}><img crossOrigin="anonymous" alt="♦️" draggable={false} className="b3 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-40px -80px" } as React.CSSProperties} /> 10th Gen Combo PKG in Best Price
              <img crossOrigin="anonymous" alt="♦️" draggable={false} className="b3 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-40px -80px" } as React.CSSProperties} /> 15 Days CashBack Warranty
              <img crossOrigin="anonymous" alt="♦️" draggable={false} className="b3 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-40px -80px" } as React.CSSProperties} /> Unbeatable Best Price As Usual

              <img crossOrigin="anonymous" alt="🔰" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-20px -60px" } as React.CSSProperties} /> MSi H510M-PRO Mobo
              <img crossOrigin="anonymous" alt="🔰" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-20px -60px" } as React.CSSProperties} /> intel Core i5-10400F Processor ( 10th Gen )
              <img crossOrigin="anonymous" alt="🔰" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-20px -60px" } as React.CSSProperties} /> 16GB Ram DDR4 2666Mhz
              <img crossOrigin="anonymous" alt="🔰" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-20px -60px" } as React.CSSProperties} /> XPG 256GB NVMe Gen 3

              <img crossOrigin="anonymous" alt="⭕" draggable={false} className="b8 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-20px -60px" } as React.CSSProperties} /> Rs: 60,000 Only  <img crossOrigin="anonymous" alt="🔥" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "0px -20px" } as React.CSSProperties} /> ( For Complete PKG )

              <img crossOrigin="anonymous" alt="🔸" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} /> DDR4 Support
              <img crossOrigin="anonymous" alt="🔸" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} />️ With i/0 Sheild
              <img crossOrigin="anonymous" alt="🔸" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} /> With Stock Cooler
              <img crossOrigin="anonymous" alt="🔸" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} /> 1x M.2 NVMe Slot
              <img crossOrigin="anonymous" alt="🔸" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} />️ 2 Ram Slots Mobo
              <img crossOrigin="anonymous" alt="🔸" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} />️ Condition Fresh System Pulled
              <img crossOrigin="anonymous" alt="🔸" draggable={false} className="b77 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-80px -80px" } as React.CSSProperties} />️ Only 1x Unit in Stock

              " IF You Want Complete PC Build With This Combo We Will Do it For You Aswell "

              <img crossOrigin="anonymous" alt="🔎" draggable={false} className="b76 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "-40px -20px" } as React.CSSProperties} /> Delivery Damage Responsibility is Mine Dont Worry Just Buy And Chill But ( Make Sure Make UnBoxing Video Otherwise We Cant Do Anything )

              <img crossOrigin="anonymous" alt="📞" draggable={false} className="b74 emoji wa  xnpuxes" tabIndex={-1} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style={{ "backgroundPosition": "0px -40px" } as React.CSSProperties} /> 0315-2449692</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""><div className="x1rg5ohu xf6vk7d x1j53mea x16dsc37 xhslqc4" data-testid="mute-notifications-refreshed" aria-label="Muted chat"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-notifications-off</title><path fill="currentColor" d="M16.15 19H5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 4 18c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h1v-7a6.3 6.3 0 0 1 .85-3.15l1.5 1.5A4.2 4.2 0 0 0 8 10v7h6.2L2.1 4.9a.95.95 0 0 1-.27-.7c0-.28.09-.52.27-.7a.95.95 0 0 1 .7-.27c.28 0 .52.09.7.27l17 17a1 1 0 0 1 0 1.4.95.95 0 0 1-.7.28.95.95 0 0 1-.7-.28L16.15 19ZM13.5 4.2a5.77 5.77 0 0 1 3.25 2.11A5.86 5.86 0 0 1 18 10v2.75c0 .33-.1.58-.31.75a1.05 1.05 0 0 1-1.38-.01.98.98 0 0 1-.31-.77V10c0-1.1-.4-2.04-1.18-2.83a3.85 3.85 0 0 0-3.67-1.07c-.3.07-.57.15-.8.25-.28.12-.56.14-.84.08a1 1 0 0 1-.63-.48.96.96 0 0 1-.14-.69.72.72 0 0 1 .39-.54c.21-.11.44-.21.67-.3l.7-.22v-.7c0-.42.15-.77.44-1.06.29-.3.64-.44 1.06-.44.42 0 .77.15 1.06.44.3.29.44.64.44 1.06v.7ZM12 22c-.5 0-.95-.14-1.34-.41a1.3 1.3 0 0 1-.59-1.11c0-.14.06-.25.17-.34a.5.5 0 0 1 .36-.14h2.8c.13 0 .25.05.36.14.11.09.17.2.17.34 0 .46-.2.83-.6 1.1A2.2 2.2 0 0 1 12 22Z"></path></svg></span></div></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(21, "+92 300 3548335", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-21" style={{ "zIndex": "999979", "transition": "none", "height": "76px", "transform": "translateY(1596px)" } as React.CSSProperties} onClick={() => onSelectContact("contact_300_354")} aria-selected={activeContactId === "contact_300_354"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><div className="html-div xdj266r x14z9mp xat24cr x1lziwak xyri2b x18d9i69 x1c1uobl xqtp20y x1n2onr6 xh8yej3 x1jm3axb" style={{ "--x-paddingTop": "100%" } as React.CSSProperties}><div className="html-div x1qjc9v5 x1q0q8m5 x1qhh985 x18b5jzi x10w94by x1t7ytsu x14e42zd x13fuv20 x972fbf x1ey2m1c x9f619 x78zum5 xdt5ytf x1iyjqo2 xs83m0k xtijo5x x1o0tod x1qughib xat24cr x14z9mp x1lziwak xdj266r x2lwn1j xeuugli x18d9i69 xyri2b x1c1uobl xexx8yu x10l6tqk x13vifvy x1ja2u2z"><svg aria-hidden={true} className="x5yr21d xh8yej3" height="48" width="48"><mask id="_r_31_"><g fill="white"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g><g fill="black"></g></mask><g mask="url(#_r_31_)"><rect fill="var(--WDS-components-profile-photo-surface-purple)" height="calc(100% - 0px)" width="calc(100% - 0px)" x="0" y="0"></rect><g fill="transparent" stroke="var(--WDS-components-outline-profile-photo)" strokeWidth="1"><circle cx="50%" cy="50%" r="calc(50% - 0px)"></circle></g><foreignObject x="0" y="0" width="48" height="48"><div className="x6s0dn4 x78zum5 x5yr21d xl56j7k xh8yej3 xfjzk2p xo5v014 xtvhhri x87ps6o x14rh7hd xdmh292" style={{ "--x-color": "var(--WDS-components-profile-photo-content-purple)", "--x-fontSize": "20px" } as React.CSSProperties}>A</div></foreignObject></g></svg></div></div></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="+92 300 3548335" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>+92 300 3548335</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="Voice call" data-testid="last-msg-status"><div className="x1rg5ohu x1c4vz4f x2lah0s xdl72j9 xhslqc4 x16dsc37 x1qx5ct2 x1p8j9ns" data-testid="chat-msg-symbol"><div className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 x78zum5 xozqiw3 x1oa3qoh x12fk4p8 xeuugli x2lwn1j xl56j7k xdt5ytf x6s0dn4 x5yr21d x1j8ymqv"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="16" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>wds-ic-phone-call-made-filled</title><path fill="currentColor" d="M17.57 5.03h-1.6a.97.97 0 0 1-.7-.3.97.97 0 0 1-.3-.7c0-.29.1-.53.3-.72a.93.93 0 0 1 .7-.29h4c.29 0 .53.1.72.3.19.18.29.42.29.7v4c0 .29-.1.53-.3.72a.93.93 0 0 1-.7.29.97.97 0 0 1-.72-.3.97.97 0 0 1-.29-.7v-1.6l-4.3 4.3a.95.95 0 0 1-.7.27.95.95 0 0 1-.7-.28.95.95 0 0 1-.27-.7c0-.28.1-.51.28-.7l4.3-4.3ZM19.95 21c-2.08 0-4.14-.45-6.17-1.36a18.3 18.3 0 0 1-5.55-3.87 18.47 18.47 0 0 1-3.87-5.54C3.46 8.18 3 6.13 3 4.04A1.02 1.02 0 0 1 4.05 3H8.1c.23 0 .44.08.63.24a.9.9 0 0 1 .32.56l.65 3.5c.03.27.03.5-.02.67-.05.19-.15.35-.28.48L6.97 10.9c.34.62.73 1.21 1.2 1.79.45.57.96 1.13 1.5 1.66A17.59 17.59 0 0 0 13.1 17l2.35-2.35a1.61 1.61 0 0 1 1.3-.4l3.45.7c.23.07.43.19.57.36.16.18.23.37.23.59v4.05A1.02 1.02 0 0 1 19.95 21Z"></path></svg></span></div></div><span dir="auto" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>Voice call</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}

          {isRowVisible(22, "+92 328 5575546", false, false) && (
            <div className="x10l6tqk xh8yej3 x1g42fcv" role="row" data-testid="list-item-22" style={{ "zIndex": "999978", "transition": "none", "height": "76px", "transform": "translateY(1672px)" } as React.CSSProperties} onClick={() => onSelectContact("contact_328_557")} aria-selected={activeContactId === "contact_328_557"}><div role="gridcell" className="x1n2onr6" tabIndex={0}><div tabIndex={-1} className="" aria-selected="false"><div data-testid="cell-frame-container" className="x1280gxy xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 x1q0g3np xy75621 x1hm9lzh x1sa5p1d x71s49j x1n2onr6 x1ypdohk x1ubxc9n xbmkbis xb5mbof xiitwr3 x206yn3"><div className="x78zum5"><div className="x6s0dn4 x78zum5 x1c4vz4f x2lah0s x1y332i5 x18d9i69 xexx8yu x1n1b19v xbmws1g"><div className="x78zum5 x6s0dn4 xl56j7k x5yr21d"><div className="x3nfvp2 x2lah0s x16ye13r x5lhr3w x1plvlek xryxfnj x1n2onr6 x1f65lpj x1dp6k3u x15j2znp xwr2rdz xrw4ojt xg6frx5 xw872ko xhgbb2x xynf4tj xdjs2zz x1r9ni5o xvsnedh x1g7kj8l xqo1zpi x2qsnth xh2ebzn xx38sju x1s928wv x1m1drc7 x1unh1gc x1xrz1ek x1iygr5g x2q1x1w x1j6awrg" style={{ "--x-height": "48px", "--x-width": "48px" } as React.CSSProperties}><img draggable={false} height="48" width="48" className="xl1xv1r x1c9tyrk xeusxvb x1pahc9y x1ertn4p x1lliihq" alt="" aria-hidden={true} referrerPolicy="origin-when-cross-origin" src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/629451272_1100972689249816_2676068738461993112_n.jpg?stp=dst-jpg_s96x96_tt6&amp;ccb=11-4&amp;oh=01_Q5Aa5gH9TQlCITjcp_yFi38TzgXU15TKXJHtrik8mN0GLzYA5A&amp;oe=6ABA37C8&amp;_nc_sid=5e03e0&amp;_nc_cat=101" /></div></div></div></div><div className="x78zum5 xdl72j9 xdt5ytf x1iyjqo2 xl56j7k xeuugli x1n1b19v"><div role="gridcell" aria-colindex={2} className="x6s0dn4 x78zum5 xggjnk3 x1yc453h"><div className="x14ug900 x78zum5 x1iyjqo2 x1jchvi3 xdod15v x6ikm8r x10wlt62 x1mzt3pk x1yc453h xo1l8bm" data-testid="cell-frame-title"><div className="x1c4vz4f xuce83p x1bft6iq x1i7k8ik xq9mrsl x6s0dn4 x78zum5"><div className="xuxw1ft x6ikm8r x10wlt62 xlyipyv x78zum5"><span dir="auto" title="+92 328 5575546" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu x1jchvi3 xjb2p0i xo1l8bm x17mssa0 x1ic7a3i xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>+92 328 5575546</span></div></div></div><div className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke xdzw4kq x193iq5w x1xxsxie x7r5mf7 x6ikm8r x10wlt62 xlyipyv xuxw1ft" data-testid="cell-frame-primary-detail"><span className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw xhslqc4 x1hx0egp x1pg5gke xjb2p0i xo1l8bm xl2ypbo x1ic7a3i" style={{ "--x-fontSize": "12px", "--x-lineHeight": "8.5313px", "--x-8dd7yt": "-0.0137em", "--x-hxtmnb": "0.0137em" } as React.CSSProperties}>Yesterday</span></div></div><div className="x6s0dn4 xhslqc4 x78zum5 x1nxh6w3 x1fc57z9 xr9ek0c xisnujt" data-testid="cell-frame-secondary"><div className="xjbqb8w x1iyjqo2 x1f6kntn x1fc57z9 x6ikm8r x10wlt62 x1yc453h xlyipyv xuxw1ft xo1l8bm"><span className="x78zum5 x1cy8zhl" title="https://vt.tiktok.com/ZSqtQM2p1/" data-testid="last-msg-status"><span dir="ltr" className="x1iyjqo2 x6ikm8r x10wlt62 x1n2onr6 xlyipyv xuxw1ft x1rg5ohu xnpuxes" style={{ "minHeight": "0px" } as React.CSSProperties}>https://vt.tiktok.com/ZSqtQM2p1/</span></span></div><div role="gridcell" aria-colindex={1} className="xhslqc4 x1c4vz4f x2lah0s x1pg5gke x1fc57z9 xdzw4kq x193iq5w"><span className=""><div className="x1rg5ohu xf6vk7d x1j53mea x16dsc37 xhslqc4" data-testid="mute-notifications-refreshed" aria-label="Muted chat"><span aria-hidden={true}><svg viewBox="0 0 24 24" height="20" width="20" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor"><title>ic-notifications-off</title><path fill="currentColor" d="M16.15 19H5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 4 18c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h1v-7a6.3 6.3 0 0 1 .85-3.15l1.5 1.5A4.2 4.2 0 0 0 8 10v7h6.2L2.1 4.9a.95.95 0 0 1-.27-.7c0-.28.09-.52.27-.7a.95.95 0 0 1 .7-.27c.28 0 .52.09.7.27l17 17a1 1 0 0 1 0 1.4.95.95 0 0 1-.7.28.95.95 0 0 1-.7-.28L16.15 19ZM13.5 4.2a5.77 5.77 0 0 1 3.25 2.11A5.86 5.86 0 0 1 18 10v2.75c0 .33-.1.58-.31.75a1.05 1.05 0 0 1-1.38-.01.98.98 0 0 1-.31-.77V10c0-1.1-.4-2.04-1.18-2.83a3.85 3.85 0 0 0-3.67-1.07c-.3.07-.57.15-.8.25-.28.12-.56.14-.84.08a1 1 0 0 1-.63-.48.96.96 0 0 1-.14-.69.72.72 0 0 1 .39-.54c.21-.11.44-.21.67-.3l.7-.22v-.7c0-.42.15-.77.44-1.06.29-.3.64-.44 1.06-.44.42 0 .77.15 1.06.44.3.29.44.64.44 1.06v.7ZM12 22c-.5 0-.95-.14-1.34-.41a1.3 1.3 0 0 1-.59-1.11c0-.14.06-.25.17-.34a.5.5 0 0 1 .36-.14h2.8c.13 0 .25.05.36.14.11.09.17.2.17.34 0 .46-.2.83-.6 1.1A2.2 2.2 0 0 1 12 22Z"></path></svg></span></div></span><span className=""></span><span className="xtrg13t"></span></div></div></div></div></div></div></div>
          )}
        </div></div></div></div></div></div>

      {/* Dropdown Menu for 3-dots */}
      {showMenu && (
        <div className="absolute top-14 right-4 w-52 bg-[#233138] border border-[#2a3942] rounded-xl shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <button
            onClick={() => { setShowMenu(false); alert('New group'); }}
            className="w-full text-left px-4 py-2.5 text-sm text-[#d1d7db] hover:bg-[#182229] transition-colors"
          >
            New group
          </button>
          <button
            onClick={() => { setShowMenu(false); alert('New community'); }}
            className="w-full text-left px-4 py-2.5 text-sm text-[#d1d7db] hover:bg-[#182229] transition-colors"
          >
            New community
          </button>
          <button
            onClick={() => { setShowMenu(false); alert('Starred messages'); }}
            className="w-full text-left px-4 py-2.5 text-sm text-[#d1d7db] hover:bg-[#182229] transition-colors"
          >
            Starred messages
          </button>
          <button
            onClick={() => { setShowMenu(false); alert('Select chats'); }}
            className="w-full text-left px-4 py-2.5 text-sm text-[#d1d7db] hover:bg-[#182229] transition-colors"
          >
            Select chats
          </button>
          <div className="border-t border-[#2a3942] my-1" />
          <button
            onClick={() => { setShowMenu(false); window.location.reload(); }}
            className="w-full text-left px-4 py-2.5 text-sm text-[#ea868f] hover:bg-[#182229] transition-colors"
          >
            Log out / Reload
          </button>
        </div>
      )}
    </div>
  );
}
