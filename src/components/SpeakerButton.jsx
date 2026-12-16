import { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { useVoice } from '../hooks/useVoice';
import { L } from './lib/i18n';

const SIZES = {
  sm: 'h-11 w-11',
  md: 'h-11 w-11',
  lg: 'h-12 w-12',
};

const ICON_SIZES = { sm: 19, md: 20, lg: 22 };

const TONES = {
  solid: 'bg-saffron text-white shadow-card hover:bg-saffron-deep',
  soft: 'bg-saffron-tint text-saffron-deep border border-saffron/30',
  civic: 'bg-civic text-white shadow-card hover:bg-civic-deep',
  light: 'bg-white text-alert border border-alert/25',
};

/**
 * Voice-first speaker button carried by every screen header card & scheme row.
 * Tapping while speaking stops playback immediately.
 */
export default function SpeakerButton({
  text,
  lang = 'hi-IN',
  size = 'md',
  tone = 'solid',
  className = '',
  label,
}) {
  const { speak, cancelSpeech, isSpeaking } = useVoice();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!isSpeaking) setPlaying(false);
  }, [isSpeaking]);

  const toggle = (event) => {
    event.stopPropagation();
    if (playing) {
      cancelSpeech();
      setPlaying(false);
      return;
    }
    setPlaying(speak(text, lang));
  };

  const aria = label || L(lang, 'सुनकर समझें', 'Listen');

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={aria}
      title={aria}
      data-kk-cta={tone === 'solid' || tone === 'civic' ? 'saffron' : undefined}
      className={`kk-tap inline-flex shrink-0 items-center justify-center rounded-full ${
        SIZES[size] || SIZES.md
      } ${TONES[tone] || TONES.solid} ${className}`}
    >
      {playing ? (
        <Square size={ICON_SIZES[size] || 20} strokeWidth={2.4} fill="currentColor" />
      ) : (
        <Volume2 size={ICON_SIZES[size] || 20} strokeWidth={2.3} />
      )}
    </button>
  );
}
