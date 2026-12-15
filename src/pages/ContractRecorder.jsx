import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  Copy,
  IndianRupee,
  MapPin,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import SpeakerButton from '../components/SpeakerButton';
import { Button, Card, Pill, Segmented, SectionHeading, SkeletonCard } from '../components/ui';
import { useVoice } from '../hooks/useVoice';
import { clock, inr, L, shortDate } from '../components/lib/i18n';
import { makeDemoContractAudio, pickAudioMimeType } from '../components/lib/media';
import { hasPublicAsset } from '../components/lib/mediaAssets';
import { extractVerbalContract } from '../ai/geminiService';
import { generateContractHash } from '../services/cryptoProof';
import { saveContractLocal } from '../db/localStore';
import { sanitizeText, sanitizeWageAmount } from '../services/sanitize';
import { playProofSealed, playRecordStart, playRecordStop, playTap } from '../services/soundFx';

const DEFAULT_WAVE = [0.35, 0.55, 0.85, 0.6, 0.95, 0.65, 0.8, 0.5, 0.35];

function readOptionalPosition() {
  if (typeof navigator === 'undefined' || !navigator.geolocation?.getCurrentPosition) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy_m: Math.round(pos.coords.accuracy || 0),
        }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 3500, maximumAge: 120000 }
    );
  });
}

/**
 * Screen 1 of the worker journey: record the verbal agreement, turn it into a
 * structured contract, and stamp it with a SHA-256 proof the contractor cannot
 * quietly edit later.
 */
export default function ContractRecorder({
  lang,
  contract,
  onContract,
  onAiMode,
  onGoLedger,
  onSyncRequest,
  sampleTrigger = 0,
}) {
  const { speak } = useVoice();
  const [mode, setMode] = useState('single');
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [voiceVideoErr, setVoiceVideoErr] = useState(() => !hasPublicAsset('voice-lock.mp4'));
  const [proofImgErr, setProofImgErr] = useState(() => !hasPublicAsset('voice-proof.png'));
  const [waveLevels, setWaveLevels] = useState(DEFAULT_WAVE);
  const [liveAnalyser, setLiveAnalyser] = useState(false);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const blobRef = useRef(null);
  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const gpsPromiseRef = useRef(null);
  const handledSampleRef = useRef(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine !== false);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  const stopWaveform = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close?.().catch?.(() => {});
      audioCtxRef.current = null;
    }
    setLiveAnalyser(false);
    setWaveLevels(DEFAULT_WAVE);
  }, []);

  const startWaveform = useCallback((stream) => {
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx || !stream) return;
    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      const data = new Uint8Array(analyser.frequencyBinCount);
      setLiveAnalyser(true);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const bars = Array.from({ length: 9 }, (_, i) => {
          const val = data[i % data.length] || 0;
          return Math.max(0.24, Math.min(1, val / 170));
        });
        setWaveLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      /* CSS animation fallback handles visual waveform cleanly */
    }
  }, []);

  useEffect(() => {
    if (!recording) return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      stopWaveform();
      streamRef.current?.getTracks?.().forEach((track) => track.stop());
      if (audioRef.current) audioRef.current.pause();
    };
  }, [stopWaveform]);

  const processAudio = useCallback(
    async (blob, source = 'microphone') => {
      setProcessing(true);
      setError('');
      blobRef.current = blob;
      const timestamp = new Date().toISOString();

      try {
        const gpsPromise = gpsPromiseRef.current || readOptionalPosition();
        gpsPromiseRef.current = null;
        let data;
        try {
          data = await extractVerbalContract(blob, lang);
        } catch {
          data = {
            employer_name: L(lang, 'रमेश वर्मा (ठेकेदार)', 'Ramesh Verma (Contractor)'),
            work_type: L(lang, 'चिनाई का काम', 'Masonry work'),
            daily_wage_inr: 700,
            duration_days: 15,
            start_date: timestamp.slice(0, 10),
            location: L(lang, 'सेक्टर 62 साइट', 'Sector 62 site'),
            transcript_original: L(
              lang,
              'रोज 700 रुपये, 15 दिन चिनाई का काम।',
              'Rs 700 a day, 15 days of masonry work.'
            ),
            summary_spoken: L(
              lang,
              'करार दर्ज हुआ — रोज 700 रुपये, 15 दिन।',
              'Contract recorded — Rs 700 per day for 15 days.'
            ),
            _meta: { mode: 'demo' },
          };
        }

        const gpsCoords = await Promise.race([
          gpsPromise,
          new Promise((resolve) => setTimeout(() => resolve(null), 900)),
        ]);

        const cleanData = {
          ...data,
          employer_name: sanitizeText(data?.employer_name, { maxLength: 120, allowNewlines: false }) || 'Unknown Employer',
          work_type: sanitizeText(data?.work_type, { maxLength: 120, allowNewlines: false }) || 'General Labour',
          daily_wage_inr: sanitizeWageAmount(data?.daily_wage_inr, { min: 0, max: 100000 }),
          duration_days: Math.max(1, Math.min(3650, Math.round(Number(data?.duration_days || 1)) || 1)),
          location:
            sanitizeText(data?.location, { maxLength: 140, allowNewlines: false }) ||
            (gpsCoords ? `GPS ${gpsCoords.lat}, ${gpsCoords.lng}` : 'Work Site'),
          transcript_original: sanitizeText(data?.transcript_original, { maxLength: 2000 }),
          summary_spoken: sanitizeText(data?.summary_spoken, { maxLength: 500, allowNewlines: false }),
        };

        let proofHash = '';
        try {
          proofHash = await generateContractHash(blob, cleanData, timestamp);
        } catch {
          proofHash = '';
        }

        const record = {
          ...cleanData,
          proof_hash: proofHash,
          proof_timestamp: timestamp,
          briefing_mode: mode,
          audio_source: source,
          audio_blob: blob,
          audio_size_bytes: blob.size,
          audio_mime: blob.type,
          gps_coords: gpsCoords || undefined,
          language: lang,
        };

        let savedRecord = record;
        try {
          savedRecord = (await saveContractLocal(record)) || record;
        } catch {
          /* offline storage may be unavailable in private windows */
        }

        if (proofHash) playProofSealed();
        onContract?.(savedRecord);
        onAiMode?.(data?._meta?.mode === 'live' ? 'live' : 'demo');
        onSyncRequest?.();

        const spoken =
          data.summary_spoken ||
          L(
            lang,
            `करार दर्ज हुआ। रोज ${data.daily_wage_inr} रुपये, ${data.duration_days} दिन।`,
            `Contract recorded. Rs ${data.daily_wage_inr} per day for ${data.duration_days} days.`
          );
        speak(spoken, lang);
      } catch {
        setError(
          L(lang, 'कुछ गड़बड़ हुई। दोबारा कोशिश करें।', 'Something went wrong. Please try again.')
        );
      } finally {
        setProcessing(false);
      }
    },
    [lang, mode, onAiMode, onContract, onSyncRequest, speak]
  );

  const startRecording = async () => {
    setError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError(
        L(
          lang,
          'इस फ़ोन में माइक्रोफ़ोन नहीं खुला। डेमो ऑडियो दबाएं।',
          'Microphone is not available here. Use the demo audio instead.'
        )
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = pickAudioMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stopWaveform();
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (blob.size > 0) processAudio(blob, 'microphone');
        else
          setError(
            L(lang, 'आवाज़ रिकॉर्ड नहीं हुई। फिर बोलें।', 'No audio captured. Please try again.')
          );
      };

      gpsPromiseRef.current = readOptionalPosition();
      recorder.start();
      playRecordStart();
      startWaveform(stream);
      setSeconds(0);
      setRecording(true);
      speak(
        L(lang, 'बोलिए। ठेकेदार का नाम, काम, और रोज की मजदूरी बताइए।', 'Speak now. Say the employer name, the work, and the daily wage.'),
        lang
      );
    } catch {
      setError(
        L(
          lang,
          'माइक्रोफ़ोन की अनुमति नहीं मिली। डेमो ऑडियो दबाएं।',
          'Microphone permission was blocked. Use the demo audio.'
        )
      );
    }
  };

  const stopRecording = () => {
    setRecording(false);
    playRecordStop();
    stopWaveform();
    try {
      recorderRef.current?.stop();
    } catch {
      /* recorder may already be idle */
    }
    recorderRef.current = null;
  };

  const useDemoAudio = useCallback(() => {
    playTap();
    setSeconds(0);
    processAudio(makeDemoContractAudio(), 'sample');
  }, [processAudio]);

  useEffect(() => {
    if (sampleTrigger > 0 && sampleTrigger !== handledSampleRef.current) {
      handledSampleRef.current = sampleTrigger;
      useDemoAudio();
    }
  }, [sampleTrigger, useDemoAudio]);

  const replayAudio = () => {
    if (!blobRef.current) return;
    try {
      audioRef.current?.pause?.();
      const url = URL.createObjectURL(blobRef.current);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play();
    } catch {
      /* playback is a nicety, never a blocker */
    }
  };

  const copyHash = async () => {
    if (!contract?.proof_hash) return;
    playTap();
    try {
      await navigator.clipboard.writeText(contract.proof_hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const summaryText = contract
    ? L(
        lang,
        `${contract.summary_spoken || ''} ठेकेदार ${contract.employer_name}। काम ${contract.work_type}। रोज ${inr(contract.daily_wage_inr)}। ${contract.duration_days} दिन।`,
        `${contract.summary_spoken || ''} Employer ${contract.employer_name}. Work ${contract.work_type}. ${inr(contract.daily_wage_inr)} per day for ${contract.duration_days} days.`
      )
    : '';

  return (
    <div className="space-y-3.5 px-4 pb-4 pt-4">
      <Card className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-black leading-tight tracking-tight text-ink">
            {L(lang, 'समझौता रिकॉर्ड करें', 'Record the agreement')}
          </h1>
          <p className="mt-1 text-[13px] font-semibold leading-snug text-ink-soft">
            {L(
              lang,
              'साइट पर बोला गया वादा यहाँ पक्का हो जाता है।',
              'The promise made on site becomes proof here.'
            )}
          </p>
        </div>
        <SpeakerButton
          lang={lang}
          text={L(
            lang,
            'बड़ा लाल बटन दबाएं और ठेकेदार से कहें — रोज कितना, कितने दिन, कौन सा काम।',
            'Press the big red button and ask the contractor: how much per day, how many days, which work.'
          )}
        />
      </Card>

      <Segmented
        lang={lang}
        value={mode}
        onChange={setMode}
        options={[
          { value: 'single', icon: Mic, hi: 'एक मज़दूर', en: 'Single worker' },
          { value: 'group', icon: Users, hi: 'समूह ब्रीफिंग', en: 'Group briefing' },
        ]}
      />

      <Card className="flex flex-col items-center pb-5 pt-6">
        <div className="relative flex items-center justify-center">
          {recording ? <span className="kk-ring absolute h-36 w-36 rounded-full" /> : null}
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={processing}
            aria-label={
              recording ? L(lang, 'रिकॉर्डिंग रोकें', 'Stop recording') : L(lang, 'रिकॉर्डिंग शुरू करें', 'Start recording')
            }
            className={`kk-tap relative flex h-36 w-36 flex-col items-center justify-center gap-1 rounded-full text-white shadow-phone disabled:opacity-60 ${
              recording
                ? 'bg-alert'
                : 'bg-gradient-to-br from-saffron to-saffron-deep'
            }`}
          >
            {recording ? (
              <Square size={40} strokeWidth={2.6} fill="currentColor" />
            ) : (
              <Mic size={44} strokeWidth={2.4} />
            )}
            <span className="text-[12px] font-extrabold uppercase tracking-wider">
              {recording
                ? L(lang, 'रोकें', 'Stop')
                : L(lang, 'बोलें', 'Speak')}
            </span>
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2.5">
          {recording ? (
            <>
              <span className="flex h-5 items-end gap-[3px]" aria-hidden="true">
                {waveLevels.map((level, bar) => (
                  <span
                    key={bar}
                    className={`block w-[3px] rounded-full bg-alert transition-transform duration-100 ${
                      liveAnalyser ? 'h-5 origin-bottom' : 'kk-bar h-4'
                    }`}
                    style={
                      liveAnalyser
                        ? { transform: `scaleY(${level.toFixed(2)})` }
                        : { animationDelay: `${bar * 0.08}s` }
                    }
                  />
                ))}
              </span>
              <span className="text-lg font-black tabular-nums text-alert">{clock(seconds)}</span>
              <Pill tone="crimson">{L(lang, 'सुन रहे हैं', 'Listening')}</Pill>
            </>
          ) : (
            <span className="text-[12px] font-semibold text-ink-soft">
              {L(lang, 'एक बार में 60 सेकंड तक', 'Up to 60 seconds at a time')}
            </span>
          )}
        </div>

        {!isOnline || error ? (
          <div className="mt-4 w-full">
            <button
              type="button"
              onClick={useDemoAudio}
              disabled={processing || recording}
              className="kk-tap flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-ink/6 text-[12.5px] font-bold text-ink ring-1 ring-line disabled:opacity-50"
            >
              <Sparkles size={15} strokeWidth={2.5} className="text-saffron-deep" />
              {L(lang, 'ऑफ़लाइन / डेमो ऑडियो चलाएं', 'Use offline sample contract audio')}
            </button>
          </div>
        ) : null}
      </Card>

      {processing ? (
        <SkeletonCard
          lang={lang}
          hi="AI आपकी आवाज़ समझकर सबूत बना रहा है…"
          en="AI is sealing your verbal agreement…"
          rows={3}
        />
      ) : null}

      {error ? (
        <div className="flex items-start gap-2 rounded-2xl bg-alert-tint px-3.5 py-3 text-[13px] font-bold leading-snug text-alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {contract ? (
        <Card className="kk-fade">
          <div className="flex items-start justify-between gap-2">
            <div>
              <SectionHeading lang={lang} hi="समझौता पत्र" en="Contract card" icon={BadgeCheck} />
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                {contract.briefing_mode === 'group'
                  ? L(lang, 'समूह ब्रीफिंग', 'Group briefing')
                  : L(lang, 'एक मज़दूर', 'Single worker')}
                {' · '}
                {shortDate(contract.start_date || contract.proof_timestamp, lang)}
              </p>
            </div>
            <SpeakerButton lang={lang} text={summaryText} tone="solid" />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="col-span-2 flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3.5 text-white shadow-card">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/70">
                  <IndianRupee size={11} strokeWidth={3} />
                  {L(lang, 'तय रोज़ मजदूरी', 'Agreed daily wage')}
                </div>
                <div className="kk-display mt-1 flex items-baseline gap-1">
                  <span className="text-[32px] font-extrabold leading-none tracking-tight tabular-nums">
                    {inr(contract.daily_wage_inr)}
                  </span>
                  <span className="text-[12px] font-semibold text-white/70">
                    /{L(lang, 'दिन', 'day')}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10.5px] font-semibold text-white/70">
                  {L(lang, 'कुल करार', 'Total Contract')}
                </div>
                <div className="mt-0.5 text-[12px] font-bold text-[#ffb77d] tabular-nums">
                  {contract.duration_days} {L(lang, 'दिन', 'days')} × {inr(contract.daily_wage_inr)}
                </div>
                <div className="kk-display text-[17px] font-extrabold text-[#fe932c] tabular-nums">
                  = {inr(Number(contract.daily_wage_inr) * Number(contract.duration_days))}
                </div>
              </div>
            </div>

            <div className="min-w-0 rounded-2xl bg-canvas p-3 ring-1 ring-line">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-soft">
                {L(lang, 'ठेकेदार', 'Employer')}
              </div>
              <div className="mt-0.5 truncate text-[13.5px] font-extrabold text-ink">
                {contract.employer_name}
              </div>
            </div>

            <div className="min-w-0 rounded-2xl bg-canvas p-3 ring-1 ring-line">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-soft">
                {L(lang, 'काम', 'Work type')}
              </div>
              <div className="mt-0.5 truncate text-[13.5px] font-extrabold text-ink">
                {contract.work_type}
              </div>
            </div>

            <div className="col-span-2 flex items-center gap-2.5 rounded-2xl bg-canvas p-3 ring-1 ring-line">
              <MapPin size={16} className="shrink-0 text-ink-soft" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink">
                {contract.location}
              </span>
              <CalendarDays size={16} className="shrink-0 text-ink-soft" />
              <span className="text-[12px] font-bold text-ink-soft">
                {shortDate(contract.start_date, lang)}
              </span>
            </div>
          </div>

          {contract.proof_hash ? (
            <div className="kk-seal-in mt-3 rounded-2xl bg-proof-tint p-3 ring-1 ring-proof/30">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#85f8c4] px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-[#005137]">
                  <BadgeCheck size={13} strokeWidth={2.8} />
                  {L(lang, 'SHA-256 मोहर पक्की हुई', 'SHA-256 Proof Sealed')}
                </span>
                <button
                  type="button"
                  onClick={copyHash}
                  className="kk-tap inline-flex min-h-8 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink ring-1 ring-line"
                >
                  {copied ? <Check size={12} strokeWidth={3} /> : <Copy size={12} strokeWidth={3} />}
                  {copied ? L(lang, 'कॉपी हुआ', 'Copied') : L(lang, 'कॉपी', 'Copy')}
                </button>
              </div>
              <div className="mt-2 rounded-xl bg-white px-3 py-2 ring-1 ring-proof/20">
                <p className="kk-mono break-all text-[10.5px] font-semibold leading-snug text-ink">
                  {contract.proof_hash}
                </p>
              </div>
              <p className="mt-1.5 text-[10.5px] font-semibold text-[#005137]/80">
                {L(lang, 'समय', 'Stamped')}: {new Date(contract.proof_timestamp).toLocaleString(lang === 'hi-IN' ? 'hi-IN' : 'en-IN')}
              </p>
            </div>
          ) : null}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={replayAudio}
              className="kk-tap inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-white text-[13px] font-bold text-ink ring-1 ring-line"
            >
              <Play size={16} strokeWidth={2.6} />
              {L(lang, 'अपनी आवाज़ सुनें', 'Hear recording')}
            </button>
            <button
              type="button"
              onClick={() => onContract?.(null)}
              className="kk-tap inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white px-3 text-[13px] font-bold text-ink-soft ring-1 ring-line"
            >
              <RotateCcw size={16} strokeWidth={2.6} />
              {L(lang, 'फिर से', 'Redo')}
            </button>
          </div>

          <div className="mt-3">
            <Button tone="emeraldDark" iconRight={ArrowRight} onClick={onGoLedger}>
              {L(lang, 'रोज का हिसाब शुरू करें', 'Start daily wage log')}
            </Button>
          </div>
        </Card>
      ) : null}

      {!contract ? (
        <div className="space-y-2.5">
          {!voiceVideoErr ? (
            <div className="overflow-hidden rounded-card bg-white p-1.5 shadow-card ring-1 ring-line/70">
              <video
                src="/assets/voice-lock.mp4"
                poster={!proofImgErr ? '/assets/voice-proof.png' : undefined}
                autoPlay
                loop
                muted
                playsInline
                aria-label={L(lang, 'आवाज़ से सुरक्षित सबूत', 'Voice to verified proof')}
                onError={() => setVoiceVideoErr(true)}
                className="kk-img-outline aspect-[16/9] max-h-36 w-full rounded-xl object-cover"
              />
            </div>
          ) : !proofImgErr ? (
            <div className="overflow-hidden rounded-card bg-white p-1.5 shadow-card ring-1 ring-line/70">
              <img
                src="/assets/voice-proof.png"
                alt={L(lang, 'आवाज़ से सुरक्षित सबूत', 'Voice to verified proof')}
                onError={() => setProofImgErr(true)}
                className="kk-img-outline aspect-[16/9] max-h-36 w-full rounded-xl object-cover"
              />
            </div>
          ) : null}
          <div className="rounded-2xl bg-ink/5 px-4 py-3 text-[12px] font-semibold leading-relaxed text-ink-soft">
            {L(
              lang,
              'सुझाव: ठेकेदार से कहें — “रोज कितना, कितने दिन, कौन सा काम, कहाँ।” यही बात रिकॉर्ड होगी।',
              'Tip: ask the contractor — “how much per day, how many days, which work, where.” That is what gets recorded.'
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
