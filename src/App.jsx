import { useCallback, useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import SplashScreen from './components/SplashScreen';
import OnboardingAuth from './pages/Auth/OnboardingAuth';
import ContractRecorder from './pages/ContractRecorder';
import WageLedger from './pages/Ledger/WageLedger';
import ClaimRouter from './pages/Claims/ClaimRouter';
import SubsidyMatcher from './pages/Subsidies/SubsidyMatcher';
import {
  clearAllLocalData,
  getClaimsLocal,
  getContractsLocal,
  getWageLogsLocal,
} from './db/localStore';
import { speak } from './hooks/useVoice';
import { L } from './components/lib/i18n';
import { isLiveGeminiReady, testGeminiConnection } from './ai/geminiService';
import {
  deleteCloudWorkerData,
  isSupabaseConfigured,
  registerWorkerCloud,
  syncOfflineData,
} from './services/supabaseClient';
import {
  applyA11yPrefs,
  getFontScale,
  isHighContrast,
  setFontScale as persistFontScale,
  setHighContrast as persistHighContrast,
} from './services/a11yPrefs';

const LANG_KEY = 'kavachkosh.lang';
const WORKER_KEY = 'kavachkosh.worker';

function readStored(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    if (value === null || value === undefined) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* private mode: the session still works, it just will not persist */
  }
}

function sanitizeWorkerProfile(profile) {
  if (!profile || typeof profile !== 'object') return null;
  const { pin: _discardedPlaintextPin, ...safeProfile } = profile;
  return safeProfile;
}

/**
 * KavachKosh DPI Public-App shell: holds language, GIGW accessibility state,
 * splash, live AI/cloud sync, and offline-first worker records.
 */
export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [lang, setLang] = useState(() => readStored(LANG_KEY) || 'hi-IN');
  const [fontScale, setFontScaleState] = useState(() => getFontScale());
  const [highContrast, setHighContrastState] = useState(() => isHighContrast());
  const [worker, setWorker] = useState(() => {
    const raw = readStored(WORKER_KEY);
    if (!raw) return null;
    try {
      return sanitizeWorkerProfile(JSON.parse(raw));
    } catch {
      return null;
    }
  });
  const [tab, setTab] = useState('record');
  const [contract, setContract] = useState(null);
  const [wageLogs, setWageLogs] = useState([]);
  const [aiMode, setAiMode] = useState(() => (isLiveGeminiReady() ? 'checking' : 'demo'));
  const [cloudSynced, setCloudSynced] = useState(false);
  const [pendingClaim, setPendingClaim] = useState(null);
  const [sampleTrigger, setSampleTrigger] = useState(0);

  const cloudConfigured = isSupabaseConfigured();

  useEffect(() => {
    applyA11yPrefs({ fontScale, highContrast, lang });
  }, [fontScale, highContrast, lang]);

  const handleFontScale = useCallback((nextScale) => {
    setFontScaleState(persistFontScale(nextScale));
  }, []);

  const handleToggleContrast = useCallback(() => {
    setHighContrastState((prev) => persistHighContrast(!prev));
  }, []);

  const runCloudSync = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setCloudSynced(false);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setCloudSynced(false);
      return;
    }
    try {
      const res = await syncOfflineData({ workerId: worker?.cloud_id || null });
      setCloudSynced(Boolean(res?.ok));
    } catch {
      setCloudSynced(false);
    }
  }, [worker?.cloud_id]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [contracts, logs] = await Promise.all([getContractsLocal(), getWageLogsLocal()]);
        if (!alive) return;
        if (contracts?.length) setContract(contracts[0]);
        if (logs?.length) setWageLogs(logs);
      } catch {
        /* first run or blocked storage — start empty */
      }

      if (isLiveGeminiReady()) {
        const check = await testGeminiConnection().catch(() => ({ ok: false }));
        if (alive) setAiMode(check.ok ? 'live' : 'demo');
      } else if (alive) {
        setAiMode('demo');
      }

      await runCloudSync();
    })();

    const onOnline = () => {
      runCloudSync();
    };
    const onOffline = () => {
      setCloudSynced(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      alive = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [runCloudSync]);

  const changeLang = useCallback((next) => {
    setLang(next);
    writeStored(LANG_KEY, next);
  }, []);

  const toggleLang = useCallback(() => {
    changeLang(lang === 'hi-IN' ? 'en-IN' : 'hi-IN');
  }, [lang, changeLang]);

  const handleAuthed = useCallback(
    (profile) => {
      const safe = sanitizeWorkerProfile(profile);
      setWorker(safe);
      writeStored(WORKER_KEY, JSON.stringify(safe));
      if (safe?.preferred_language) changeLang(safe.preferred_language);
      if (isSupabaseConfigured() && safe?.phone) {
        registerWorkerCloud(safe)
          .then((res) => {
            if (res?.ok) {
              setCloudSynced(true);
              if (res.data?.id) {
                setWorker((prev) => {
                  const next = prev ? { ...prev, cloud_id: res.data.id } : prev;
                  if (next) writeStored(WORKER_KEY, JSON.stringify(next));
                  return next;
                });
              }
            }
          })
          .catch(() => {});
      }
    },
    [changeLang]
  );

  const handleUpdateWorker = useCallback((nextProfile) => {
    const safe = sanitizeWorkerProfile(nextProfile);
    setWorker(safe);
    writeStored(WORKER_KEY, JSON.stringify(safe));
  }, []);

  const handleDeleteAllData = useCallback(async () => {
    let contractClientIds = [];
    let wageClientIds = [];
    let claimClientIds = [];
    let audioPaths = [];

    try {
      const [contracts, logs, claims] = await Promise.all([
        getContractsLocal(),
        getWageLogsLocal(),
        getClaimsLocal(),
      ]);
      contractClientIds = [...new Set([...contracts.map((c) => c.client_id), contract?.client_id].filter(Boolean))];
      audioPaths = [
        ...new Set(
          contracts
            .map((c) => c.audio_path || (c.audio_blob && c.client_id ? `contracts/${c.client_id}.webm` : null))
            .filter(Boolean)
        ),
      ];
      wageClientIds = [
        ...new Set([...logs.map((w) => w.client_id), ...wageLogs.map((w) => w.client_id)].filter(Boolean)),
      ];
      claimClientIds = claims.map((cl) => cl.client_id).filter(Boolean);
    } catch {
      /* proceed with local wipe even if read fails */
    }

    if (isSupabaseConfigured()) {
      await deleteCloudWorkerData({
        phone: worker?.phone || '',
        workerId: worker?.cloud_id || null,
        contractClientIds,
        wageClientIds,
        claimClientIds,
        audioPaths,
      }).catch(() => {});
    }

    await clearAllLocalData();
    speak(
      L(
        lang,
        'आपका सारा डेटा और क्लाउड रिकॉर्ड हटा दिया गया है।',
        'All your local and cloud data has been deleted.'
      ),
      lang
    );
    setWorker(null);
    setContract(null);
    setWageLogs([]);
    setPendingClaim(null);
    setCloudSynced(false);
    setTab('record');
  }, [lang, worker, contract, wageLogs]);

  const handleAddLog = useCallback((entry) => {
    const clientId =
      globalThis.crypto?.randomUUID != null
        ? `wage_${globalThis.crypto.randomUUID()}`
        : `wage_${Date.now()}`;
    setWageLogs((prev) => [
      { ...entry, client_id: entry.client_id || clientId, created_at: entry.created_at || new Date().toISOString() },
      ...prev,
    ]);
  }, []);

  const handleRunSampleContract = useCallback(() => {
    setTab('record');
    setSampleTrigger((count) => count + 1);
  }, []);

  const shortfall = useMemo(() => {
    const promised = wageLogs.reduce((sum, row) => sum + Number(row.expected_wage_inr || 0), 0);
    const paid = wageLogs.reduce((sum, row) => sum + Number(row.paid_wage_inr || 0), 0);
    return Math.max(0, promised - paid);
  }, [wageLogs]);

  const openClaim = useCallback((payload) => {
    setPendingClaim(payload || null);
    setTab('claims');
  }, []);

  const page = useMemo(() => {
    if (tab === 'ledger') {
      return (
        <WageLedger
          lang={lang}
          contract={contract}
          worker={worker}
          wageLogs={wageLogs}
          onAddLog={handleAddLog}
          onUpdateWorker={handleUpdateWorker}
          onFileClaim={openClaim}
          onGoRecord={() => setTab('record')}
          onSyncRequest={runCloudSync}
        />
      );
    }
    if (tab === 'claims') {
      return (
        <ClaimRouter
          lang={lang}
          contract={contract}
          worker={worker}
          pendingClaim={pendingClaim}
          onAiMode={setAiMode}
          onSyncRequest={runCloudSync}
        />
      );
    }
    if (tab === 'subsidies') {
      return (
        <SubsidyMatcher
          lang={lang}
          contract={contract}
          worker={worker}
          onAiMode={setAiMode}
        />
      );
    }
    return (
      <ContractRecorder
        lang={lang}
        contract={contract}
        onContract={setContract}
        onAiMode={setAiMode}
        onGoLedger={() => setTab('ledger')}
        onSyncRequest={runCloudSync}
        sampleTrigger={sampleTrigger}
      />
    );
  }, [
    tab,
    lang,
    contract,
    wageLogs,
    worker,
    pendingClaim,
    sampleTrigger,
    handleAddLog,
    handleUpdateWorker,
    openClaim,
    runCloudSync,
  ]);

  if (!worker) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col overflow-x-clip bg-canvas kk-phone-frame">
        {showSplash ? <SplashScreen lang={lang} onDone={() => setShowSplash(false)} /> : null}
        <OnboardingAuth
          lang={lang}
          setLang={changeLang}
          fontScale={fontScale}
          onFontScale={handleFontScale}
          highContrast={highContrast}
          onToggleContrast={handleToggleContrast}
          onAuthed={handleAuthed}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col overflow-x-clip bg-canvas kk-phone-frame">
      {showSplash ? <SplashScreen lang={lang} onDone={() => setShowSplash(false)} /> : null}
      <Header
        lang={lang}
        onSelectLang={changeLang}
        onToggleLang={toggleLang}
        fontScale={fontScale}
        onFontScale={handleFontScale}
        highContrast={highContrast}
        onToggleContrast={handleToggleContrast}
        aiMode={aiMode}
        cloudSynced={cloudSynced}
        cloudConfigured={cloudConfigured}
        worker={worker}
        onSyncNow={runCloudSync}
        onRunSampleContract={handleRunSampleContract}
        onReplaySplash={() => setShowSplash(true)}
        onDeleteAllData={handleDeleteAllData}
      />
      <main key={tab} className="min-w-0 flex-1 kk-tab-enter">
        {page}
      </main>
      <BottomNav tab={tab} onChange={setTab} lang={lang} alertCount={shortfall > 0 ? 1 : 0} />
    </div>
  );
}
