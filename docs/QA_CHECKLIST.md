# KavachKosh — Pre-Exhibition QA Checklist

Run this verification pass across **Live Production URLs**, **Phone**, **Laptop**, and **Airplane Mode** before judges arrive.

*(Team QA Lead: **Nikhil** — Welfare Data, QA & Pitch | **COMRADE NAITIK** — AI & Backend Architect | **Bhargav** — Voice UI & Auth | **Aditya** — Offline Ledger, Claims & Subsidies)*

---

## 1. Live Production & Local Build Check (`360×800`)
- [ ] Run `npm test` — all **8 test files / 28 tests** pass (`soundFx`, `schemes`, `sanitize`, `cryptoProof`, `localStore`, `pdfClaim`, `supabaseClient`, `geminiService`).
- [ ] Run `npm run build` — Vite + Workbox PWA builds cleanly into `dist/` with zero errors.
- [ ] Verify both live production deployments open `HTTP 200` on the school/booth network:
  - Primary (Vercel): `https://kavachkosh.vercel.app`
  - Mirror (Antideploy): `https://kavachkosh.antideploy.app`
- [ ] **SplashScreen & Official Logo**: Confirm the opening `SplashScreen` animates `public/assets/kavachkosh-logo.png` (the 3-workers shield logo) smoothly into Onboarding, and the logo appears cleanly in `Header.jsx` and `OnboardingAuth.jsx`.
- [ ] **Header Live Status Badge**: Confirm production shows **`लाइव AI · क्लाउड सिंक / Live AI · Cloud Synced`** (emerald pulse dot) when online with env vars configured, or **`ऑफ़लाइन डेमो / Offline Demo`** if unkeyed/offline.
- [ ] **Zero Horizontal Overflow**: Scroll all 5 screens at `360×800` — zero horizontal scrollbars and zero clipped `₹` figures in 3-column Ledger tiles.

---

## 2. Mobile Phone Check (Real Handset, 360px–412px)
- [ ] Open `https://kavachkosh.vercel.app` over HTTPS (required for microphone & WebAuthn).
- [ ] **Sound FX & Voice TTS**: Confirm `soundFx.js` tap/seal/alert tones play subtly (and can be muted/unmuted via **Settings → Sound Effects**), and Speaker buttons read Hindi (`hi-IN`) & English (`en-IN`) instructions clearly.
- [ ] **Language Toggle**: Switch `हिं ⇄ EN` in top header; every label, button, and currency value updates immediately.
- [ ] **End-to-End 90-Second Flow**:
  1. Unlock with phone + 4-digit PIN + OTP `1234`.
  2. On **Record**, verify `voice-lock.mp4` plays smoothly in empty state, then record a live Hindi script (`docs/DEMO_SCRIPTS.md`) or use **Settings → Run offline sample contract audio**. Confirm **SHA-256 Proof Sealed** badge, chime, + **Copy** button.
  3. Tap **Start daily wage log** → tap **`₹200 less`** → verify wrong PIN is rejected → confirm with the real **4-digit PIN**.
  4. Verify crimson **Wage theft alert** (`₹200 short`) appears → tap **File claim in 1 tap**.
  5. Draft claim with live Gemini → switch `Hindi` / `English` letter preview → tap **Download PDF claim** and verify `.pdf` includes the SHA-256 proof box.
  6. Open **Schemes** tab → select occupation & toggle `Migrant` / `Rural` → tap **Find my schemes** → play a scheme audio guide.
- [ ] **Settings & Full Wipe ("Delete My Data / मेरा डेटा हटाएँ")**: Tap gear icon → **Sync now** works cleanly, then tap **Delete My Data** → confirm wipe clears **IndexedDB, localStorage session, Supabase Postgres rows, and `contract-audio` storage files**, returning cleanly to Onboarding.

---

## 3. Airplane Mode / Offline PWA Verification
- [ ] Load `https://kavachkosh.vercel.app` once online so Workbox Service Worker (`/sw.js`) caches assets. *(If testing right after a fresh deploy, clear old site data once so the latest `/sw.js` activates.)*
- [ ] Turn ON **Airplane Mode** (Wi-Fi OFF, Mobile Data OFF) and refresh — app boots cleanly from Service Worker cache.
- [ ] Confirm previously logged contract & wage entries persist across refresh (IndexedDB).
- [ ] Trigger **Use offline sample contract audio** while offline:
  - [ ] Header pill switches honestly to **ऑफ़लाइन डेमो / Offline Demo**.
  - [ ] Local **SHA-256** proof hash computes via Web Crypto (`crypto.subtle`).
  - [ ] Wage log + PIN verification, **PDF download** (`jspdf`), and **10 bundled welfare schemes** (`schemes.json`) all work 100% offline.
- [ ] Turn internet back ON and tap **Settings → Sync now** (or wait for `online` event) — queued records sync to Supabase Mumbai (`ap-south-1`).

---

## 4. Security & Repo Hygiene Check
- [ ] Inspect `Application → Local Storage`: `kavachkosh.worker` holds `pin_hash` + `pin_salt` — **NO plaintext `pin`**.
- [ ] Run `git status` — `.env`, `*.env`, `screenshots/`, `node_modules/`, and `dist/` are never tracked.
- [ ] Verify production security headers on `https://kavachkosh.vercel.app` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
