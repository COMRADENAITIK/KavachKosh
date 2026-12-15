# KavachKosh — School PC Handoff & Exhibition Runbook

> **Zero-secret engineering handoff** for continuing KavachKosh seamlessly on any school/exhibition PC without leaking API keys or losing deployment state.

---

## 1. Confirmed Official Logo & Live URLs

- **Official Shield Logo (`public/assets/kavachkosh-logo.png`, 512x512 RGBA + `kavachkosh-logo-192.png`):**
  Confirmed as the **3-workers shield logo** (deep navy shield with double white border, emerald-green top verification checkmark, saffron arc, and three white worker silhouettes: female labourer with pickaxe/hoe left, helmeted construction worker center, mechanic with cap & wrench right). Wired into `Header.jsx`, `OnboardingAuth.jsx`, `SplashScreen.jsx`, `index.html`, and `vite.config.js` PWA manifest. *(Older `public/assets/hero-shield.png` remains unused fallback only.)*
- **Primary Production URL (Vercel):** https://kavachkosh.vercel.app
  - Vercel Project: `kavachkosh` (`prj_Fqj7piCdFx7rkD3xQoSw72RFiATe`, team `team_mTiD74qJLylaUngh3Lfdso32`)
  - Verified live on commit `029f85d` (`dpl_E5zU2RMTBcu6jgiD5oSJ9YYw6rmu`): shows **`Live AI · Cloud Synced`** emerald badge and `0` console errors at `360x800`.
- **Mirror Production URL (Antideploy):** https://kavachkosh.antideploy.app
  - Antideploy App ID: `1b3b5909-9e25-450d-867d-49155e6fa540` (account `naitik6508@gmail.com` via Google; config in `.antideploy.json`, instructions in `AGENTS.md`).
  - Verified live HTTP `200 OK` with `0` public issues reported (`issues: []`, `1` minor informational note on static security headers). *(Note: first Antideploy deploy used the free slot; subsequent Antideploy deploys require activating Starter at https://antideploy.com/start, whereas pushes to `COMRADENAITIK/KavachKosh` / Vercel remain ready.)*
- **Canonical GitHub Repository:** https://github.com/COMRADENAITIK/KavachKosh.git (branch `main`)

---

## 2. Exact School-PC Startup Commands

### First time on the School PC
```powershell
git clone https://github.com/COMRADENAITIK/KavachKosh.git
cd KavachKosh
npm install
```

### Already cloned on the School PC (Sync cleanly)
```powershell
cd path\to\KavachKosh
git remote set-url origin https://github.com/COMRADENAITIK/KavachKosh.git
git fetch origin
git pull origin main
npm install
```

### Create `.env` locally (DO NOT COMMIT `.env`)
Create `.env` in project root using values copied privately from your password vault / Vercel dashboard / home USB — **never quote values** (`https://...`, not `'https://...'`):

```env
VITE_GEMINI_API_KEY=
VITE_GEMINI_API_KEY_BACKUP=
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

*(Note: Even without `.env`, KavachKosh runs locally in Offline Demo Mode; with `.env` populated, Live AI + Supabase cloud sync activate automatically.)*

### Verify & Run Locally
```powershell
npm test
npm run build
npm run dev
# Or test the production PWA bundle locally:
npx vite preview --port 4173 --host 127.0.0.1
```
Expected baseline: **`8` test files, `28` tests passing**, clean Vite + PWA v2.0.0 build (`dist/`), zero console errors at `360x800`.

---

## 3. Supabase Infrastructure (Non-Secret Metadata Only)

- **Supabase Organization:** `bamboobasketcafe` (`slug: wlxctfjnpudjhjcmziyj`)
- **Active Project:** `kavachkosh` (`ref: sqvqlsntxnklrtfastkx`)
- **Region:** `ap-south-1` (Mumbai)
- **Host Endpoint Pattern:** `https://sqvqlsntxnklrtfastkx.supabase.co`
- **Applied Schema (`supabase/schema.sql`):**
  - `public.workers`
  - `public.contracts`
  - `public.wage_logs`
  - `public.claims`
- **Storage Bucket:** `contract-audio` (private, 10 MB max per file, audio MIME allowlist: `webm`, `ogg`, `mp4`, `mpeg`, `wav`, `aac`)
- **Paused Non-KavachKosh Project Left Untouched:** `bnxgmbjenqoddwsogikx` (`naitik6508@gmail.com's Project`, `INACTIVE`)

---

## 4. MCP Servers Checklist (Antigravity School PC Setup)

Enable or configure these MCP servers in Antigravity on the school PC:

- [ ] **`supabase`** — Manage/query Supabase Postgres (`list_projects`, `execute_sql`, `get_project_url`, `get_publishable_keys`, `search_docs`).
- [ ] **`vercel`** — Manage Vercel env vars (`production` + `preview`), domains, SSO/protection flags, and deployments (`filter_project_envs`, `edit_project_env`, `create_project_env`, `create_deployment`, `get_deployment`).
- [ ] **`playwright`** — Automated headless Chromium QA at `360x800`, user-flow walkthroughs, console error audits, and screenshots.
- [ ] **`chrome-devtools`** *(recommended companion)* — Interactive DOM, CSS, network, Service Worker, and accessibility auditing.
- [ ] **`gemini-api_gemini-api-docs`** (`gemini-api` plugin) — Official `@google/genai` SDK and Gemini Flash model capabilities reference.
- [ ] **`context7`** — Live package docs lookup (Vite 8, React 19, Tailwind CSS v4, `@google/genai`, `@supabase/supabase-js`, `idb`, `jspdf`).
- [ ] **`stitch`** & **`mobbin_mobbin`** *(optional for future UI iterations)* — UI design generation and mobile fintech UX patterns.

> **Antideploy Hosting Note:** Antideploy uses HTTP API calls + local token at `~/.antideploy/config.json` (never stored inside this repo). Follow `AGENTS.md` / `https://antideploy.com/agent.md` when deploying to Antideploy.

---

## 5. Exact Skills Checklist (`E:\AI\skills` & Antigravity Plugins)

### Copy these standalone folders from `E:\AI\skills\all\` to your School PC:
- [ ] `impeccable` — High-craft UI, WCAG `>= 4.5:1` contrast, `prefers-reduced-motion`, mobile Polish rules.
- [ ] `frontend-design` — Intentional visual hierarchy & distinctive UI engineering.
- [ ] `web-design-guidelines` — Accessibility, focus, touch-target, and web UI compliance checks.
- [ ] `ship-check` — Pre-launch security, secrets, load, and slow-network audit.
- [ ] `riceco-prompt-workflow` — Structured RICECO clarification + skill-matching workflow (`E:\AI\skills\skill.md`).
- [ ] `bug-hunt` — Root-cause defect isolation instead of band-aid patches.
- [ ] `systematic-debugging` — Reproducible debugging workflow before code edits.
- [ ] `ecc-api-design` — Clean API/service contracts and input validation.
- [ ] `ecc-agent-harness-construction` — Resilient failover/retry harness design.
- [ ] `pdf` — PDF generation, parsing, and verification workflows.

### Enable these Antigravity Plugin Bundles (Plugins Manager):
- [ ] `gemini-api` (`gemini-api-dev`, `gemini-live-api-dev`, `gemini-omni-flash-api`)
- [ ] `modern-web-guidance-plugin` (`modern-web-guidance`, `chrome-extensions`)
- [ ] `superpowers` (`verification-before-completion`, `test-driven-development`, `executing-plans`, `systematic-debugging`, `finishing-a-development-branch`)
- [ ] `chrome-devtools-plugin` (`chrome-devtools`, `a11y-debugging`, `inspect-in-devtools`, `troubleshooting`)
- [ ] `supabase` + `vercel` + `context7` + `playwright` MCP plugins

### One-shot USB Copy Command (Home PC -> USB `F:\skills_backup\`)
```powershell
$skills = @(
  'impeccable','frontend-design','web-design-guidelines','ship-check',
  'riceco-prompt-workflow','bug-hunt','systematic-debugging',
  'ecc-api-design','ecc-agent-harness-construction','pdf'
)
foreach ($s in $skills) {
  Copy-Item "E:\AI\skills\all\$s" "F:\skills_backup\$s" -Recurse -Force
}
Copy-Item "E:\AI\skills\skill.md" "F:\skills_backup\skill.md" -Force
```

---

## 6. Critical Gotchas & Remaining Exhibition Tasks

### Technical Gotchas Already Solved (Keep in Mind)
1. **Gemini Model Compatibility (`src/ai/geminiService.js`):**
   - On the active `AQ.*` Gemini key format, `gemini-2.5-flash` and `gemini-2.5-flash-lite` return `404` (`no longer available to new users`), and `gemini-3.5-flash-lite` hits occasional `503` load spikes.
   - `DEFAULT_MODELS` is tuned to `['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash']` so transient `503` spikes fail over cleanly to `gemini-3.1-flash-lite` (~3s response).
2. **Stale Service Worker Cache in Browsers:**
   - KavachKosh installs a Workbox PWA Service Worker (`/sw.js`). If an older test browser shows stale UI or an outdated header badge after a deploy, clear site data (`Application -> Storage -> Clear site data`) and hard-reload once.
3. **Windows `curl.exe` TLS Quirk:**
   - PowerShell's `curl.exe` (`schannel`) can fail TLS on `github.com` / `antideploy.com`. Git is configured with `http.sslBackend = openssl`, and Node `fetch(...)` works reliably for HTTPS API scripts.
4. **Clean Privacy Wipe Wiring:**
   - `saveContractLocal`, `saveWageLogLocal`, and `saveClaimLocal` return the normalized record with `client_id`, `syncOfflineData` persists `audio_path` locally and passes `workerId`, and `"Delete My Data"` wipes IndexedDB + Supabase Postgres rows + `contract-audio` storage files cleanly.

### Remaining Pre-Exhibition Tasks for Tomorrow
- [ ] **Optional Gemini Key Hardening:** Set `VITE_GEMINI_API_KEY_BACKUP` in both local `.env` and Vercel env vars (`Production` + `Preview`, then redeploy) — or swap in a dedicated Google AI Studio `AIzaSy...` key if teammates add one.
- [ ] **Test Live Mic on School Presentation Laptop/Phone:** Open `https://kavachkosh.vercel.app` over HTTPS, verify microphone permission on `Record`, and keep the discreet **"Run offline sample contract audio"** helper inside **Settings & Privacy** in mind if the exhibition hall is too noisy.
- [ ] **Check PDF Claim Download & Hindi Voice Readout:** Do one full dry run before judges arrive (`docs/DEMO_SCRIPTS.md` + `docs/QA_CHECKLIST.md`), then tap **"Delete My Data"** if resetting the kiosk between demo runs.
- [ ] **Post-Exhibition RLS Hardening:** When moving beyond zero-login Science Exhibition kiosks, run **Section B** inside `supabase/schema.sql` (`auth.uid()` owner-scoped RLS) and disable Section A demo policies.
