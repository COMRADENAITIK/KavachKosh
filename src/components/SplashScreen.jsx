import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { L } from './lib/i18n';
import { playTap } from '../services/soundFx';

/**
 * Opening splash overlay: plays the 4.0s 9:16 brand animation cleanly on #F8FAFC,
 * fades out in 300ms on video end (or 4.5s safety timeout), respects
 * prefers-reduced-motion (0.6s static logo fade), and offers Skip + Unmute controls.
 */
export default function SplashScreen({ lang = 'hi-IN', onDone }) {
  const [reducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
  const [fading, setFading] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoErr, setVideoErr] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const finishedRef = useRef(false);
  const fadeTimerRef = useRef(null);
  const videoRef = useRef(null);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFading(true);
    fadeTimerRef.current = setTimeout(() => {
      onDone?.();
    }, 300);
  }, [onDone]);

  useEffect(() => {
    const fallbackMs = reducedMotion || videoErr ? 600 : 4500;
    const timer = setTimeout(finish, fallbackMs);
    return () => {
      clearTimeout(timer);
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
  }, [finish, reducedMotion, videoErr]);

  const toggleMute = (event) => {
    event.stopPropagation();
    playTap();
    setMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
        if (!next) videoRef.current.play?.().catch?.(() => {});
      }
      return next;
    });
  };

  const skipSplash = (event) => {
    event.stopPropagation();
    playTap();
    finish();
  };

  return (
    <div
      role="status"
      aria-label={L(lang, 'कवचकोष खुल रहा है', 'Opening KavachKosh')}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#F8FAFC] transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative mx-auto flex h-full w-full max-w-[430px] items-center justify-center overflow-hidden bg-[#F8FAFC]">
        {/* Unobtrusive Top-Right Sound & Skip Controls (44x44px+ touch targets) */}
        <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
          {!reducedMotion && !videoErr ? (
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={!muted}
              aria-label={
                muted
                  ? L(lang, 'आवाज़ चालू करें', 'Unmute intro audio')
                  : L(lang, 'आवाज़ बंद करें', 'Mute intro audio')
              }
              title={muted ? L(lang, 'आवाज़ चालू करें', 'Unmute') : L(lang, 'आवाज़ बंद करें', 'Mute')}
              className="kk-tap flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white/95 text-civic-deep shadow-card hover:bg-white"
            >
              {muted ? <VolumeX size={18} strokeWidth={2.3} /> : <Volume2 size={18} strokeWidth={2.3} />}
            </button>
          ) : null}

          <button
            type="button"
            onClick={skipSplash}
            aria-label={L(lang, 'इंट्रो छोड़ें', 'Skip intro')}
            className="kk-tap inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-white/95 px-3.5 text-[13px] font-semibold text-ink-soft shadow-card hover:bg-white hover:text-ink"
          >
            <span>{L(lang, 'छोड़ें', 'Skip')}</span>
            <ArrowRight size={14} strokeWidth={2.4} />
          </button>
        </div>

        {!reducedMotion && !videoErr ? (
          <video
            ref={videoRef}
            src="/assets/kavachkosh-splash.mp4"
            autoPlay
            muted={muted}
            playsInline
            preload="auto"
            onEnded={finish}
            onError={() => setVideoErr(true)}
            className="mx-auto h-full w-full max-w-[430px] object-contain"
          />
        ) : (
          <div className="flex flex-col items-center px-6 text-center">
            <div className="kk-splash-logo flex h-28 w-28 items-center justify-center rounded-3xl border border-line bg-white p-2.5 shadow-card">
              {!imgErr ? (
                <img
                  src="/assets/kavachkosh-logo.png"
                  alt="KavachKosh Logo"
                  onError={() => setImgErr(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ShieldCheck size={56} strokeWidth={2.2} className="text-civic" />
              )}
            </div>
            <div className="kk-splash-text mt-4">
              <h1 className="kk-display text-[26px] font-extrabold leading-tight tracking-tight text-civic-deep">
                कवचकोष · KavachKosh
              </h1>
              <p className="mt-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
                {L(lang, 'श्रमिक अधिकार एवं कल्याण', 'Worker Rights & Welfare')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
