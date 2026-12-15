import { useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  Languages,
  Lock,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { L, maskPhone } from './lib/i18n';
import { Button, Sheet } from './ui';
import { isSoundEnabled, playTap, toggleSoundEnabled } from '../services/soundFx';

/**
 * Top bar: official logo, language switch, live AI + Supabase cloud badge,
 * and a Settings & Privacy sheet with Sound FX toggle, discreet exhibition helper,
 * and full local + cloud data wipe.
 */
export default function Header({
  lang = 'hi-IN',
  onToggleLang,
  aiMode = 'demo',
  cloudSynced = false,
  cloudConfigured = false,
  worker,
  onSyncNow,
  onRunSampleContract,
  onDeleteAllData,
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [logoErr, setLogoErr] = useState(false);

  const live = aiMode === 'live';
  const statusLabel =
    live && cloudSynced
      ? L(lang, 'लाइव AI · क्लाउड सिंक', 'Live AI · Cloud Synced')
      : live
        ? L(lang, 'लाइव AI', 'Live AI')
        : aiMode === 'checking'
          ? L(lang, 'जाँच…', 'Checking')
          : cloudSynced
            ? L(lang, 'ऑफ़लाइन AI · क्लाउड सिंक', 'Offline AI · Cloud Synced')
            : L(lang, 'ऑफ़लाइन डेमो', 'Offline Demo');

  const closeSettings = () => {
    if (deleting) return;
    playTap();
    setSettingsOpen(false);
    setConfirmDelete(false);
  };

  const handleToggleSound = () => {
    const next = toggleSoundEnabled();
    setSoundOn(next);
    if (next) playTap();
  };

  const handleSyncNow = async () => {
    if (syncing || !onSyncNow) return;
    playTap();
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setSyncing(false);
    }
  };

  const handleSampleDemo = () => {
    playTap();
    setSettingsOpen(false);
    setConfirmDelete(false);
    onRunSampleContract?.();
  };

  const handleConfirmDelete = async () => {
    if (deleting) return;
    playTap();
    setDeleting(true);
    try {
      await onDeleteAllData?.();
      setConfirmDelete(false);
      setSettingsOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-ink text-white shadow-card">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-white/25">
              {!logoErr ? (
                <img
                  src="/assets/kavachkosh-logo.png"
                  alt="KavachKosh"
                  onError={() => setLogoErr(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ShieldCheck size={20} strokeWidth={2.5} className="text-ink" />
              )}
            </span>
            <div className="min-w-0 leading-none">
              <div className="kk-display truncate text-[16px] font-bold tracking-tight">
                {L(lang, 'कवचकोष', 'KavachKosh')}
              </div>
              <div className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-white/75">
                {L(lang, 'मजदूरी सुरक्षा', 'Wage Shield')}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playTap();
                onToggleLang?.();
              }}
              aria-label={L(lang, 'भाषा बदलें', 'Switch language')}
              className="kk-tap flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-ink-deep/90 p-1 ring-1 ring-white/20"
            >
              <Languages size={13} className="ml-1.5 text-white/75" strokeWidth={2.5} />
              <span
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${
                  lang === 'hi-IN' ? 'bg-saffron text-white' : 'text-white/75'
                }`}
              >
                हिं
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${
                  lang !== 'hi-IN' ? 'bg-saffron text-white' : 'text-white/75'
                }`}
              >
                EN
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTap();
                setConfirmDelete(false);
                setSettingsOpen(true);
              }}
              aria-label={L(lang, 'सेटिंग्स और डेटा हटाएँ', 'Settings and privacy')}
              title={L(lang, 'सेटिंग्स', 'Settings')}
              className="kk-tap flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-deep/75 text-white ring-1 ring-white/20"
            >
              <Settings size={18} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 bg-ink-deep px-4 py-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              live
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-300/40'
                : 'bg-white/10 text-amber-100 ring-1 ring-white/15'
            }`}
            title={L(lang, 'AI और क्लाउड स्थिति', 'AI & cloud status')}
          >
            {live ? <Wifi size={11} strokeWidth={3} /> : <WifiOff size={11} strokeWidth={3} />}
            <span className="relative flex h-1.5 w-1.5">
              <span
                className={`absolute inline-flex h-full w-full rounded-full ${
                  live ? 'animate-ping bg-emerald-300' : 'bg-amber-300'
                }`}
              />
              <span
                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                  live ? 'bg-emerald-300' : 'bg-amber-300'
                }`}
              />
            </span>
            {statusLabel}
          </span>

          <span className="inline-flex items-center gap-1 truncate rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/85 ring-1 ring-white/15">
            {worker?.phone
              ? `+91 ${maskPhone(worker.phone)}`
              : L(lang, 'मेहनत का सबूत', 'Proof of work')}
          </span>
        </div>
      </header>

      <Sheet
        open={settingsOpen}
        onClose={closeSettings}
        lang={lang}
        title={L(lang, 'सेटिंग्स और गोपनीयता', 'Settings & Privacy')}
      >
        <div className="space-y-3">
          {/* Sound Effects On/Off Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-saffron-tint text-saffron-deep">
                {soundOn ? <Volume2 size={19} strokeWidth={2.4} /> : <VolumeX size={19} strokeWidth={2.4} />}
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-extrabold text-ink">
                  {L(lang, 'बटन और अलर्ट ध्वनि', 'Sound Effects')}
                </div>
                <div className="text-[11.5px] font-semibold text-ink-soft">
                  {soundOn
                    ? L(lang, 'चालू (टैप व सबूत की आवाज़)', 'On (tactile taps & seal chimes)')
                    : L(lang, 'बंद', 'Muted')}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundOn}
              aria-label={L(lang, 'ध्वनि चालू या बंद करें', 'Toggle sound effects')}
              onClick={handleToggleSound}
              className={`kk-tap relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${
                soundOn ? 'bg-proof' : 'bg-ink/20'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                  soundOn ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Cloud & Privacy Info */}
          <div className="rounded-2xl bg-white p-3.5 ring-1 ring-line">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-ink-soft">
                <Lock size={14} strokeWidth={2.5} className="text-proof" />
                {L(lang, 'डेटा सुरक्षा और सिंक', 'Device & Cloud Sync')}
              </div>
              {cloudConfigured ? (
                <button
                  type="button"
                  onClick={handleSyncNow}
                  disabled={syncing}
                  className="kk-tap inline-flex items-center gap-1 rounded-full bg-proof-tint px-2.5 py-1 text-[11px] font-bold text-proof-deep"
                >
                  <RefreshCw size={12} className={syncing ? 'kk-spin' : ''} />
                  {syncing ? L(lang, 'सिंक…', 'Syncing…') : L(lang, 'अभी सिंक करें', 'Sync now')}
                </button>
              ) : null}
            </div>
            <p className="mt-1.5 text-[13px] font-semibold leading-snug text-ink">
              {cloudSynced
                ? L(
                    lang,
                    'पिन SHA-256 से सुरक्षित है और आपका रिकॉर्ड फ़ोन व Supabase क्लाउड दोनों में सुरक्षित है।',
                    'PIN is protected with SHA-256, and records sync safely between this device and Supabase cloud.'
                  )
                : L(
                    lang,
                    'आपका पिन SHA-256 से सुरक्षित है और आपके समझौते व हिसाब इसी फ़ोन में सेव रहते हैं।',
                    'Your PIN is protected with SHA-256 hashing, and your contracts and wage logs stay on this device.'
                  )}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-ink-soft">
              <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-0.5 ring-1 ring-line">
                <Cloud size={12} />
                {cloudSynced ? L(lang, 'क्लाउड जुड़ा है', 'Cloud connected') : L(lang, 'लोकल मोड', 'Local-only')}
              </span>
              {worker?.phone ? (
                <span>
                  {L(lang, 'खाता', 'Account')}: +91 {maskPhone(worker.phone)}
                </span>
              ) : null}
            </div>
          </div>

          {/* Discreet Offline / Exhibition Helper */}
          {onRunSampleContract ? (
            <button
              type="button"
              onClick={handleSampleDemo}
              className="kk-tap flex min-h-11 w-full items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 text-left text-[12.5px] font-bold text-ink-soft ring-1 ring-line"
            >
              <span className="flex items-center gap-2">
                <Sparkles size={15} className="text-saffron-deep" />
                {L(lang, 'ऑफ़लाइन / बिना माइक डेमो ऑडियो चलाएं', 'Run offline sample contract audio')}
              </span>
              <span className="rounded-full bg-canvas px-2 py-0.5 text-[10px] font-extrabold uppercase text-ink-soft ring-1 ring-line">
                {L(lang, 'सहायक', 'Helper')}
              </span>
            </button>
          ) : null}

          {/* Delete My Data */}
          {!confirmDelete ? (
            <Button
              tone="danger"
              icon={Trash2}
              onClick={() => {
                playTap();
                setConfirmDelete(true);
              }}
            >
              {L(lang, 'मेरा डेटा हटाएँ / Delete My Data', 'Delete My Data / मेरा डेटा हटाएँ')}
            </Button>
          ) : (
            <div className="rounded-2xl bg-alert-tint p-3.5 ring-1 ring-alert/30">
              <div className="flex items-start gap-2 text-alert">
                <AlertTriangle size={18} strokeWidth={2.6} className="mt-0.5 shrink-0" />
                <div>
                  <p className="text-[13px] font-extrabold leading-snug">
                    {L(
                      lang,
                      'क्या आप वाकई सारा स्थानीय और क्लाउड डेटा हटाना चाहते हैं?',
                      'Permanently delete all local and cloud data?'
                    )}
                  </p>
                  <p className="mt-1 text-[12px] font-semibold leading-snug text-red-800/90">
                    {L(
                      lang,
                      'सभी रिकॉर्ड किए गए समझौते, मजदूरी का हिसाब, दावे और लॉगिन सत्र हमेशा के लिए मिट जाएंगे।',
                      'All recorded contracts, wage logs, drafted claims, and your login session will be erased.'
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex gap-2">
                <Button
                  tone="quiet"
                  size="sm"
                  onClick={() => {
                    playTap();
                    setConfirmDelete(false);
                  }}
                  disabled={deleting}
                >
                  {L(lang, 'रद्द करें', 'Cancel')}
                </Button>
                <Button
                  tone="danger"
                  size="sm"
                  icon={Trash2}
                  loading={deleting}
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                >
                  {L(lang, 'हाँ, सब हटाएँ', 'Yes, erase all')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}
