import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Fingerprint,
  Landmark,
  Lock,
  Mic,
  ShieldCheck,
  Smartphone,
  Volume2,
} from 'lucide-react';
import Header from '../../components/Header';
import PinPad from '../../components/PinPad';
import { Button, Card, Pill } from '../../components/ui';
import { useVoice } from '../../hooks/useVoice';
import { L } from '../../components/lib/i18n';
import { hasPublicAsset } from '../../components/lib/mediaAssets';
import { generatePinSalt, hashPin } from '../../services/cryptoProof';
import { sanitizePhone } from '../../services/sanitize';
import { playProofSealed, playTap } from '../../services/soundFx';
import { FONT_SCALES } from '../../services/a11yPrefs';

const DEMO_OTP = '1234';
const DEMO_PHONE = '9876543210';

/**
 * Onboarding Page 1 + Auth Steps:
 * Official citizen portal top shell, non-cropped 3-worker hero card, high-contrast
 * Hindi/English cards, anchored Civic Blue Continue CTA, and phone/PIN/OTP security.
 */
export default function OnboardingAuth({
  lang,
  setLang,
  fontScale = FONT_SCALES.md,
  onFontScale,
  highContrast = false,
  onToggleContrast,
  onAuthed,
}) {
  const { speak } = useVoice();
  const [screen, setScreen] = useState('lang');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [otp, setOtp] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [workersErr, setWorkersErr] = useState(() => !hasPublicAsset('onboarding-workers.png'));
  const spokenOnce = useRef('');

  const say = useCallback(
    (key, text) => {
      if (!text || spokenOnce.current === key) return;
      spokenOnce.current = key;
      speak(text, lang);
    },
    [lang, speak]
  );

  useEffect(() => {
    if (screen === 'lang') {
      say('welcome', L(lang, 'कवचकोष में आपका स्वागत है। अपनी भाषा चुनें।', 'Welcome to KavachKosh. Choose your language.'));
    }
    if (screen === 'phone') {
      say('phone', L(lang, 'अपना दस अंकों का मोबाइल नंबर डालें।', 'Enter your ten digit mobile number.'));
    }
    if (screen === 'pin') {
      say('pin', L(lang, 'चार अंकों का गुप्त पिन डालें।', 'Enter your four digit secret PIN.'));
    }
    if (screen === 'otp') {
      say('otp', L(lang, 'डेमो ओटीपी एक दो तीन चार है।', 'The demo OTP is one two three four.'));
    }
  }, [screen, lang, say]);

  const selectLanguage = (next) => {
    playTap();
    setLang(next);
    spokenOnce.current = '';
    speak(
      next === 'hi-IN'
        ? 'हिन्दी चुनी गई। आगे बढ़ने के लिए नीचे नीला बटन दबाएं।'
        : 'English selected. Tap Continue below to proceed.',
      next
    );
  };

  const submitPhone = () => {
    playTap();
    const cleanPhone = sanitizePhone(phone);
    if (cleanPhone.length !== 10) {
      setNotice(L(lang, '10 अंकों का नंबर डालें।', 'Enter a 10 digit number.'));
      return;
    }
    setPhone(cleanPhone);
    setNotice('');
    setScreen('pin');
  };

  const submitPin = () => {
    playTap();
    if (pin.length !== 4) {
      setNotice(L(lang, '4 अंकों का पिन डालें।', 'Enter a 4 digit PIN.'));
      return;
    }
    setNotice('');
    setScreen('otp');
  };

  const submitOtp = async () => {
    if (otp !== DEMO_OTP) {
      setNotice(L(lang, 'गलत ओटीपी। डेमो ओटीपी 1234 है।', 'Wrong OTP. The demo OTP is 1234.'));
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const salt = generatePinSalt();
      const pinHash = await hashPin(pin, salt);
      playProofSealed();
      speak(L(lang, 'खाता खुल गया।', 'Account unlocked.'), lang);
      onAuthed?.({
        phone,
        preferred_language: lang,
        name: '',
        pin_hash: pinHash,
        pin_salt: salt,
      });
    } catch {
      setNotice(
        L(
          lang,
          'पिन सुरक्षित करने में समस्या आई। फिर से कोशिश करें।',
          'Could not secure your PIN. Please try again.'
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const tryFingerprint = async () => {
    setBusy(true);
    setNotice('');
    try {
      const available =
        typeof window !== 'undefined' &&
        window.PublicKeyCredential &&
        (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.());
      if (!available) throw new Error('no_platform_authenticator');

      const challenge = crypto.getRandomValues(new Uint8Array(32));
      await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'KavachKosh', id: window.location.hostname },
          user: {
            id: crypto.getRandomValues(new Uint8Array(16)),
            name: phone || 'worker',
            displayName: L(lang, 'श्रमिक', 'Worker'),
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 60000,
        },
      });
      playProofSealed();
      speak(L(lang, 'फिंगरप्रिंट सत्यापित।', 'Fingerprint verified.'), lang);
      onAuthed?.({ phone, preferred_language: lang, name: '' });
    } catch {
      setNotice(
        L(
          lang,
          'फिंगरप्रिंट नहीं मिला — 4 अंकों का पिन डालें।',
          'Fingerprint unavailable — enter your 4 digit PIN.'
        )
      );
      setScreen('pin');
    } finally {
      setBusy(false);
    }
  };

  if (screen === 'lang') {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header
          variant="onboarding"
          lang={lang}
          onSelectLang={setLang}
          onToggleLang={() => setLang(lang === 'hi-IN' ? 'en-IN' : 'hi-IN')}
          fontScale={fontScale}
          onFontScale={onFontScale}
          highContrast={highContrast}
          onToggleContrast={onToggleContrast}
        />

        <div className="flex flex-1 flex-col justify-between gap-3 px-4 pb-4 pt-3">
          {/* Civic Hero Card */}
          <Card className="p-3.5">
            {!workersErr ? (
              <div className="overflow-hidden rounded-xl bg-[#FDF6EE] ring-1 ring-[#EFE2D2]">
                <img
                  src="/assets/onboarding-workers.png"
                  alt={L(lang, 'सुरक्षित भारतीय श्रमिक', 'Protected Indian workers')}
                  onError={() => setWorkersErr(true)}
                  className="block aspect-[16/9] w-full object-contain object-center"
                />
              </div>
            ) : null}

            <div className="mt-3 text-center">
              <h1 className="text-[18px] font-extrabold leading-snug text-civic-deep">
                आपकी आवाज़, आपका अधिकार
              </h1>
              <p className="text-[13.5px] font-medium text-ink-soft">Your Voice, Your Rights</p>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              <span className="kk-pill inline-flex items-center gap-1 rounded-full border border-saffron/20 bg-saffron-tint px-2.5 py-1 text-[11px] font-semibold text-saffron-deep">
                <Mic size={12} strokeWidth={2.3} />
                Voice Proof
              </span>
              <span className="kk-pill inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/30 bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#92400E]">
                <BookOpen size={12} strokeWidth={2.3} />
                Wage Log
              </span>
              <span className="kk-pill inline-flex items-center gap-1 rounded-full border border-civic/20 bg-civic-soft px-2.5 py-1 text-[11px] font-semibold text-civic">
                <Landmark size={12} strokeWidth={2.3} />
                Govt Schemes
              </span>
            </div>
          </Card>

          {/* Language Selection */}
          <div>
            <h2 className="text-[14.5px] font-bold text-ink">
              अपनी भाषा चुनें / Choose your language
            </h2>

            <div className="mt-2 flex flex-col gap-2">
              {[
                {
                  code: 'hi-IN',
                  title: 'हिन्दी (Hindi)',
                  sub: 'बोलकर मार्गदर्शन · Voice Guided',
                  speakerTone: 'saffron',
                },
                {
                  code: 'en-IN',
                  title: 'English (अंग्रेज़ी)',
                  sub: 'Voice & simple text guide',
                  speakerTone: 'civic',
                },
              ].map((option) => {
                const active = lang === option.code;
                const isSaffronSpeaker = option.speakerTone === 'saffron';
                return (
                  <button
                    key={option.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectLanguage(option.code)}
                    className={`kk-tap kk-surface flex min-h-14 w-full items-center gap-3 rounded-card bg-white px-3.5 py-2.5 text-left ${
                      active
                        ? 'border-2 border-saffron bg-saffron-tint/40 shadow-card'
                        : 'border border-line hover:bg-white/80'
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white ${
                        isSaffronSpeaker ? 'bg-saffron' : 'bg-civic'
                      }`}
                    >
                      <Volume2 size={20} strokeWidth={2.3} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold leading-snug text-ink">
                        {option.title}
                      </span>
                      <span
                        className={`block truncate text-[12px] font-medium ${
                          active ? 'text-saffron-deep' : 'text-ink-soft'
                        }`}
                      >
                        {option.sub}
                      </span>
                    </span>

                    {active ? (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-proof text-white">
                        <Check size={15} strokeWidth={3} />
                      </span>
                    ) : (
                      <ArrowRight size={18} className="shrink-0 text-ink-soft" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Anchored Bottom Action + Trust Footer */}
          <div className="pt-0.5">
            <Button
              tone="civic"
              size="md"
              iconRight={ArrowRight}
              onClick={() => {
                playTap();
                setScreen('phone');
              }}
            >
              आगे बढ़ें · Continue
            </Button>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11.5px] font-medium text-ink-soft">
              <span className="inline-flex items-center gap-1">
                <Check size={13} strokeWidth={2.8} className="text-proof" />
                100% Free
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Check size={13} strokeWidth={2.8} className="text-proof" />
                Works Offline
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Check size={13} strokeWidth={2.8} className="text-proof" />
                Voice Guided
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stepIndex = screen === 'phone' ? 1 : screen === 'pin' ? 2 : 3;

  return (
    <div key={screen} className="kk-tab-enter flex min-h-screen flex-col bg-canvas">
      <Header
        variant="onboarding"
        lang={lang}
        onSelectLang={setLang}
        onToggleLang={() => setLang(lang === 'hi-IN' ? 'en-IN' : 'hi-IN')}
        fontScale={fontScale}
        onFontScale={onFontScale}
        highContrast={highContrast}
        onToggleContrast={onToggleContrast}
      />

      <div className="flex flex-1 flex-col px-4 pb-5 pt-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setNotice('');
              if (screen === 'phone') setScreen('lang');
              if (screen === 'pin') setScreen('phone');
              if (screen === 'otp') setScreen('pin');
            }}
            className="kk-tap kk-surface flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-ink"
            aria-label={L(lang, 'पीछे', 'Back')}
          >
            <ArrowLeft size={20} strokeWidth={2.4} />
          </button>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((step) => (
              <span
                key={step}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  step === stepIndex ? 'w-7 bg-civic' : step < stepIndex ? 'w-4 bg-proof' : 'w-4 bg-line'
                }`}
              />
            ))}
          </div>

          <Pill tone="emerald">
            <ShieldCheck size={12} strokeWidth={2.8} />
            {L(lang, 'सुरक्षित', 'Secure')}
          </Pill>
        </div>

        <h1 className="mt-5 text-[22px] font-bold leading-tight text-civic-deep">
          {screen === 'phone'
            ? L(lang, 'मोबाइल नंबर', 'Mobile Number')
            : screen === 'pin'
              ? L(lang, '4 अंकों का पिन', '4-Digit PIN')
              : L(lang, 'ओटीपी जाँच', 'OTP Verification')}
        </h1>
        <p className="mt-1 text-[13.5px] font-medium text-ink-soft">
          {screen === 'phone'
            ? L(lang, 'इसी नंबर पर आपका हिसाब सुरक्षित रहेगा।', 'Your wage record stays linked to this number.')
            : screen === 'pin'
              ? L(lang, 'हर भुगतान पिन से पक्का होगा।', 'Every payment is confirmed with this PIN.')
              : L(lang, 'डेमो ओटीपी 1234 है।', 'The demo OTP is 1234.')}
        </p>

        <div className="mt-4">
          {screen === 'phone' ? (
            <Card>
              <label htmlFor="kk-phone" className="text-[12px] font-bold uppercase tracking-wide text-ink-soft">
                {L(lang, 'मोबाइल नंबर', 'Mobile Number')}
              </label>
              <div className="kk-field-box mt-2 flex items-center gap-2 rounded-xl border border-line bg-white px-3 focus-within:border-civic focus-within:ring-2 focus-within:ring-civic/20">
                <span className="text-base font-bold text-ink-soft">+91</span>
                <input
                  id="kk-phone"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="98765 43210"
                  value={phone}
                  maxLength={10}
                  onChange={(event) => {
                    setPhone(sanitizePhone(event.target.value));
                    setNotice('');
                  }}
                  className="h-14 w-full bg-transparent text-[22px] font-bold tracking-[0.06em] text-ink outline-none placeholder:font-semibold placeholder:text-ink/25"
                />
                <Smartphone size={20} className="text-ink-soft" />
              </div>
              <button
                type="button"
                onClick={() => setPhone(DEMO_PHONE)}
                className="kk-tap mt-1.5 inline-flex min-h-11 items-center px-1 text-[12.5px] font-bold text-civic underline decoration-dotted"
              >
                {L(lang, 'डेमो नंबर भरें (9876543210)', 'Fill demo number (9876543210)')}
              </button>
            </Card>
          ) : null}

          {screen === 'pin' ? (
            <Card>
              <div className="mb-3 flex items-center gap-2 text-ink-soft">
                <Lock size={16} strokeWidth={2.5} className="text-civic" />
                <span className="text-xs font-bold uppercase tracking-wide">
                  {L(lang, 'पिन डालें', 'Enter PIN')}
                </span>
              </div>
              <PinPad value={pin} onChange={(next) => { setPin(next); setNotice(''); }} lang={lang} />
            </Card>
          ) : null}

          {screen === 'otp' ? (
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                  {L(lang, '2-चरण जाँच', '2-Step Check')}
                </span>
                <Pill tone="saffron">OTP 1234</Pill>
              </div>
              <PinPad value={otp} onChange={(next) => { setOtp(next); setNotice(''); }} lang={lang} />
            </Card>
          ) : null}
        </div>

        {notice ? (
          <p className="mt-3 rounded-xl border border-alert/25 bg-alert-tint px-3 py-2 text-[13px] font-bold text-alert">
            {notice}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          <Button
            tone="civic"
            size="md"
            iconRight={ArrowRight}
            onClick={
              screen === 'phone' ? submitPhone : screen === 'pin' ? submitPin : submitOtp
            }
            disabled={
              busy ||
              (screen === 'phone' && phone.length !== 10) ||
              (screen === 'pin' && pin.length !== 4) ||
              (screen === 'otp' && otp.length !== 4)
            }
          >
            {screen === 'otp'
              ? L(lang, 'खाता खोलें', 'Unlock Account')
              : L(lang, 'आगे बढ़ें', 'Continue')}
          </Button>

          <button
            type="button"
            data-kk-outline="true"
            onClick={tryFingerprint}
            disabled={busy}
            className="kk-tap kk-surface mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white text-[14.5px] font-bold text-ink disabled:opacity-50"
          >
            <Fingerprint size={20} strokeWidth={2.3} className="text-civic" />
            {L(lang, 'फिंगरप्रिंट से खोलें', 'Unlock with Fingerprint')}
          </button>

          <p className="mt-2.5 text-center text-[11.5px] font-medium leading-snug text-ink-soft">
            {L(
              lang,
              'फिंगरप्रिंट न चले तो पिन हमेशा काम करेगा।',
              'If fingerprint is unavailable, your PIN always works.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
