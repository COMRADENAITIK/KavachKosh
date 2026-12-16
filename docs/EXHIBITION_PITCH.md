# KavachKosh — 2-Minute Exhibition Pitch & Judge Q&A

> **Live Production URLs:** `https://kavachkosh.vercel.app` (Primary) · `https://kavachkosh.antideploy.app` (Mirror)
>
> **Team & Roles:** **COMRADE NAITIK** (AI & Backend Architect) · **Bhargav** (Voice UI & Auth) · **Aditya** (Offline Ledger, Claims & Subsidies) · **Nikhil** (Welfare Data, QA & Pitch)

---

## 2-Minute Live Demo Script

### 0:00 – 0:20 | Splash Reveal, Logo & Language-First Onboarding
> "Every year, millions of India's informal workers lose earned wages and welfare entitlements because agreements are purely verbal, receipts are paper scraps, and legal forms are in English. Meet **KavachKosh** — a voice-first, offline-capable AI PWA built on a ₹0 stack.
> As it opens, you see our animated **SplashScreen** with the official **3-workers shield logo** (`kavachkosh-logo.png`) and gentle Web Audio feedback (`soundFx.js`). On Screen 1, the worker hears **Hindi or English** immediately — zero reading required — and signs in with a 10-digit mobile number, a **salted Web Crypto SHA-256 PIN**, and 2-step OTP check."

### 0:20 – 0:50 | Verbal Contract Vault, Live Gemini AI & Cloud Sync
> "Notice the emerald **`Live AI · Cloud Synced`** badge in the top bar. At the work site, the worker taps the saffron mic button and records the contractor's spoken promise — *'₹700 a day, 15 days of masonry at Sector 62.'*
> Live **Gemini Flash** (`gemini-3.5-flash-lite` with automatic `gemini-3.1-flash-lite` failover) extracts structured contract terms in seconds. The browser's **Web Crypto API** seals the audio bytes, canonical JSON, and timestamp into a **tamper-evident SHA-256 Proof** (accompanied by our celebratory seal chime), stores it in **IndexedDB**, and syncs the record and audio cleanly to **Supabase Mumbai (`ap-south-1`)** — while gracefully falling back to Offline Mode if signal disappears."

### 0:50 – 1:20 | Daily Wage Ledger & Theft Detection
> "Each evening, the worker logs what they actually received and confirms with their **4-digit PIN** (verified against the stored SHA-256 `pin_hash` + `pin_salt`). Suppose ₹700 was promised, but only ₹500 reaches their hand. KavachKosh plays a gentle warning chime, raises a loud **₹200 Wage Theft Alert**, speaks the warning aloud in Hindi/English, and offers a **1-tap 'File Claim'** button."

### 1:20 – 1:45 | Bilingual Claim Router & Welfare Matcher
> "One tap routes the dispute to the **Assistant Labour Commissioner / Samadhan Portal**, lets the worker snap a wage slip or muster roll photo, drafts formal **Hindi + English** complaint letters, and downloads a ready-to-submit **PDF Claim Dossier** stamped with the original SHA-256 contract hash.
> On the **Schemes** tab, five taps match the worker against **10 verified government schemes** — e-Shram, Ayushman Bharat, BOCW, ONORC, PM-SYM — each with a spoken audio guide."

### 1:45 – 2:00 | Full Local + Cloud Data Erasure & Close
> "Finally, workers stay in complete control of their privacy: inside **Settings & Privacy**, tapping **'Delete My Data / मेरा डेटा हटाएँ'** erases **both** local IndexedDB/session state **and** synced Supabase Postgres rows + `contract-audio` storage files with one confirmation. Built on a ₹0-budget stack, accessible on ₹6,000 phones, and resilient online or offline. Thank you!"

---

## Top 8 Tough Judge Questions & Crisp Answers

### 1. "Construction sites and rural areas often have zero internet. Does this break offline?"
**Answer:** No. KavachKosh is **offline-first** as an installable Vite Workbox PWA paired with **IndexedDB** (`idb`). Verbal audio capture, Web Crypto SHA-256 proof hashing, PIN verification, daily wage logging, welfare scheme matching (`schemes.json`), `jspdf` PDF claim generation, and Web Audio `soundFx.js` feedback all run **100% locally in Airplane Mode**. When signal returns, `supabaseClient.js` (`syncOfflineData`) automatically uploads queued audio to the private `contract-audio` bucket and upserts `contracts`, `wage_logs`, and `claims` to Supabase Mumbai (`ap-south-1`).

### 2. "What if the contractor refuses to speak into the worker's phone?"
**Answer:** Two practical field workflows (documented in `docs/FAH.txt`):
1. **Group Briefing Mode:** The worker switches to **"समूह ब्रीफिंग / Group Briefing"** and records during morning site roll-call when the contractor addresses multiple workers at once — zero confrontation.
2. **Evidence Fallback:** Even without contractor audio, the worker logs daily attendance, uploads photos of handwritten muster rolls or wage slips on the **Claims** tab (validated for image MIME + 10 MB limit), and builds a timestamped ledger trail.

### 3. "Is a browser-generated SHA-256 hash legally valid in an Indian labour court?"
**Answer:** Under **Section 63 of the Bharatiya Sakshya Adhiniyam (BSA), 2023** (replacing Section 65B of the Indian Evidence Act), electronic records and their cryptographic hash digests serve as corroborative proof of integrity (proving the audio + terms existed at timestamp *T* and were not tampered with later). KavachKosh pairs that digest with the preserved audio recording in Supabase `contract-audio`, structured contract fields, and a formal bilingual complaint addressed to the **Assistant Labour Commissioner (ALC)**.

### 4. "How do you protect worker privacy, PINs, and database access?"
**Answer:**
- **Zero plaintext PINs:** Worker 4-digit PINs are salted (`generatePinSalt`) and hashed with **Web Crypto SHA-256** (`hashPin` / `verifyPin`) before touching `localStorage`, and verified via constant-time comparison before logging wages.
- **Full Local + Cloud Erasure:** **"Delete My Data / मेरा डेटा हटाएँ"** in Settings triggers both `clearAllLocalData()` (IndexedDB + session) and `deleteCloudWorkerData()` (Supabase Postgres rows + `contract-audio` files).
- **Hardened RLS & Headers:** `supabase/schema.sql` separates exhibition kiosk policies (Section A) from production **owner-scoped Row Level Security** (`auth.uid() = worker_id` across all tables and `contract-audio` storage paths in Section B), and `vercel.json` enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and strict `Permissions-Policy`.

### 5. "How can this stay at ₹0 cost if thousands of workers adopt it?"
**Answer:** Heavy compute runs **on the worker's own device** (IndexedDB, Web Crypto SHA-256, Web Speech TTS/STT, Web Audio `soundFx.js`, and `jspdf` PDF generation cost **₹0** per user). Cloud features run on free-tier infrastructure: Vercel / Antideploy static edge hosting, Supabase free tier in Mumbai (`ap-south-1`), and Gemini Flash Lite (`gemini-3.5-flash-lite` / `gemini-3.1-flash-lite`) with automatic backup-key failover and offline fallback.

### 6. "Many informal workers have limited literacy and ₹6,000 Android phones. Can they actually use this?"
**Answer:** Yes. Every card includes a **Speaker button** that reads guidance and summaries aloud in Hindi (`hi-IN`) or English (`en-IN`), buttons meet **44–64px touch-target standards**, currency (`₹700`) leads visually in high-contrast `Outfit` numerals, subtle synthesized audio cues (`soundFx.js`) confirm taps/seals/alerts, and every screen fits `360px` mobile width with zero horizontal overflow.

### 7. "What stops a worker from recording a fake audio clip to frame a contractor?"
**Answer:** A SHA-256 digest proves **tamper-evident integrity from the moment of capture** — neither worker nor contractor can silently alter the terms afterward. Labour Commissioners still evaluate corroborating evidence alongside it: daily attendance logs, uploaded muster-roll photos, group-briefing witnesses, UPI receipts, and GPS/timestamp metadata organized in the exported PDF dossier.

### 8. "What happens if Gemini AI hits a 503 load spike, rate limit, or mishears a dialect?"
**Answer:**
1. **Transparency & Editability:** Extracted terms are shown visually and spoken aloud immediately after capture, with a **1-tap Redo** option.
2. **Resilient Failover Chain:** `src/ai/geminiService.js` uses an `18s` timeout guard (`withTimeout`), cascades across `['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash']`, fails over automatically from `VITE_GEMINI_API_KEY` to `VITE_GEMINI_API_KEY_BACKUP`, and degrades gracefully to Offline Demo fallback — honestly reflected in the header status pill.
