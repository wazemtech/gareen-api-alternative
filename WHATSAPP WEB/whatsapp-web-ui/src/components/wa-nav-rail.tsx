'use client';

import React from 'react';

export type NavTabType =
  | 'CHATS'
  | 'CALLS'
  | 'STATUS'
  | 'CHANNELS'
  | 'COMMUNITIES'
  | 'TOOLS'
  | 'ADVERTISE'
  | 'MEDIA'
  | 'AI'
  | 'SETTINGS'
  | 'PROFILE';

interface WANavRailProps {
  activeTab: NavTabType;
  setActiveTab: (tab: NavTabType) => void;
  unreadCount?: number;
  userName?: string;
  userPhone?: string;
  onOpenSettings?: () => void;
  onOpenProfile?: () => void;
  onOpenCalls?: () => void;
}

export function WANavRail({
  activeTab,
  setActiveTab,
  unreadCount = 1,
  userName = 'Waseem',
  userPhone = '+92 323 0284330',
  onOpenSettings,
  onOpenProfile,
  onOpenCalls,
}: WANavRailProps) {
  return (
    <header
      id="wa-nav-rail-root"
      tabIndex={0}
      className="x12xzxwr x1n2onr6 x9f619 x78zum5 x6s0dn4 xq3y45c xbyj736 x5yr21d x1h3rtpe x1iw51ew xde1mab x889kno x1a8lsjc w-[64px] min-w-[64px] max-w-[64px] h-full bg-[#f7f5f3] border-r border-[#d1d7db] flex flex-col justify-between py-2.5 items-center select-none z-20 shrink-0"
      style={{ width: '64px', minWidth: '64px', maxWidth: '64px', flex: '0 0 64px' }}
      data-testid="navbar-rail-header"
      data-tab="2"
    >
      <div className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 x78zum5 xozqiw3 x1oa3qoh x12fk4p8 xeuugli x2lwn1j x1nhvcw1 xdt5ytf x1cy8zhl xh8yej3 x5yr21d flex flex-col justify-between h-full w-full items-center">
        {/* ── Primary Navigation Section (Top) ────────────────────────── */}
        <div
          className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 xeuugli x2lwn1j xozqiw3 x1oa3qoh x12fk4p8 xh8yej3 w-full flex flex-col items-center"
          data-testid="navbar-primary-section"
          style={{ flexGrow: 1, flexShrink: 0 }}
        >
          <div className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 x78zum5 xozqiw3 x1oa3qoh x12fk4p8 xeuugli x2lwn1j x1nhvcw1 xdt5ytf x1cy8zhl x129bwdz w-full flex flex-col items-center space-y-1.5">
            {/* 1. Chats */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'CHATS'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {/* Left-edge Active Indicator Pill */}
                  {activeTab === 'CHATS' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Chats"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'CHATS' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => setActiveTab('CHATS')}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'CHATS'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'CHATS' ? 'true' : 'false'}
                    data-navbar-item-index="0"
                    title="Chats"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="currentColor"
                            >
                              <title>wds-ic-chat-filled</title>
                              <path
                                fill="currentColor"
                                fillRule="evenodd"
                                d="M22 6.67C22 5.19 20.8 4 19.33 4H1.8a1 1 0 0 0-.85 1.53L3 9v8.33C3 18.81 4.2 20 5.67 20h13.66c1.48 0 2.67-1.2 2.67-2.67V6.67ZM7 10a1 1 0 0 1 1-1h9a1 1 0 1 1 0 2H8a1 1 0 0 1-1-1Zm1 3a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2H8Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x6s0dn4 x78zum5 x1vjfegm x1c4vz4f" />
                      </div>
                    </div>
                  </button>

                  {/* Chats Unread Counter Badge */}
                  {unreadCount > 0 && (
                    <div className="x47corl x7lvpm3 x10l6tqk xtu2xtp x1euzuty absolute -top-1.5 -right-1.5 pointer-events-none">
                      <span
                        role="status"
                        className="x6s0dn4 x3nfvp2 xl56j7k xyp3urf xlup9mm x15kz4h8 x1afcbsf xt8t1vi x1xc408v x129tdwq x15urzxu x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu x1ktv7sr x142x0oa xv7zg05 x12dgle5 x1gxa6cn x1j8ymqv xa0aww2 x4tra6z inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-[#00a884] rounded-full border-2 border-[#f7f5f3]"
                        data-visualcompletion="ignore"
                      >
                        <span
                          className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x1pse0pq x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i text-[11px] font-bold text-[#111b21] leading-none"
                          style={{
                            ['--x-fontSize' as any]: '12px',
                            ['--x-lineHeight' as any]: '8.5313px',
                            ['--x-8dd7yt' as any]: '-0.0137em',
                            ['--x-hxtmnb' as any]: '0.0137em',
                          }}
                        >
                          {unreadCount}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </span>
            </div>

            {/* 2. Calls */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'CALLS'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {activeTab === 'CALLS' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Calls"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'CALLS' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => {
                      setActiveTab('CALLS');
                      if (onOpenCalls) onOpenCalls();
                    }}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'CALLS'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'CALLS' ? 'true' : 'false'}
                    data-navbar-item-index="1"
                    title="Calls"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="currentColor"
                            >
                              <title>ic-call</title>
                              <path
                                fill="currentColor"
                                d="M19.95 21c-2.08 0-4.14-.45-6.17-1.36a18.3 18.3 0 0 1-5.55-3.87 18.47 18.47 0 0 1-3.87-5.54C3.46 8.18 3 6.13 3 4.04A1.02 1.02 0 0 1 4.05 3H8.1c.23 0 .44.08.63.24a.9.9 0 0 1 .32.56l.65 3.5c.03.27.03.5-.02.67-.05.19-.15.35-.28.48L6.97 10.9c.34.62.73 1.21 1.2 1.79.45.57.96 1.13 1.5 1.66A17.59 17.59 0 0 0 13.1 17l2.35-2.35a1.61 1.61 0 0 1 1.3-.4l3.45.7c.23.07.43.19.57.36.16.18.23.37.23.59v4.05A1.02 1.02 0 0 1 19.95 21ZM6.03 9l1.64-1.65L7.25 5H5.03c.08.68.2 1.36.34 2.03.16.66.37 1.32.66 1.97Zm8.95 8.95a12.42 12.42 0 0 0 4.02 1v-2.2l-2.35-.48-1.67 1.68Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x6s0dn4 x78zum5 x1vjfegm x1c4vz4f" />
                      </div>
                    </div>
                  </button>
                  <div className="x47corl x7lvpm3 x10l6tqk xtu2xtp x1euzuty absolute -top-1.5 -right-1.5 pointer-events-none">
                    <span
                      role="status"
                      className="x6s0dn4 x3nfvp2 xl56j7k xyp3urf xlup9mm x15kz4h8 x1afcbsf xt8t1vi x1xc408v x129tdwq x15urzxu x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu x1ktv7sr x142x0oa xv7zg05 x12dgle5 x1gxa6cn x1j8ymqv xa0aww2 x4tra6z inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-[#00a884] rounded-full border-2 border-[#f7f5f3]"
                      data-visualcompletion="ignore"
                    >
                      <span
                        className="x140p0ai x1gufx9m x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x193iq5w xeuugli x13faqbe x1vvkbs x1lliihq x1fj9vlw x1pse0pq x1hx0egp x1pg5gke xjb2p0i xfjzk2p xl2ypbo x1ic7a3i text-[11px] font-bold text-[#111b21] leading-none"
                        style={{
                          ['--x-fontSize' as any]: '12px',
                          ['--x-lineHeight' as any]: '8.5313px',
                          ['--x-8dd7yt' as any]: '-0.0137em',
                          ['--x-hxtmnb' as any]: '0.0137em',
                        }}
                      >
                        1
                      </span>
                    </span>
                  </div>
                </div>
              </span>
            </div>

            {/* Calls Nux Anchor */}
            <div
              className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 xeuugli x2lwn1j xozqiw3 x1oa3qoh x12fk4p8"
              data-testid="navbar-calls-nux-anchor"
            />

            {/* 3. Status */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'STATUS'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {activeTab === 'STATUS' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Status"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'STATUS' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => setActiveTab('STATUS')}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'STATUS'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'STATUS' ? 'true' : 'false'}
                    data-navbar-item-index="2"
                    title="Status"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="currentColor"
                            >
                              <title>wds-ic-status</title>
                              <path
                                fill="currentColor"
                                d="M13.56 3.14c.1-.55.62-.92 1.15-.77a10 10 0 0 1 6.98 12.1.91.91 0 0 1-1.23.6c-.52-.18-.78-.75-.66-1.3a8 8 0 0 0-5.44-9.41c-.53-.17-.9-.68-.8-1.22Zm5.34 14.65c.42.35.48.98.08 1.37a10 10 0 0 1-13.96 0c-.4-.39-.34-1.02.08-1.38a1.11 1.11 0 0 1 1.46.09 8 8 0 0 0 10.88 0c.4-.38 1.03-.44 1.45-.09ZM3.54 15.08c-.52.19-1.1-.08-1.23-.62A10 10 0 0 1 9.29 2.37c.53-.15 1.05.22 1.15.77.1.54-.27 1.05-.8 1.22a8 8 0 0 0-5.44 9.42c.12.54-.14 1.1-.66 1.3Z"
                              />
                              <path
                                fill="currentColor"
                                fillRule="evenodd"
                                d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z"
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

            {/* 4. Channels */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'CHANNELS'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {activeTab === 'CHANNELS' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Channels"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'CHANNELS' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => setActiveTab('CHANNELS')}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'CHANNELS'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'CHANNELS' ? 'true' : 'false'}
                    data-navbar-item-index="3"
                    title="Channels"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="currentColor"
                            >
                              <title>wds-ic-channels</title>
                              <path
                                fill="currentColor"
                                fillRule="evenodd"
                                d="M15.83 8.63A1 1 0 0 1 17.2 9a5.98 5.98 0 0 1 0 6 1 1 0 0 1-1.73-1 3.98 3.98 0 0 0 0-4 1 1 0 0 1 .36-1.37Zm-7.66 0A1 1 0 0 1 8.53 10a3.98 3.98 0 0 0 0 4 1 1 0 0 1-1.73 1 5.98 5.98 0 0 1 0-6 1 1 0 0 1 1.37-.37Z"
                                clipRule="evenodd"
                              />
                              <path fill="currentColor" d="M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z" />
                              <path
                                fill="currentColor"
                                fillRule="evenodd"
                                d="m5.33 16.48-.23.8c-.24.77-.48 1.6-.68 2.3.7-.2 1.53-.44 2.3-.68l.8-.23.72.39a8 8 0 1 0-3.3-3.3l.4.72Zm-2.15.22A48.91 48.91 0 0 0 2 21a1 1 0 0 0 1 1c.31 0 2.46-.63 4.3-1.18a10 10 0 1 0-4.12-4.12Z"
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

            {/* 5. Communities */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'COMMUNITIES'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {activeTab === 'COMMUNITIES' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Communities"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'COMMUNITIES' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => setActiveTab('COMMUNITIES')}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'COMMUNITIES'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'COMMUNITIES' ? 'true' : 'false'}
                    data-navbar-item-index="4"
                    title="Communities"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="currentColor"
                            >
                              <title>wds-ic-communities</title>
                              <path
                                fill="currentColor"
                                fillRule="evenodd"
                                d="M6.37 18.67a1.81 1.81 0 0 1-.58-1.24c-.01-.5-.03-1.5.03-1.94a2.7 2.7 0 0 1 .4-1.1 2.84 2.84 0 0 1 .9-.82c.46-.28.98-.46 1.4-.58A12.2 12.2 0 0 1 12 12.5a12.69 12.69 0 0 1 3.47.49 5.76 5.76 0 0 1 1.52.65c.28.19.56.44.78.76a2.41 2.41 0 0 1 .41 1.1c.06.43.04 1.43.03 1.93a1.9 1.9 0 0 1-.58 1.24c-.22.2-.48.33-.75.33H7.12c-.27 0-.53-.13-.75-.33Zm13.6-3.27c.04.6.03.86.02 1.6v.49a4.58 4.58 0 0 1-.3 1.51h2.97c.72 0 1.31-1.85 1.33-2.58.01-.4.02-.13-.02-.46a2.34 2.34 0 0 0-.95-1.6 4.27 4.27 0 0 0-1.41-.68h-.02v-.01a7.72 7.72 0 0 0-2.35-.27 4.18 4.18 0 0 1 .72 2Zm-2.04-3.95a2.65 2.65 0 0 0 3.16.06 2.67 2.67 0 1 0-3.16-.06ZM14.9 9.62A3.54 3.54 0 0 0 15.5 7a3.56 3.56 0 1 0-.61 2.62Zm-7.88.4a2.67 2.67 0 1 0-5.16-1.38 2.67 2.67 0 0 0 5.16 1.38Zm-4.42 3.6-.18.05h-.03a4.3 4.3 0 0 0-1.41.69 2.3 2.3 0 0 0-.95 1.6c-.04.33-.03 1.06-.02 1.46.02.73.61 1.58 1.33 1.58H4.3a4.58 4.58 0 0 1-.3-1.51V17c-.01-.74-.02-1 .03-1.6 0-.05 0-.1.02-.15a4.48 4.48 0 0 1 .7-1.85 7.22 7.22 0 0 0-2.16.22Zm9.4.88c-1.21 0-2.22.2-2.92.4-.37.12-.68.23-.91.38-.23.13-.3.25-.34.34a.7.7 0 0 0-.03.14s0-.01 0 0L7.79 17h8.42v-1.24c-.01-.01 0 .01 0 0a.7.7 0 0 0-.04-.14c-.03-.09-.11-.2-.34-.34a3.84 3.84 0 0 0-.91-.37c-.7-.2-1.7-.41-2.92-.41ZM12 6a1.55 1.55 0 1 0 0 3.11c.86 0 1.56-.7 1.56-1.55C13.56 6.7 12.86 6 12 6Z"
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

            {/* Subtle Divider Bar */}
            <hr className="xh8yej3 xjm9jq1 x178xt8z x13fuv20 xx42vgk x18oe1m7 x1sy0etr xstzfhl w-7 border-0 border-t border-[#d1d7db] my-1 opacity-70" />

            {/* 6. Tools (Storefront) */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'TOOLS'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {activeTab === 'TOOLS' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Tools"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'TOOLS' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => setActiveTab('TOOLS')}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'TOOLS'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'TOOLS' ? 'true' : 'false'}
                    data-navbar-item-index="5"
                    title="Tools"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span
                            data-testid="storefront"
                            aria-hidden="true"
                            data-icon="storefront"
                            className="xxk0z11 xvy4d1p"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="none"
                            >
                              <title>storefront</title>
                              <path
                                fill="currentColor"
                                d="M4 3h16c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 20 5H4a.97.97 0 0 1-.71-.29A.97.97 0 0 1 3 4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29Zm0 18a.97.97 0 0 1-.71-.29A.97.97 0 0 1 3 20v-6h-.17a.96.96 0 0 1-.78-.36.94.94 0 0 1-.2-.84l1-6a.99.99 0 0 1 .35-.58c.18-.14.4-.22.63-.22h16.35a.99.99 0 0 1 .98.8l.99 6c.07.32 0 .6-.2.84a.96.96 0 0 1-.77.36H21v6c0 .28-.1.52-.29.71A.94.94 0 0 1 20 21a.97.97 0 0 1-.71-.29A.97.97 0 0 1 19 20v-6h-4v6c0 .28-.1.52-.29.71A.94.94 0 0 1 14 21H4Zm1-2h8v-5H5v5Zm-.95-7h15.9l-.6-4H4.65l-.6 4Z"
                              />
                            </svg>
                          </span>
                        </div>
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl xdt5ytf x6s0dn4 x78zum5 x1vjfegm x1c4vz4f" />
                      </div>
                    </div>
                  </button>

                  {/* Unread dot badge */}
                  <div className="x47corl x7lvpm3 x10l6tqk x13vifvy xtijo5x absolute top-1 right-1 pointer-events-none">
                    <span
                      role="status"
                      className="x6s0dn4 x1iwo8zk x1033uif x179ill4 x1b60jn0 x9f619 x3nfvp2 xl56j7k xyp3urf x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu xamhcws x1alpsbp xlxy82 xyumdvf x1kpxq89 xsmyaan block w-2.5 h-2.5 rounded-full bg-[#00a884] border-2 border-[#f7f5f3]"
                      data-visualcompletion="ignore"
                    />
                  </div>
                </div>
              </span>
            </div>

            {/* 7. Advertise */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'ADVERTISE'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {activeTab === 'ADVERTISE' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Advertise"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'ADVERTISE' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => setActiveTab('ADVERTISE')}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'ADVERTISE'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'ADVERTISE' ? 'true' : 'false'}
                    data-navbar-item-index="6"
                    title="Advertise"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="currentColor"
                            >
                              <title>ic-campaign-megaphone</title>
                              <path
                                fill="currentColor"
                                d="M21 13h-2a.97.97 0 0 1-.71-.29A.97.97 0 0 1 18 12c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h2c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 21 13Zm-4.4 3.8a.91.91 0 0 1 .65-.4c.27-.03.52.03.75.2l1.6 1.2c.23.17.37.38.4.65.03.27-.03.52-.2.75a.91.91 0 0 1-.65.4c-.27.03-.52-.03-.75-.2l-1.6-1.2a.91.91 0 0 1-.4-.65c-.03-.27.03-.52.2-.75Zm3-10.6L18 7.4c-.23.17-.48.23-.75.2a.91.91 0 0 1-.65-.4 1.03 1.03 0 0 1-.2-.75.91.91 0 0 1 .4-.65l1.6-1.2c.23-.17.48-.23.75-.2s.48.17.65.4c.17.23.23.48.2.75a.91.91 0 0 1-.4.65ZM5 15H4c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41v-2c0-.55.2-1.02.59-1.41C2.98 9.19 3.45 9 4 9h4l3.47-2.1c.34-.2.68-.2 1.02 0 .34.2.51.5.51.87v8.45c0 .39-.17.68-.51.88-.34.2-.68.2-1.02 0L8 15H7v3c0 .28-.1.52-.29.71A.94.94 0 0 1 6 19a.97.97 0 0 1-.71-.29A.97.97 0 0 1 5 18v-3Zm6-.55v-4.9L8.55 11H4v2h4.55L11 14.45Zm3 .9v-6.7A4.57 4.57 0 0 1 15.5 12a4.57 4.57 0 0 1-1.5 3.35Z"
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
        </div>

        {/* ── Footer Navigation Section (Bottom) ──────────────────────── */}
        <div
          className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 xeuugli x2lwn1j xozqiw3 x1oa3qoh x12fk4p8 xh8yej3 w-full flex flex-col items-center"
          data-testid="navbar-footer-section"
          style={{ flexGrow: 0, flexShrink: 0 }}
        >
          <div className="x1c4vz4f xs83m0k xdl72j9 x1g77sc7 x78zum5 xozqiw3 x1oa3qoh x12fk4p8 xeuugli x2lwn1j x1nhvcw1 xdt5ytf x1cy8zhl x129bwdz w-full flex flex-col items-center space-y-1.5">
            {/* 8. Media / Filter */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div
                  className={`x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 transition-colors ${
                    activeTab === 'MEDIA'
                      ? 'x1fe8iih bg-[#eae6df]'
                      : 'hover:bg-[#eae6df]'
                  }`}
                >
                  {activeTab === 'MEDIA' && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-7 bg-[#00a884] rounded-r-md" />
                  )}
                  <button
                    aria-label="Media"
                    aria-disabled="false"
                    aria-pressed={activeTab === 'MEDIA' ? 'true' : 'false'}
                    tabIndex={-1}
                    type="button"
                    onClick={() => setActiveTab('MEDIA')}
                    className={`html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full ${
                      activeTab === 'MEDIA'
                        ? 'text-[#0A0A0A]'
                        : 'text-[#5E5D5C]'
                    }`}
                    data-navbar-item="true"
                    data-navbar-item-selected={activeTab === 'MEDIA' ? 'true' : 'false'}
                    data-navbar-item-index="7"
                    title="Media"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span aria-hidden="true" className="xxk0z11 xvy4d1p">
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="currentColor"
                            >
                              <title>ic-filter</title>
                              <path
                                fill="currentColor"
                                d="M13.25 12.5 12.1 11a.48.48 0 0 0-.4-.2c-.17 0-.3.07-.4.2l-1.68 2.2a.47.47 0 0 0-.06.53c.1.18.25.27.46.27h7.96c.21 0 .37-.1.46-.28.09-.18.07-.35-.07-.52l-2.42-3.17a.48.48 0 0 0-.4-.2c-.17 0-.3.06-.4.2l-1.9 2.47ZM8 18c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V4c0-.55.2-1.02.59-1.41C6.98 2.19 7.45 2 8 2h12c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v12c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H8Zm0-2h12V4H8v12Zm-4 6c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v13h13c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 17 22H4Z"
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

            {/* 9. Settings */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div className="x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 hover:bg-[#eae6df] transition-colors">
                  <button
                    aria-label="Settings"
                    aria-disabled="false"
                    aria-pressed="false"
                    tabIndex={-1}
                    type="button"
                    onClick={onOpenSettings}
                    className="html-button xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x178xt8z x1lun4ml xso031l xpilrb4 x1n2onr6 x1ejq31n x18oe1m7 x1sy0etr xstzfhl x1so62im x1syfmzz x1ja2u2z x1ypdohk x1s928wv x1j6awrg x4eaejv x1wsn0xg x1r0yslu x2q1x1w xapdjt xr6f91l x5rv0tg x1akc3lz xikp0eg x1xl5mkn x1mfml39 x1l5mzlr xgmdoj8 x1f1wgk5 x1x3ic1u xjbqb8w x1wb366y xtnn1bt x9v5kkp xmw7ebm xrdum7p x2lah0s x1lliihq xk8lq53 x9f619 xt8t1vi x1xc408v x129tdwq x15urzxu x1vqgdyp x100vrsf w-10 h-10 flex items-center justify-center rounded-full text-[#5E5D5C]"
                    data-navbar-item="true"
                    data-navbar-item-selected="false"
                    data-navbar-item-index="8"
                    title="Settings"
                  >
                    <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x78zum5 xdt5ytf">
                      <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1q0g3np xh8yej3 xl56j7k">
                        <div className="html-div xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x6s0dn4 x78zum5 x1vjfegm">
                          <span
                            data-testid="settings-refreshed"
                            aria-hidden="true"
                            data-icon="settings-refreshed"
                            className="xxk0z11 xvy4d1p"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              height="24"
                              width="24"
                              preserveAspectRatio="xMidYMid meet"
                              className=""
                              fill="none"
                            >
                              <title>settings-refreshed</title>
                              <path
                                fill="currentColor"
                                d="M10.82 22c-.45 0-.83-.15-1.16-.45a1.9 1.9 0 0 1-.59-1.1l-.22-1.65a3.79 3.79 0 0 1-.61-.3c-.2-.12-.38-.24-.57-.38l-1.55.65c-.41.19-.83.2-1.25.05a1.84 1.84 0 0 1-.97-.8l-1.18-2.04c-.23-.39-.3-.8-.2-1.23.1-.43.33-.8.68-1.07l1.32-1a2.39 2.39 0 0 1-.02-.34v-.68c0-.1 0-.22.02-.34l-1.32-1a1.9 1.9 0 0 1-.68-1.07c-.1-.43-.03-.84.2-1.22L3.9 5.98c.23-.39.56-.66.97-.8.42-.15.84-.14 1.25.04l1.55.66a6.82 6.82 0 0 1 1.18-.68l.22-1.65c.07-.43.27-.8.6-1.1.32-.3.7-.45 1.15-.45h2.36c.45 0 .83.15 1.16.45.32.3.52.67.59 1.1l.22 1.65a5.5 5.5 0 0 1 1.17.68l1.55-.66c.42-.18.84-.2 1.25-.04.42.15.75.41.98.8l1.17 2.04c.24.39.3.8.2 1.23-.1.43-.32.8-.67 1.07l-1.32 1 .02.34v.68c0 .1-.02.22-.05.34l1.32 1c.36.28.58.64.68 1.07.1.43.03.84-.2 1.22l-1.2 2.05c-.23.39-.56.66-.98.8-.41.16-.83.14-1.25-.05l-1.5-.64a6.84 6.84 0 0 1-1.17.67l-.22 1.65c-.07.43-.27.8-.6 1.1-.32.3-.7.45-1.15.45h-2.36Zm.18-2h1.97l.35-2.65a5.6 5.6 0 0 0 2.65-1.53l2.48 1.03.98-1.7-2.16-1.63c.09-.23.15-.47.18-.73a6.15 6.15 0 0 0 0-1.58c-.03-.26-.1-.5-.18-.74l2.16-1.62-.98-1.7-2.47 1.05a5.56 5.56 0 0 0-2.66-1.55L13 4h-1.97l-.35 2.65a5.6 5.6 0 0 0-2.66 1.53L5.55 7.15l-.98 1.7 2.15 1.6a6.06 6.06 0 0 0 0 3.08l-2.15 1.62.98 1.7 2.47-1.05a5.55 5.55 0 0 0 2.66 1.55L11 20Z"
                              />
                              <path
                                fill="currentColor"
                                fillRule="evenodd"
                                d="M12 13.5c.44 0 .75-.13 1.06-.44.3-.3.44-.62.44-1.06 0-.44-.13-.75-.44-1.06-.3-.3-.62-.44-1.06-.44-.46 0-.78.14-1.06.43-.3.3-.44.63-.44 1.07 0 .44.13.76.44 1.07.28.3.6.43 1.06.43Zm2.47.97A3.37 3.37 0 0 1 12 15.5c-.98 0-1.81-.34-2.49-1.03A3.4 3.4 0 0 1 8.5 12c0-.97.34-1.8 1.01-2.47A3.36 3.36 0 0 1 12 8.5c.97 0 1.8.34 2.47 1.03.69.68 1.03 1.5 1.03 2.47 0 .97-.34 1.8-1.03 2.47Z"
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

            {/* 10. Profile Photo */}
            <div>
              <span className="html-span xdj266r x14z9mp xat24cr x1lziwak xexx8yu xyri2b x18d9i69 x1c1uobl x1hl2dhg x16tdsg8 x1vvkbs x4k7w5x x1h91t0o x1h9r5lt x1jfb8zj xv2umb2 x1beo9mf xaigb6o x12ejxvf x3igimt xarpa2k xedcshv x1lytzrv x1t2pt76 x7ja8zs x1qrby5j relative block">
                <div className="x1n2onr6 x1vqgdyp x100vrsf xt8t1vi x1xc408v x129tdwq x15urzxu x78zum5 x6s0dn4 xl56j7k xs723ss x1277o0a relative flex items-center justify-center rounded-full w-10 h-10 hover:bg-[#eae6df] transition-colors">
                  <button
                    type="button"
                    aria-label="Profile"
                    aria-pressed="false"
                    tabIndex={-1}
                    onClick={onOpenProfile || onOpenSettings}
                    className="x78zum5 x6s0dn4 xl56j7k x100vrsf x1vqgdyp x11g6tue x972fbf x10w94by x1qhh985 x14e42zd x1ejq31n x18oe1m7 x1sy0etr xstzfhl xexx8yu xyri2b x18d9i69 x1c1uobl x1ypdohk xt8t1vi x1xc408v x129tdwq x15urzxu x1a2a7pz x1081cuy xs2atcs xd3so5o xtnn1bt x9v5kkp xyu9ima x100v1rl w-10 h-10 flex items-center justify-center rounded-full"
                    data-navbar-item="true"
                    data-navbar-item-selected="false"
                    data-navbar-item-index="9"
                    title="Profile"
                  >
                    <div
                      data-testid="navbar-item-profile-photo"
                      className="x1n2onr6 x1c9tyrk xeusxvb x1pahc9y x1ertn4p x16ye13r x5lhr3w w-7 h-7 rounded-full overflow-hidden flex items-center justify-center bg-[#00a884] border border-[#d1d7db]"
                      style={{
                        ['--x-height' as any]: '28px',
                        ['--x-width' as any]: '28px',
                      }}
                    >
                      <img
                        alt=""
                        draggable="false"
                        className="x1n2onr6 x1lliihq xh8yej3 x5yr21d x6ikm8r x10wlt62 x1c9tyrk xeusxvb x1pahc9y x1ertn4p xl1xv1r x115dhu7 x17vty23 x1hc1fzr x4u6w88 x1g40iwv xnpuxes w-full h-full object-cover"
                        tabIndex={-1}
                        src="https://media-mct1-1.cdn.whatsapp.net/v/t61.24694-24/808644565_1640686887428166_8087809777940017249_n.jpg?stp=dst-jpg_s96x96_tt6&ccb=11-4&oh=01_Q5Aa5gFO-DfHl-zratSLSvjSrVrpqDw6TdqwOT22MhZznGP5cA&oe=6ABAFE1F&_nc_sid=5e03e0&_nc_cat=100"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                        style={{ visibility: 'visible' }}
                      />
                      <span className="text-[11px] font-bold text-[#111b21] uppercase select-none">
                        WA
                      </span>
                    </div>
                  </button>
                </div>
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
