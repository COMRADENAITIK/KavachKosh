import { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { L } from './lib/i18n';

/**
 * Opening brand reveal (~1.3s): presents the official KavachKosh shield logo
 * with a golden-indigo ambient glow, tapering cleanly into the app and
 * respecting prefers-reduced-motion.
 */
export default function SplashScreen({ lang = 'hi-IN', onDone }) {
  const [fading, setFading] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const finishedRef = useRef(false);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFading(true);
    setTimeout(() => {
      onDone?.();
    }, 260);
  }, [onDone]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const holdMs = reduced ? 240 : 1040;
    const timer = setTimeout(finish, holdMs);
    return () => clearTimeout(timer);
  }, [finish]);

  return (
    <div
      role="status"
      aria-label={L(lang, 'कवचकोष खुल रहा है', 'Opening KavachKosh')}
      onClick={finish}
      className={`fixed inset-0 z-50 mx-auto flex max-w-md cursor-pointer flex-col items-center justify-center bg-ink-deep px-6 text-center text-white transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(280px 280px at 50% 42%, rgba(217, 119, 6, 0.24) 0%, rgba(30, 58, 95, 0.35) 52%, rgba(22, 41, 63, 1) 100%)',
      }}
    >
      <div className="kk-splash-logo relative flex h-28 w-28 items-center justify-center rounded-3xl bg-white p-2 shadow-[0_18px_48px_-12px_rgba(217,119,6,0.45)] ring-2 ring-amber-300/40">
        {!imgErr ? (
          <img
            src="/assets/kavachkosh-logo.png"
            alt="KavachKosh Logo"
            onError={() => setImgErr(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <ShieldCheck size={56} strokeWidth={2.2} className="text-ink" />
        )}
      </div>

      <div className="kk-splash-text mt-5">
        <h1 className="kk-display text-[30px] font-bold leading-none tracking-tight text-white">
          कवचकोष · KavachKosh
        </h1>
        <p className="mt-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-amber-200/90">
          {L(lang, 'श्रमिक अधिकार व मजदूरी सुरक्षा', 'Worker Rights & Wage Shield')}
        </p>
      </div>
    </div>
  );
}
