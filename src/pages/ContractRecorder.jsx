import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  Copy,
  MapPin,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Users,
  Volume2,
} from 'lucide-react';
import SpeakerButton from '../components/SpeakerButton';
import { Button, Card, Pill, Segmented, SkeletonCard } from '../components/ui';
import { useVoice } from '../hooks/useVoice';
import { clock, inr, L, shortDate } from '../components/lib/i18n';
import { makeDemoContractAudio, pickAudioMimeType } from '../components/lib/media';
import { hasPublicAsset } from '../components/lib/mediaAssets';
import { extractVerbalContract } from '../ai/geminiService';
import { generateContractHash } from '../services/cryptoProof';
import { saveContractLocal } from '../db/localStore';
import { sanitizeText, sanitizeWageAmount } from '../services/sanitize';
import { playProofSealed, playRecordStart, playRecordStop, playTap } from '../services/soundFx';

const DEFAULT_WAVE = [0.32, 0.52, 0.84, 0.62, 0.96, 0.66, 0.82, 0.48, 0.34];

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
 * Page 2: Voice Agreement Recorder + SHA-256 Tamper-Evident Proof Seal.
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
            employer_name: L(lang, 'रमेश वर्मा (ठेकेदार)', 'Ramesh Verma'),
            work_type: L(lang, 'निर्माण कार्य', 'Construction'),
            daily_wage_inr: 700,
            duration_days: 15,
            start_date: timestamp.slice(0, 10),
            location: L(lang, 'सेक्टर 62 साइट', 'Sector 62 site'),
            transcript_original: L(
              lang,
              'रोज 700 रुपये, 15 दिन निर्माण कार्य।',
              'Rs 700 a day, 15 days of construction work.'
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
          work_type: sanitizeText(data?.work_type, { maxLength: 120, allowNewlines: false }) || 'Construction',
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
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(
        L(
          lang,
          'इस डिवाइस पर माइक नहीं मिला। नीचे डेमो ऑडियो चला कर देखें।',
          'Microphone unavailable on this browser. Use the sample audio below to see the proof card.'
        )
      );
      return;
    }

    try {
      gpsPromiseRef.current = readOptionalPosition();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = pickAudioMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

      recorder.ondataavailable = (event) => {
        if (event.data?.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        stopWaveform();
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        if (blob.size > 0) processAudio(blob, 'microphone');
        else setError(L(lang, 'आवाज़ साफ़ नहीं आई। दोबारा बोलें।', 'No audio captured. Please try again.'));
      };

      recorderRef.current = recorder;
      recorder.start();
      startWaveform(stream);
      playRecordStart();
      setSeconds(0);
      setRecording(true);
    } catch {
      gpsPromiseRef.current = null;
      stopWaveform();
      setError(
        L(
          lang,
          'माइक की अनुमति नहीं मिली। ब्राउज़र में माइक अनुमति दें या डेमो चलाएं।',
          'Microphone permission denied. Allow microphone access or use sample audio.'
        )
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') {
      playRecordStop();
      recorderRef.current.stop();
    }
    stopWaveform();
    setRecording(false);
  };

  const useDemoAudio = useCallback(async () => {
    playTap();
    setError('');
    const blob = makeDemoContractAudio();
    await processAudio(blob, 'demo_audio');
  }, [processAudio]);

  useEffect(() => {
    if (!sampleTrigger || sampleTrigger === handledSampleRef.current) return;
    handledSampleRef.current = sampleTrigger;
    useDemoAudio();
  }, [sampleTrigger, useDemoAudio]);

  const replayAudio = () => {
    playTap();
    const blob = blobRef.current || contract?.audio_blob;
    if (blob instanceof Blob) {
      try {
        const url = URL.createObjectURL(blob);
        if (audioRef.current) audioRef.current.pause();
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => URL.revokeObjectURL(url);
        audio.play().catch(() => {});
        return;
      } catch {
        /* fall back to spoken summary below */
      }
    }
    if (contract) {
      speak(
        contract.transcript_original ||
          contract.summary_spoken ||
          L(
            lang,
            `रोज ${contract.daily_wage_inr} रुपये, ${contract.duration_days} दिन।`,
            `${contract.daily_wage_inr} rupees per day for ${contract.duration_days} days.`
          ),
        lang
      );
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
    <div className="space-y-3 px-4 pb-5 pt-3.5">
      <Card className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[19px] font-bold leading-snug text-civic-deep">
            {L(lang, 'समझौता रिकॉर्ड करें', 'Record Agreement')}
          </h1>
          <p className="mt-0.5 text-[13px] font-medium leading-snug text-ink-soft">
            {L(
              lang,
              'साइट पर बोला गया वादा पक्का सबूत बनता है',
              'Spoken site promise becomes verified proof'
            )}
          </p>
        </div>
        <SpeakerButton
          lang={lang}
          tone="solid"
          text={L(
            lang,
            'बोलें बटन दबाएं और ठेकेदार से कहें — रोज कितना, कितने दिन, कौन सा काम।',
            'Tap Speak and record the daily wage, work type, and number of days.'
          )}
        />
      </Card>

      <Segmented
        lang={lang}
        value={mode}
        onChange={setMode}
        options={[
          { value: 'single', icon: Mic, hi: 'एक मज़दूर', en: 'Single Worker' },
          { value: 'group', icon: Users, hi: 'समूह ब्रीफिंग', en: 'Group Briefing' },
        ]}
      />

      {/* Voice Recorder Studio */}
      <Card className="flex flex-col items-center px-4 pb-4 pt-3.5">
        <p className="text-center text-[13.5px] font-medium text-ink-soft">
          {L(lang, 'रोज़ मजदूरी, काम और दिन बोलें', 'Speak daily wage, work type & days')}
        </p>

        <div className="relative mt-3 flex items-center justify-center">
          {recording ? <span className="kk-ring absolute h-[120px] w-[120px] rounded-full" /> : null}
          <button
            type="button"
            data-kk-cta="saffron"
            onClick={recording ? stopRecording : startRecording}
            disabled={processing}
            aria-label={
              recording ? L(lang, 'रिकॉर्डिंग रोकें', 'Stop recording') : L(lang, 'रिकॉर्डिंग शुरू करें', 'Start recording')
            }
            className={`kk-tap relative flex h-[120px] w-[120px] flex-col items-center justify-center gap-1 rounded-full text-white ring-[6px] disabled:opacity-60 ${
              recording
                ? 'bg-alert ring-alert-tint'
                : 'bg-saffron ring-saffron-tint shadow-lift hover:bg-saffron-deep'
            }`}
          >
            {recording ? (
              <Square size={32} strokeWidth={2.5} fill="currentColor" />
            ) : (
              <Mic size={36} strokeWidth={2.3} />
            )}
            <span className="text-[11.5px] font-bold tracking-wide">
              {recording ? L(lang, 'रोकें · STOP', 'STOP · रोकें') : 'SPEAK / बोलें'}
            </span>
          </button>
        </div>

        {/* 9-Bar Waveform */}
        <div className="mt-3 flex flex-col items-center gap-1">
          <div className="flex h-6 items-end justify-center gap-1.5" aria-hidden="true">
            {waveLevels.map((level, bar) => (
              <span
                key={bar}
                className={`block w-1 rounded-full transition-transform duration-100 ${
                  recording
                    ? liveAnalyser
                      ? 'h-6 origin-bottom bg-alert'
                      : 'kk-bar h-5 bg-alert'
                    : 'h-6 origin-bottom bg-saffron/70'
                }`}
                style={
                  recording && !liveAnalyser
                    ? { animationDelay: `${bar * 0.08}s` }
                    : { transform: `scaleY(${level.toFixed(2)})` }
                }
              />
            ))}
          </div>

          {recording ? (
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tabular-nums text-alert">{clock(seconds)}</span>
              <Pill tone="crimson">{L(lang, 'सुन रहे हैं', 'Listening')}</Pill>
            </div>
          ) : (
            <span className="text-[12px] font-medium text-ink-soft">
              {L(lang, 'रिकॉर्ड करने के लिए दबाएं · 60 सेकंड तक', 'Tap to record · up to 60 sec')}
            </span>
          )}
        </div>

        {!isOnline || error ? (
          <div className="mt-3.5 w-full">
            <button
              type="button"
              data-kk-outline="true"
              onClick={useDemoAudio}
              disabled={processing || recording}
              className="kk-tap flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-civic/30 bg-civic-soft px-3 text-[13px] font-bold text-civic disabled:opacity-50"
            >
              <Sparkles size={15} strokeWidth={2.4} />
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
        <div className="flex items-start gap-2 rounded-xl border border-alert/25 bg-alert-tint px-3.5 py-3 text-[13px] font-bold leading-snug text-alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {contract ? (
        <Card className="kk-seal-in border border-line border-l-4 border-l-proof p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-proof">
              <BadgeCheck size={15} strokeWidth={2.6} className="shrink-0" />
              <span>{L(lang, 'सत्यापित समझौता सबूत', 'VERIFIED CONTRACT PROOF')}</span>
            </div>
            <button
              type="button"
              onClick={() => onContract?.(null)}
              aria-label={L(lang, 'नया रिकॉर्ड करें', 'Record again')}
              title={L(lang, 'फिर से रिकॉर्ड करें', 'Redo')}
              className="kk-tap inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-line bg-white px-2.5 text-[11px] font-semibold text-ink-soft"
            >
              <RotateCcw size={12} strokeWidth={2.3} />
              {L(lang, 'फिर से', 'Redo')}
            </button>
          </div>

          <div className="kk-display mt-1.5 text-[19px] font-extrabold leading-snug text-civic-deep tabular-nums">
            {inr(contract.daily_wage_inr)} / {L(lang, 'दिन', 'day')} · {contract.duration_days}{' '}
            {L(lang, 'दिन', 'days')} = {inr(Number(contract.daily_wage_inr) * Number(contract.duration_days))}
          </div>

          <p className="mt-0.5 text-[13px] font-medium text-ink-soft">
            {L(lang, 'ठेकेदार', 'Employer')}: <strong className="font-semibold text-ink">{contract.employer_name}</strong> ·{' '}
            {contract.work_type}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] font-medium text-ink-soft">
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} className="shrink-0" />
              {contract.location}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={12} className="shrink-0" />
              {shortDate(contract.start_date, lang)}
            </span>
          </div>

          {contract.proof_hash ? (
            <div className="mt-2 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="kk-pill inline-flex items-center gap-1.5 rounded-full border border-proof/25 bg-proof-tint px-2.5 py-0.5 text-[11.5px] font-bold text-proof">
                  <Check size={12} strokeWidth={3} />
                  {L(lang, 'SHA-256 सबूत पक्का हुआ', 'SHA-256 Proof Sealed')}
                </span>
                <button
                  type="button"
                  data-kk-outline="true"
                  onClick={copyHash}
                  className="kk-tap inline-flex min-h-8 items-center gap-1 rounded-full border border-line bg-white px-2.5 py-0.5 text-[11px] font-bold text-ink"
                >
                  {copied ? <Check size={12} strokeWidth={2.8} className="text-proof" /> : <Copy size={12} strokeWidth={2.4} />}
                  {copied ? L(lang, 'कॉपी हुआ', 'Copied') : L(lang, 'हॅश कॉपी', 'Copy Hash')}
                </button>
              </div>
              <p className="kk-mono truncate rounded-lg border border-line bg-canvas px-2.5 py-1 text-[10px] text-ink-soft">
                {contract.proof_hash}
              </p>
            </div>
          ) : null}

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-kk-outline="true"
              onClick={replayAudio}
              className="kk-tap kk-surface inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[14px] font-semibold text-ink"
            >
              <Volume2 size={17} strokeWidth={2.3} />
              {L(lang, 'सबूत सुनें', 'Hear Proof')}
            </button>

            <Button tone="civic" size="md" iconRight={ArrowRight} onClick={onGoLedger}>
              {L(lang, 'हिसाब लिखें', 'Log Wages')}
            </Button>
          </div>
        </Card>
      ) : null}

      {!contract ? (
        <div className="space-y-2.5">
          {!voiceVideoErr ? (
            <div className="kk-surface overflow-hidden rounded-card border border-line bg-white p-1.5 shadow-card">
              <video
                src="/assets/voice-lock.mp4"
                poster={!proofImgErr ? '/assets/voice-proof.png' : undefined}
                autoPlay
                loop
                muted
                playsInline
                aria-label={L(lang, 'आवाज़ से सुरक्षित सबूत', 'Voice to verified proof')}
                onError={() => setVoiceVideoErr(true)}
                className="kk-img-outline aspect-[16/9] max-h-36 w-full rounded-lg object-cover"
              />
            </div>
          ) : !proofImgErr ? (
            <div className="kk-surface overflow-hidden rounded-card border border-line bg-white p-1.5 shadow-card">
              <img
                src="/assets/voice-proof.png"
                alt={L(lang, 'आवाज़ से सुरक्षित सबूत', 'Voice to verified proof')}
                onError={() => setProofImgErr(true)}
                className="kk-img-outline aspect-[16/9] max-h-36 w-full rounded-lg object-cover"
              />
            </div>
          ) : null}

          <div className="kk-surface rounded-xl border border-line bg-white px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed text-ink-soft">
            {L(
              lang,
              'सुझाव: ठेकेदार से कहें — “रोज कितना, कितने दिन, कौन सा काम, कहाँ।” यही बात रिकॉर्ड होगी।',
              'Tip: ask the contractor — “how much per day, how many days, which work, where.”'
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
