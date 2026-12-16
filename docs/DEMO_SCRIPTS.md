# KavachKosh — Live Exhibition Voice Demo Scripts

Use these **3 realistic 10–15 second Hindi verbal contract scripts** when testing **Screen 2 (`ContractRecorder`)** on **`https://kavachkosh.vercel.app`** (or mirror **`https://kavachkosh.antideploy.app`**) with a live microphone at the exhibition booth.

> **Booth Tip:** With **`Live AI · Cloud Synced`** active in the header, speak clearly 15–20 cm from the phone mic — Gemini Flash (`gemini-3.5-flash-lite` / `gemini-3.1-flash-lite`) transcribes and extracts your spoken terms live, seals the SHA-256 proof with the `soundFx.js` chime, and syncs audio + metadata to Supabase Mumbai (`ap-south-1`). If the hall is too noisy or offline, open **Settings (gear icon) → "Run offline sample contract audio"** (or use the inline offline button when disconnected) to synthesize a real WAV blob and run the full pipeline cleanly.

---

## Script 1: Construction / Masonry (निर्माण व राजमिस्त्री)

**Scenario:** Daily-wage mason joining a contractor at a Noida work site.

### Hindi (Read aloud — ~12 sec)
> "नमस्ते रमेश ठेकेदार जी, कल से सेक्टर 62 की बिल्डिंग साइट पर 15 दिन चिनाई और प्लास्टर का काम पक्का है न? रोज के 700 रुपये मजदूरी मिलेगी और हर शनिवार शाम पूरा हिसाब होगा।"

### Romanized Pronunciation
> *"Namaste Ramesh thekedar ji, kal se Sector 62 ki building site par 15 din chinai aur plaster ka kaam pakka hai na? Roz ke 700 rupaye mazdoori milegi aur har Shanivar shaam poora hisaab hoga."*

### Expected Extracted Terms
- **Employer:** Ramesh (Contractor)
- **Work Type:** Construction Masonry & Plastering
- **Daily Wage:** `₹700`
- **Duration:** `15 days` (Total Contract Value: `₹10,500`)
- **Location:** Sector 62 Building Site

---

## Script 2: Domestic Help (घरेलू कामगार)

**Scenario:** Domestic worker agreeing on monthly/daily household cooking and cleaning terms.

### Hindi (Read aloud — ~12 sec)
> "सुनिए सुनीता मैडम, इंदिरापुरम फ्लैट नंबर 402 में रोज सुबह झाड़ू-पोछा और खाना बनाने का काम 30 दिन के लिए पक्का है। 300 रुपये रोज के हिसाब से महीने की 5 तारीख को 9,000 रुपये मिलेंगे।"

### Romanized Pronunciation
> *"Suniye Sunita madam, Indirapuram flat number 402 mein roz subah jhaadu-pocha aur khana banane ka kaam 30 din ke liye pakka hai. 300 rupaye roz ke hisaab se mahine ki 5 tareekh ko 9,000 rupaye milenge."*

### Expected Extracted Terms
- **Employer:** Sunita Madam
- **Work Type:** Domestic Cooking & Cleaning
- **Daily Wage:** `₹300`
- **Duration:** `30 days` (Total Contract Value: `₹9,000`)
- **Location:** Indirapuram Flat 402

---

## Script 3: Delivery / Gig Worker (डिलीवरी व गिग वर्क)

**Scenario:** Last-mile parcel rider confirming base daily payout with a fleet supervisor.

### Hindi (Read aloud — ~13 sec)
> "अजय सुपरवाइजर भाई, लाजपत नगर हब से 20 दिन पार्सल डिलीवरी का काम शुरू कर रहा हूँ। रोज़ का पक्का 650 रुपये बेस पे और पेट्रोल भत्ता हर हफ्ते UPI से मिलेगा।"

### Romanized Pronunciation
> *"Ajay supervisor bhai, Lajpat Nagar hub se 20 din parcel delivery ka kaam shuru kar raha hoon. Roz ka pakka 650 rupaye base pay aur petrol bhatta har hafte UPI se milega."*

### Expected Extracted Terms
- **Employer:** Ajay (Fleet Supervisor)
- **Work Type:** Parcel Delivery (Gig)
- **Daily Wage:** `₹650`
- **Duration:** `20 days` (Total Contract Value: `₹13,000`)
- **Location:** Lajpat Nagar Hub

---

## Quick Demo Wage-Theft Follow-Up (For Screen 3: `WageLedger`)
1. Tap **Start daily wage log** right after sealing Script 1 (`₹700/day`).
2. Tap **`₹200 कम / ₹200 less`** (`₹500`) and confirm with your **4-digit PIN**.
3. The crimson **मजदूरी चोरी अलर्ट / Wage Theft Alert** (`₹200 short`) triggers immediately with its gentle warning chime.
4. Tap **एक टैप में दावा करें / File claim in 1 tap** → **ClaimRouter** drafts the bilingual complaint and exports the PDF dossier stamped with the contract's SHA-256 hash.
5. Between judge demos, open **Settings (gear icon) → "Delete My Data / मेरा डेटा हटाएँ"** to wipe both local IndexedDB and Supabase cloud records cleanly.
