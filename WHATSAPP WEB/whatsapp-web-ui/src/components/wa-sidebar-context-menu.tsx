'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { calculateSmartMenuPosition, SmartPositionResult } from './wa-context-menu-position';

export interface WASidebarContextMenuProps {
  isOpen: boolean;
  position: { x: number; y: number };
  onClose: () => void;
  contactName?: string;
  onAction?: (actionName: string, contactName?: string) => void;
}

export function WASidebarContextMenu({
  isOpen,
  position,
  onClose,
  contactName = 'Chat',
  onAction,
}: WASidebarContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<SmartPositionResult>(() =>
    calculateSmartMenuPosition(position.x, position.y, 260, 440)
  );

  useLayoutEffect(() => {
    if (!isOpen) return;

    let width = 260;
    let height = 440;

    if (menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect();
      if (rect.height > 0) height = rect.height;
      if (rect.width > 0) width = rect.width;
    }

    const calculated = calculateSmartMenuPosition(position.x, position.y, width, height);
    setPos(calculated);

    const frameId = requestAnimationFrame(() => {
      if (menuRef.current) {
        const rect = menuRef.current.getBoundingClientRect();
        if (Math.abs(rect.height - height) > 5) {
          setPos(
            calculateSmartMenuPosition(
              position.x,
              position.y,
              rect.width || width,
              rect.height
            )
          );
        }
      }
    });

    return () => cancelAnimationFrame(frameId);
  }, [isOpen, position.x, position.y]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleScroll = () => {
      onClose();
    };

    const handleResize = () => {
      onClose();
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleItemClick = (label: string) => {
    onClose();
    if (onAction) {
      onAction(label, contactName);
    }
  };

  return (
    <div
      ref={menuRef}
      className="xu96u03 xm80bdy x10l6tqk x13vifvy xoz0ns6 select-none"
      style={{
        position: 'fixed',
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        zIndex: 999999,
      }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xyri2b x1c1uobl x1tiyuxx x1nbhmlj">
        <div data-menu-content="true" className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl">
          <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl">
            <div
              role="menu"
              className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1n2onr6 wa-context-menu-container"
              style={{
                maxHeight: `${pos.maxHeight}px`,
                transformOrigin: `${pos.originX} ${pos.originY}`,
              }}
            >
              <div
                className="x1qjc9v5 x9f619 x78zum5 xdt5ytf x129bwdz x1trrmfo xt7fyls x1tiyuxx x1nbhmlj x181vq82 x1uc92m x1280gxy x6nvzda x4i4b9w xhl9efl xj65ea0 x1ekq09l xlmuga0 x54tcbp xlzwp1d x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu x178xt8z x1lun4ml xso031l xpilrb4 xvktan5 x4afe7t xuqacwm x10e4vud xf68679 xf6vlc6 x65gd29"
                style={{
                  ['--x-maxWidth' as any]: '260px',
                  ['--x-transformOrigin' as any]: `${pos.originX} ${pos.originY}`,
                }}
              >
                <div
                  className="xb57i2i x1q594ok x5lxg6s x1ja2u2z x1pq812k x1rohswg xfk6m8 x1yqm8si xjx87ck xx8ngbg xwo3gff x1n2onr6 x1oyok0e x1qjc9v5 x9f619 x78zum5 xdt5ytf x6ikm8r x1odjw0f x1e4zzel"
                  style={{ maxHeight: `${pos.maxHeight}px` }}
                >
                  <div className="x78zum5 xdt5ytf x1iyjqo2 x1n2onr6">
                    {/* Archive chat */}
                    <button
                      aria-label="Archive chat"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta xs2atcs xxxijta x14ug900 x20clwv"
                      tabIndex={0}
                      onClick={() => handleItemClick('Archive chat')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-archive</title>
                              <path
                                fill="currentColor"
                                d="M5 21c-.55 0-1-.2-1.4-.6-.4-.4-.6-.87-.6-1.4V6.5c0-.25.04-.47.13-.67.08-.2.19-.4.32-.58l1.4-1.7c.13-.18.3-.32.5-.41.2-.1.42-.14.65-.14h12c.23 0 .45.05.65.14.2.09.37.23.5.41l1.4 1.7c.13.18.24.38.32.58.09.2.13.42.13.67V19c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H5Zm.4-15h13.2l-.85-1H6.25L5.4 6ZM5 19h14V8H5v11Zm7-1.43c.13 0 .26-.02.38-.06a.88.88 0 0 0 .32-.21l2.6-2.6a.95.95 0 0 0 .27-.7.96.96 0 0 0-.27-.7.95.95 0 0 0-.7-.28c-.28 0-.52.1-.7.28l-.9.9V11c0-.28-.1-.52-.29-.71A.97.97 0 0 0 12 10c-.28 0-.52.1-.71.29A.94.94 0 0 0 11 11v3.2l-.9-.9a.95.95 0 0 0-.7-.28.95.95 0 0 0-.97.97c0 .3.09.53.27.71l2.6 2.6c.1.1.2.17.32.21.12.04.25.06.38.06Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Archive chat
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Lock chat */}
                    <button
                      aria-label="Lock chat"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta xs2atcs xxxijta x14ug900 x20clwv"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Lock chat')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>wds-ic-chatlock-outline</title>
                              <path
                                fill="currentColor"
                                d="M18.8 7.1h-1.3V5.6c0-3-2.5-5.5-5.5-5.5S6.5 2.6 6.5 5.6v1.5H5.2c-1.5 0-2.7 1.2-2.7 2.7v8.6c0 1.5 1.2 2.7 2.7 2.7h1.3v1.8c0 .6.5 1 1 1 .2 0 .3 0 .5-.2l3.5-2.6h7.3c1.5 0 2.7-1.2 2.7-2.7V9.8c0-1.5-1.2-2.7-2.7-2.7ZM8.5 5.6c0-2 1.6-3.5 3.5-3.5s3.5 1.6 3.5 3.5v1.5h-7V5.6Zm11 12.9c0 .4-.3.7-.7.7h-8L8.5 21v-1.8H5.2c-.4 0-.7-.3-.7-.7V9.8c0-.4.3-.7.7-.7h13.7c.4 0 .7.3.7.7v8.7h-.1Z"
                              />
                              <path
                                fill="currentColor"
                                d="M16.5 11h-9c-.6 0-1 .4-1 1s.4 1 1 1h9c.6 0 1-.4 1-1s-.4-1-1-1Zm-3 4h-6c-.6 0-1 .4-1 1s.4 1 1 1h6c.6 0 1-.4 1-1s-.4-1-1-1Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Lock chat
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Mute notifications */}
                    <button
                      aria-label="Mute notifications"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta xs2atcs xxxijta x14ug900 x20clwv"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Mute notifications')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-notifications-off</title>
                              <path
                                fill="currentColor"
                                d="M16.15 19H5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 4 18c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h1v-7a6.3 6.3 0 0 1 .85-3.15l1.5 1.5A4.2 4.2 0 0 0 8 10v7h6.2L2.1 4.9a.95.95 0 0 1-.27-.7c0-.28.09-.52.27-.7a.95.95 0 0 1 .7-.27c.28 0 .52.09.7.27l17 17a1 1 0 0 1 0 1.4.95.95 0 0 1-.7.28.95.95 0 0 1-.7-.28L16.15 19ZM13.5 4.2a5.77 5.77 0 0 1 3.25 2.11A5.86 5.86 0 0 1 18 10v2.75c0 .33-.1.58-.31.75a1.05 1.05 0 0 1-1.38-.01.98.98 0 0 1-.31-.77V10c0-1.1-.4-2.04-1.18-2.83a3.85 3.85 0 0 0-3.67-1.07c-.3.07-.57.15-.8.25-.28.12-.56.14-.84.08a1 1 0 0 1-.63-.48.96.96 0 0 1-.14-.69.72.72 0 0 1 .39-.54c.21-.11.44-.21.67-.3l.7-.22v-.7c0-.42.15-.77.44-1.06.29-.3.64-.44 1.06-.44.42 0 .77.15 1.06.44.3.29.44.64.44 1.06v.7ZM12 22c-.5 0-.95-.14-1.34-.41a1.3 1.3 0 0 1-.59-1.11c0-.14.06-.25.17-.34a.5.5 0 0 1 .36-.14h2.8c.13 0 .25.05.36.14.11.09.17.2.17.34 0 .46-.2.83-.6 1.1A2.2 2.2 0 0 1 12 22Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Mute notifications
                          </span>
                        </div>
                        <div className="xvc5jky">
                          <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs xvc5jky x12w63v0 x1nzty39">
                            <span aria-hidden="true">
                              <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                                <title>ic-arrow-right</title>
                                <path
                                  fill="currentColor"
                                  d="M11.7 15.3a.91.91 0 0 1-1.09.21.94.94 0 0 1-.61-.94V9.42c0-.45.2-.76.61-.93.41-.18.77-.1 1.09.21l2.6 2.6a.94.94 0 0 1 .3.7.94.94 0 0 1-.3.7l-2.6 2.6Z"
                                />
                              </svg>
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>

                    {/* Pin chat */}
                    <button
                      aria-label="Pin chat"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta xs2atcs xxxijta x14ug900 x20clwv"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Pin chat')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-push-pin</title>
                              <path
                                fill="currentColor"
                                d="M16 5v7l1.7 1.7a1 1 0 0 1 .3.73V15c0 .28-.1.52-.29.71A.94.94 0 0 1 17 16h-4v5.85c0 .28-.1.52-.29.71a.94.94 0 0 1-.71.29.97.97 0 0 1-.71-.29.97.97 0 0 1-.29-.71V16H7a.97.97 0 0 1-.71-.29A.97.97 0 0 1 6 15v-.57a1.03 1.03 0 0 1 .3-.73L8 12V5a.97.97 0 0 1-.71-.29A.97.97 0 0 1 7 4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h8c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 16 5Zm-7.15 9h6.3L14 12.85V5h-4v7.85L8.85 14Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Pin chat
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Mark as unread */}
                    <button
                      aria-label="Mark as unread"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta xs2atcs xxxijta x14ug900 x20clwv"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Mark as unread')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-unread</title>
                              <path fill="currentColor" d="M7 10a1 1 0 0 1 1-1h9a1 1 0 1 1 0 2H8a1 1 0 0 1-1-1Zm0 4a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H8a1 1 0 0 1-1-1Z" />
                              <path
                                fill="currentColor"
                                fillRule="evenodd"
                                d="M16 5a1 1 0 0 0-1-1H1.79a1 1 0 0 0-.85 1.53L3 9v8.33C3 18.81 4.2 20 5.67 20h13.66c1.48 0 2.67-1.2 2.67-2.67V11a1 1 0 1 0-2 0v6.33c0 .37-.3.67-.67.67H5.67a.67.67 0 0 1-.67-.67V8.45L3.53 6H15a1 1 0 0 0 1-1Z"
                                clipRule="evenodd"
                              />
                              <path fill="currentColor" d="M21 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Mark as unread
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Add to favourites */}
                    <button
                      aria-label="Add to favourites"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta xs2atcs xxxijta x14ug900 x20clwv"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Add to favourites')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-favorite</title>
                              <path
                                fill="currentColor"
                                d="M12 20.32c-.23 0-.47-.04-.71-.12a1.65 1.65 0 0 1-.64-.4l-1.72-1.57a68.36 68.36 0 0 1-4.8-4.82A7.72 7.72 0 0 1 2 8.15c0-1.57.52-2.87 1.58-3.92A5.33 5.33 0 0 1 7.5 2.65a5.96 5.96 0 0 1 4.5 2.1 5.96 5.96 0 0 1 4.5-2.1c1.57 0 2.88.53 3.93 1.58A5.33 5.33 0 0 1 22 8.15c0 1.92-.7 3.67-2.13 5.28a59.85 59.85 0 0 1-4.82 4.82l-1.7 1.55c-.18.18-.4.32-.64.4-.24.08-.48.13-.71.13Zm-.95-13.57c-.48-.68-1-1.2-1.55-1.56a3.58 3.58 0 0 0-2-.54A3.4 3.4 0 0 0 4 8.15c0 .87.3 1.79.92 2.76a19.2 19.2 0 0 0 2.22 2.84c.86.92 1.74 1.78 2.65 2.57L12 18.3c.57-.52 1.3-1.18 2.21-1.98.91-.8 1.8-1.65 2.65-2.57a19.1 19.1 0 0 0 2.21-2.84c.62-.97.93-1.9.93-2.76a3.4 3.4 0 0 0-3.5-3.5c-.78 0-1.45.18-2 .54-.55.36-1.07.88-1.55 1.56a1.14 1.14 0 0 1-.95.5 1.16 1.16 0 0 1-.95-.5Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Add to favourites
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Add to list */}
                    <button
                      aria-label="Add to list"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta xs2atcs xxxijta x14ug900 x20clwv"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Add to list')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 -960 960 960" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-switch-account</title>
                              <path
                                fill="currentColor"
                                d="M645-555q35-35 35-85t-35-85q-35-35-85-35t-85 35q-35 35-35 85t35 85q35 35 85 35t85-35ZM320-330q45-53 108-81.5T560-440q69 0 132 28.5T800-330v-470H320v470Zm0 90q-33 0-56.5-23.5T240-320v-480q0-33 23.5-56.5T320-880h480q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H320ZM160-80q-33 0-56.5-23.5T80-160v-520q0-17 11.5-28.5T120-720q17 0 28.5 11.5T160-680v520h520q17 0 28.5 11.5T720-120q0 17-11.5 28.5T680-80H160Zm371.5-531.5Q520-623 520-640t11.5-28.5Q543-680 560-680t28.5 11.5Q600-657 600-640t-11.5 28.5Q577-600 560-600t-28.5-11.5ZM428-320h264q-29-20-63-30t-69-10q-35 0-69 10t-63 30Zm132-245Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Add to list
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Divider */}
                    <div className="xx42vgk x13fuv20 x178xt8z xav9cv8 x4tpdpg x150mmf0 xqf2s3x" />

                    {/* Block (Danger) */}
                    <button
                      aria-label="Block"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta x3039w2 x1pfmjgd x14ug900 x1o5wj8k"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Block')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-block</title>
                              <path
                                fill="currentColor"
                                d="M12 22a10.1 10.1 0 0 1-9.21-6.1A9.74 9.74 0 0 1 2 12a10.1 10.1 0 0 1 6.1-9.21A9.74 9.74 0 0 1 12 2a10.1 10.1 0 0 1 9.21 6.1c.53 1.22.79 2.52.79 3.9s-.26 2.68-.79 3.9a10.1 10.1 0 0 1-5.31 5.31A9.74 9.74 0 0 1 12 22Zm0-2a7.81 7.81 0 0 0 4.9-1.7L5.7 7.1A7.95 7.95 0 0 0 4 12c0 2.23.78 4.13 2.33 5.68A7.72 7.72 0 0 0 12 20Zm6.3-3.1A7.95 7.95 0 0 0 20 12a7.7 7.7 0 0 0-2.32-5.67A7.72 7.72 0 0 0 12 4a7.81 7.81 0 0 0-4.9 1.7l11.2 11.2Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu text-[#ea4335]"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Block
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Clear chat (Danger) */}
                    <button
                      aria-label="Clear chat"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta x3039w2 x1pfmjgd x14ug900 x1o5wj8k"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Clear chat')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-do-not-disturb-on</title>
                              <path
                                fill="currentColor"
                                d="M8 13h8c.28 0 .52-.1.71-.29.2-.19.29-.43.29-.71 0-.28-.1-.52-.29-.71A.97.97 0 0 0 16 11H8c-.28 0-.52.1-.71.29A.94.94 0 0 0 7 12c0 .28.1.52.29.71.19.2.43.29.71.29Zm4 9a10.1 10.1 0 0 1-9.21-6.1A9.74 9.74 0 0 1 2 12a10.1 10.1 0 0 1 6.1-9.21A9.74 9.74 0 0 1 12 2a10.1 10.1 0 0 1 9.21 6.1c.53 1.22.79 2.52.79 3.9s-.26 2.68-.79 3.9a10.1 10.1 0 0 1-5.31 5.31A9.74 9.74 0 0 1 12 22Zm0-2c2.23 0 4.13-.77 5.68-2.32A7.72 7.72 0 0 0 20 12a7.7 7.7 0 0 0-2.32-5.67A7.72 7.72 0 0 0 12 4a7.7 7.7 0 0 0-5.67 2.33A7.72 7.72 0 0 0 4 12c0 2.23.78 4.13 2.33 5.68A7.72 7.72 0 0 0 12 20Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu text-[#ea4335]"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Clear chat
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Delete chat (Danger) */}
                    <button
                      aria-label="Delete chat"
                      role="menuitem"
                      type="button"
                      className="html-button x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xdj266r x14z9mp xat24cr x1lziwak xjbqb8w x972fbf x10w94by x1qhh985 x14e42zd x1ypdohk x1a2a7pz xexx8yu xyri2b x18d9i69 x1c1uobl x1yc453h xh8yej3 xtnn1bt x1bqaal x9v5kkp x784prv xlr9sxt xvvg52n xwd4zgb xq8v1ta x3039w2 x1pfmjgd x14ug900 x1o5wj8k"
                      tabIndex={-1}
                      onClick={() => handleItemClick('Delete chat')}
                    >
                      <div className="x6s0dn4 xlr9sxt xvvg52n xwd4zgb xq8v1ta x78zum5 xu0aao5 xh8yej3">
                        <div className="x6s0dn4 x78zum5 x2lah0s x8lyb6r xl56j7k x14ju556 x1xvr5cs x12w63v0 x1nzty39">
                          <span aria-hidden="true">
                            <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" className="" fill="currentColor">
                              <title>ic-delete</title>
                              <path
                                fill="currentColor"
                                d="M7 21c-.55 0-1-.2-1.4-.6-.4-.4-.6-.87-.6-1.4V6a.97.97 0 0 1-.71-.29A.97.97 0 0 1 4 5c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h4c.28 0 .52.1.71.29.2.19.29.43.29.71h4c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 19 6v13c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H7ZM17 6H7v13h10V6Zm-7 11c.28 0 .52-.1.71-.29.2-.19.29-.43.29-.71V9c0-.28-.1-.52-.29-.71A.97.97 0 0 0 10 8c-.28 0-.52.1-.71.29A.94.94 0 0 0 9 9v7c0 .28.1.52.29.71.19.2.43.29.71.29Zm4 0c.28 0 .52-.1.71-.29.2-.19.29-.43.29-.71V9c0-.28-.1-.52-.29-.71A.97.97 0 0 0 14 8c-.28 0-.52.1-.71.29A.94.94 0 0 0 13 9v7c0 .28.1.52.29.71.19.2.43.29.71.29Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="x78zum5 xdt5ytf x1iyjqo2 xeuugli x6ikm8r x10wlt62 xde1mab">
                          <span
                            className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x14ug900 x87ps6o x1f6kntn xjb2p0i x8r4c90 xo1l8bm x1ic7a3i x12xpedu text-[#ea4335]"
                            style={{
                              ['--x-fontSize' as any]: '14px',
                              ['--x-lineHeight' as any]: '9.9531px',
                              ['--x-8dd7yt' as any]: '-0.0137em',
                              ['--x-hxtmnb' as any]: '0.0137em',
                            }}
                          >
                            Delete chat
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>
                  <div
                    className="x14nfmen x1s85apg x5yr21d xtijo5x xg01cxk x10l6tqk x13vifvy x1wsgiic x19991ni xwji4o3 x1kky2od x1sd63oq"
                    data-visualcompletion="ignore"
                    data-thumb="1"
                    style={{ display: 'none', height: '369px', right: '0px' }}
                  />
                  <div
                    className="x9f619 x1s85apg xtijo5x xg01cxk xexx8yu x18d9i69 x135b78x x11lfxj5 x47corl x10l6tqk x13vifvy x1n4smgl x1d8287x x19991ni xwji4o3 x1kky2od"
                    data-visualcompletion="ignore"
                    data-thumb="1"
                    style={{ display: 'block', height: '0px', right: '0px' }}
                  >
                    <div className="x1hwfnsy xjwep3j x1t39747 x1wcsgtt x1pczhz8 x5yr21d xh8yej3" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div>
        <div />
      </div>
    </div>
  );
}
