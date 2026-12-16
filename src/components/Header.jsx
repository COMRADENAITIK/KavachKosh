import { useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  Contrast,
  Lock,
  PlayCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { L, maskPhone } from './lib/i18n';
import { Button, Sheet } from './ui';
import { isSoundEnabled, playTap, toggleSoundEnabled } from '../services/soundFx';
import { FONT_SCALES } from '../services/a11yPrefs';

/**
 * Official GIGW 3.0 Accessibility Utility Strip + 3px Tricolor Accent + Clean White Header.
 * Shared across authenticated screens (`variant="app"`) and Onboarding (`variant="onboarding"`).
 */
export default function Header({
  lang = 'hi-IN',
  onSelectLang,
  onToggleLang,
  fontScale = FONT_SCALES.md,
  onFontScale,
  highContrast = false,
  onToggleContrast,
  aiMode = 'demo',
  cloudSynced = false,
  cloudConfigured = false,
  worker,
  onSyncNow,
  onRunSampleContract,
  onReplaySplash,
  onDeleteAllData,
  variant = 'app',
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
      ? L(lang, 'लाइव AI · सिंक', 'Live AI · Synced')
      : live
        ? L(lang, 'लाइव AI', 'Live AI')
        : aiMode === 'checking'
          ? L(lang, 'जाँच…', 'Checking')
          : cloudSynced
            ? L(lang, 'ऑफ़लाइन · सिंक', 'Offline · Synced')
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

  const handleReplaySplash = () => {
    playTap();
    setSettingsOpen(false);
    setConfirmDelete(false);
    onReplaySplash?.();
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

  const setLanguage = (next) => {
    if (next === lang) return;
    playTap();
    if (onSelectLang) onSelectLang(next);
    else onToggleLang?.();
  };

  return (
    <>
      <div className="sticky top-0 z-30 w-full">
        {/* GIGW 3.0 Accessibility Utility Bar */}
        <div
          role="region"
          aria-label={L(lang, 'सुगम्यता और भाषा पट्टी', 'Accessibility and language controls')}
          className="kk-utility-bar flex min-h-9 items-center justify-between gap-2 bg-civic-deep px-3 py-1 text-[12px] text-white"
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                playTap();
                onToggleContrast?.();
              }}
              aria-pressed={highContrast}
              aria-label={L(lang, 'उच्च कॉन्ट्रास्ट मोड बदलें', 'Toggle high contrast mode')}
              title={L(lang, 'उच्च कॉन्ट्रास्ट', 'High Contrast')}
              className={`kk-tap inline-flex min-h-7 min-w-7 items-center justify-center rounded px-1.5 font-bold ${
                highContrast ? 'bg-white text-civic-deep' : 'text-white/95 hover:bg-white/15'
              }`}
            >
              <Contrast size={14} strokeWidth={2.3} />
            </button>

            <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-white/25" />

            {[
              { key: 'sm', label: 'A-', val: FONT_SCALES.sm, aria: L(lang, 'छोटा फ़ॉन्ट (90%)', 'Smaller text (90%)') },
              { key: 'md', label: 'A', val: FONT_SCALES.md, aria: L(lang, 'सामान्य फ़ॉन्ट (100%)', 'Normal text (100%)') },
              { key: 'lg', label: 'A+', val: FONT_SCALES.lg, aria: L(lang, 'बड़ा फ़ॉन्ट (115%)', 'Larger text (115%)') },
            ].map((item) => {
              const active = fontScale === item.val;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    playTap();
                    onFontScale?.(item.val);
                  }}
                  aria-pressed={active}
                  aria-label={item.aria}
                  className={`kk-tap inline-flex min-h-7 min-w-7 items-center justify-center rounded px-1.5 text-[12px] font-bold ${
                    active
                      ? 'bg-white/20 text-white underline decoration-2 underline-offset-2'
                      : 'text-white/85 hover:bg-white/15'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label={L(lang, 'भाषा चुनें', 'Choose language')}
            className="flex shrink-0 items-center gap-1 text-[12px]"
          >
            <button
              type="button"
              onClick={() => setLanguage('hi-IN')}
              aria-pressed={lang === 'hi-IN'}
              className={`kk-tap min-h-7 rounded px-2 font-semibold ${
                lang === 'hi-IN'
                  ? 'bg-white/20 text-white underline decoration-2 underline-offset-2'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              हिन्दी
            </button>
            <span aria-hidden="true" className="text-white/40">|</span>
            <button
              type="button"
              onClick={() => setLanguage('en-IN')}
              aria-pressed={lang !== 'hi-IN'}
              className={`kk-tap min-h-7 rounded px-2 font-semibold ${
                lang !== 'hi-IN'
                  ? 'bg-white/20 text-white underline decoration-2 underline-offset-2'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* 3px Official Indian Tricolor Accent */}
        <div className="kk-tricolor" aria-hidden="true">
          <span className="bg-[#FF9933]" />
          <span className="bg-white" />
          <span className="bg-[#138808]" />
        </div>

        {/* Pure-White Official Citizen Header */}
        <header className="kk-app-header border-b border-line bg-white px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white p-0.5">
                {!logoErr ? (
                  <img
                    src="/assets/kavachkosh-logo.png"
                    alt="KavachKosh"
                    onError={() => setLogoErr(true)}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <ShieldCheck size={20} strokeWidth={2.4} className="text-civic" />
                )}
              </span>

              {variant === 'onboarding' ? (
                <div className="min-w-0 leading-tight">
                  <div className="kk-display truncate text-[18px] font-bold tracking-tight text-civic-deep">
                    {L(lang, 'कवचकोष', 'KavachKosh')}
                  </div>
                  <div className="truncate text-[10.5px] font-semibold tracking-wide text-ink-soft">
                    KAVACHKOSH · Worker Rights &amp; Welfare Portal
                  </div>
                </div>
              ) : (
                <div className="min-w-0 leading-tight">
                  <div className="kk-display truncate text-[16.5px] font-bold tracking-tight text-civic-deep">
                    {L(lang, 'कवचकोष', 'KavachKosh')}
                  </div>
                  <div className="text-[11px] font-medium tracking-tight text-ink-soft whitespace-nowrap">
                    {L(lang, 'श्रमिक अधिकार एवं कल्याण', 'Worker Rights & Welfare')}
                  </div>
                </div>
              )}
            </div>

            {variant === 'app' ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  title={L(lang, 'AI और क्लाउड स्थिति', 'AI & cloud status')}
                  className={`kk-pill inline-flex min-h-7 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                    live
                      ? 'border-proof/25 bg-proof-tint text-proof'
                      : 'border-saffron/30 bg-saffron-tint text-saffron-deep'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-proof' : 'bg-saffron'}`}
                  />
                  {statusLabel}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setConfirmDelete(false);
                    setSettingsOpen(true);
                  }}
                  aria-label={L(lang, 'सेटिंग्स और डेटा हटाएँ', 'Settings and privacy')}
                  title={L(lang, 'सेटिंग्स', 'Settings')}
                  className="kk-tap flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink-soft hover:bg-canvas"
                >
                  <Settings size={19} strokeWidth={2.1} />
                </button>
              </div>
            ) : null}
          </div>
        </header>
      </div>

      {variant === 'app' ? (
        <Sheet
          open={settingsOpen}
          onClose={closeSettings}
          lang={lang}
          title={L(lang, 'सेटिंग्स और गोपनीयता', 'Settings & Privacy')}
        >
          <div className="space-y-3">
            {/* Sound Effects On/Off Toggle */}
            <div className="kk-surface flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-saffron-tint text-saffron">
                  {soundOn ? <Volume2 size={19} strokeWidth={2.3} /> : <VolumeX size={19} strokeWidth={2.3} />}
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-ink">
                    {L(lang, 'बटन और अलर्ट ध्वनि', 'Sound Effects')}
                  </div>
                  <div className="text-[11.5px] font-medium text-ink-soft">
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
            <div className="kk-surface rounded-xl border border-line bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-civic-deep">
                  <Lock size={14} strokeWidth={2.4} className="text-proof" />
                  {L(lang, 'डेटा सुरक्षा और सिंक', 'Device & Cloud Sync')}
                </div>
                {cloudConfigured ? (
                  <button
                    type="button"
                    onClick={handleSyncNow}
                    disabled={syncing}
                    className="kk-tap inline-flex min-h-8 items-center gap-1 rounded-full bg-proof-tint px-2.5 py-1 text-[11px] font-bold text-proof"
                  >
                    <RefreshCw size={12} className={syncing ? 'kk-spin' : ''} />
                    {syncing ? L(lang, 'सिंक…', 'Syncing…') : L(lang, 'अभी सिंक करें', 'Sync now')}
                  </button>
                ) : null}
              </div>
              <p className="mt-1.5 text-[13px] font-medium leading-snug text-ink">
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
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-ink-soft">
                <span className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2.5 py-0.5">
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

            {/* Replay Intro Animation */}
            {onReplaySplash ? (
              <button
                type="button"
                onClick={handleReplaySplash}
                className="kk-tap kk-surface flex min-h-12 w-full items-center justify-between rounded-xl border border-line bg-white px-3.5 py-2.5 text-left text-[12.5px] font-bold text-ink"
              >
                <span className="flex items-center gap-2">
                  <PlayCircle size={15} className="text-civic" />
                  {L(lang, 'इंट्रो एनीमेशन फिर देखें', 'Replay Intro Animation')}
                </span>
                <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[10px] font-bold uppercase text-ink-soft">
                  {L(lang, 'वीडियो', 'Intro')}
                </span>
              </button>
            ) : null}

            {/* Discreet Offline / Exhibition Helper */}
            {onRunSampleContract ? (
              <button
                type="button"
                onClick={handleSampleDemo}
                className="kk-tap kk-surface flex min-h-12 w-full items-center justify-between rounded-xl border border-line bg-white px-3.5 py-2.5 text-left text-[12.5px] font-bold text-ink"
              >
                <span className="flex items-center gap-2">
                  <Sparkles size={15} className="text-saffron" />
                  {L(lang, 'ऑफ़लाइन / बिना माइक डेमो ऑडियो चलाएं', 'Run offline sample contract audio')}
                </span>
                <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[10px] font-bold uppercase text-ink-soft">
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
              <div className="rounded-xl border border-alert/35 bg-alert-tint p-3.5">
                <div className="flex items-start gap-2 text-alert">
                  <AlertTriangle size={18} strokeWidth={2.5} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[13px] font-bold leading-snug">
                      {L(
                        lang,
                        'क्या आप वाकई सारा स्थानीय और क्लाउड डेटा हटाना चाहते हैं?',
                        'Permanently delete all local and cloud data?'
                      )}
                    </p>
                    <p className="mt-1 text-[12px] font-medium leading-snug text-red-900">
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
      ) : null}
    </>
  );
}
