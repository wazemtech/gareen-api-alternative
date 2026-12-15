# WhatsApp Web Authentic UI - Phased Implementation Plan

Yeh plan Gareen Engine ke **Live Chat & Logs (`/chat`)** interface ko official WhatsApp Web ke 100% authentic design, animations, aur components mein transform karne ke liye banaya gaya hai. Har kaam ko aik separate, dedicated phase mein divide kiya gaya hai.

---

## 📋 Phased Roadmap

### 🟢 Phase 1: WhatsApp Web Startup Splash Screen & Theme Tokens
* **Objective:** Jab user page open kare ya instance switch kare, official WhatsApp Web ka loading splash screen dikhana jo user ke provide kiye gaye source code par mabni hoga.
* **Status:** ✅ Completed
* **Tasks:**
  * `apps/web/src/app/globals.css` mein official CSS variables add karna:
    * `--splashscreen-startup-background: #0A1014`
    * `--splashscreen-progress-primary: #00c298`
    * `--splashscreen-secondary-lighter: #8D9599`
    * `--wa-bubble-out: #005c4b`
    * `--wa-bubble-in: #202c33`
  * `WAWebSplashScreen` component banana (`apps/web/src/components/wa-splash-screen.tsx`):
    * Official WhatsApp SVG Logo (from official snippet)
    * Animated Progress bar (`0% -> 100%` smooth transition)
    * "WhatsApp" clean typography
    * "🔒 End-to-end encrypted" bottom security badge
    * Initial load hone par smooth fade-out effect

---

### 🟢 Phase 2: Modern WhatsApp Web Left Navigation Rail
* **Objective:** Latest WhatsApp Web desktop interface ka leftmost vertical navigation bar banana.
* **Status:** ✅ Completed
* **Tasks:**
  * Leftmost 64px vertical rail add karna (`apps/web/src/components/wa-nav-rail.tsx`):
    * **Top Section:**
      * **Chats Icon** with active emerald indicator & unread badge
      * **Status / Stories Icon** (circular dashed ring)
      * **Channels / Newsletters Icon**
      * **Communities Icon**
      * **Meta AI / Bot Sparkle Icon**
    * **Bottom Section:**
      * **Instance Status Pill** (Connected / Active Socket)
      * **Settings Gear ⚙️**
      * **Connected Phone Avatar** with green online badge

---

### 🟢 Phase 3: Chats List Sidebar (Left Column)
* **Objective:** WhatsApp Web jaisa exact chats list panel jahan se user conversations browse aur search kare.
* **Status:** 🔄 In Progress
* **Tasks:**
  * **Sidebar Header:**
    * "Chats" bold title
    * "New Chat" icon button
    * "Menu (3 dots)" dropdown button
  * **Search & Filter Row:**
    * WhatsApp standard capsule search bar (`#202c33`)
    * Filter Chips: `All`, `Unread`, `Favourites`, `Groups`
  * **Contact Cards List:**
    * Circular avatars with gradient initials or contact photo
    * Contact Display Name + Nickname badge (`Sir (Boss)`, `Special Contact`, etc.)
    * Timestamp formatted in WhatsApp style (`05:27 PM`, `Yesterday`)
    * Message snippet with delivery status ticks (Double blue tick, double gray tick)
    * WhatsApp emerald count badge (`#00a884`) for unread/total messages
    * Smooth vertical scrolling with custom `.wa-scrollbar`

---

### 🟢 Phase 4: Authentic Conversation Stream (Right Main Pane)
* **Objective:** Classic WhatsApp chat view jahan sabhi messages visually authentic bubbles mein show hon.
* **Status:** 🔄 In Progress
* **Tasks:**
  * **Conversation Top Bar:**
    * Active contact avatar + Phone number / Nickname
    * Live online indicator pulse ("online • E2EE WhatsApp Protocol Session")
    * Voice call & Video call icons (decorative/quick action)
    * Search in conversation icon
    * 3-dots conversation options menu
  * **Chat Wallpaper & Bubbles:**
    * Authentic WhatsApp dark wallpaper texture
    * Centered rounded WhatsApp Date Pills (`TODAY`, `YESTERDAY`, `SEP 18, 2026`)
    * **Outbound Bubbles:** Official WhatsApp Green (`#005c4b`) with authentic corner tails
    * **Inbound Bubbles:** Official Dark Gray (`#202c33`) with authentic corner tails
    * Double blue ticks (`#53bdeb`) for read status
    * Purple interactive click action tags (`[BUTTON_CLICK]`)
    * Interactive buttons preview block attached to outbound messages
  * **Scroll Experience:**
    * Floating green **Scroll-to-Bottom Button** with bounce animation when scrolled up
    * Automatic scroll anchor on message arrival

---

### 🟢 Phase 5: Authentic Bottom Composer (Message Input Bar)
* **Objective:** WhatsApp Web jaisa seamless message input bar.
* **Status:** 🔄 In Progress
* **Tasks:**
  * **Emoji Button:** WhatsApp smiley icon toggle
  * **Attachment (+) Button:** Paperclip icon with animated attachment menu (Photos & Videos, Documents, Poll, Contact)
  * **Text Input Capsule:** Rounded dark input field (`#2a3942`) with placeholder "Type a message"
  * **Send / Mic Action:**
    * Jab input khali ho: Mic icon
    * Jab text likha ho: Emerald Send button (`#00a884`)
    * `Enter` dabane par instant message send, `Shift + Enter` for new line

---

### 🟢 Phase 6: Testing, Polish & Verification
* **Objective:** Mukammal testing aur verification taake koi functionality break na ho.
* **Status:** ⏳ Pending
* **Tasks:**
  * Baileys WebSocket real-time incoming/outgoing sync check
  * Button click replies aur list selections ka stream mein real-time appearance verify karna
  * Instance switcher aur Audit Table toggle ki testing
  * Mobile, tablet aur desktop screen responsiveness verify karna

---

## 🚀 Verification Plan

### Manual Verification
1. `http://localhost:3000/chat` ko reload karke startup splash screen aur progress bar verify karenge.
2. Left rail ke tabs (Chats, Status, Communities) aur sidebar ke filters (`All`, `Unread`) ko test karenge.
3. Chat stream mein bubbles, ticks, date pills aur custom scrollbar check karenge.
4. Naya message type karke live delivery test karenge.
