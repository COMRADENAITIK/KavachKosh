import { BookOpen, FileCheck2, Landmark, Mic } from 'lucide-react';
import { L } from './lib/i18n';
import { playTap } from '../services/soundFx';

export const TABS = [
  { id: 'record', icon: Mic, hi: 'रिकॉर्ड', en: 'Record' },
  { id: 'ledger', icon: BookOpen, hi: 'हिसाब', en: 'Ledger' },
  { id: 'claims', icon: FileCheck2, hi: 'दावा', en: 'Claims' },
  { id: 'subsidies', icon: Landmark, hi: 'योजना', en: 'Schemes' },
];

/**
 * Pure-white 4-tab DPI bottom bar with 3px Civic Blue active top indicator
 * and 48px+ touch targets on every tab.
 */
export default function BottomNav({ tab, onChange, lang = 'hi-IN', alertCount = 0 }) {
  return (
    <nav
      aria-label={L(lang, 'मुख्य मेन्यू', 'Main navigation')}
      className="kk-bottom-nav kk-safe-bottom sticky bottom-0 z-30 border-t border-line bg-white px-2"
    >
      <ul className="flex items-stretch justify-between gap-1">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                onClick={() => {
                  if (!active) playTap();
                  onChange(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`kk-tap relative flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-b-lg px-1 py-1.5 ${
                  active ? 'text-civic' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="kk-nav-indicator absolute inset-x-3 top-0 h-[3px] rounded-b bg-civic"
                  />
                ) : null}

                <span className="relative flex h-6 w-10 items-center justify-center">
                  <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                  {item.id === 'claims' && alertCount > 0 ? (
                    <span
                      aria-label={L(lang, `${alertCount} लंबित अलर्ट`, `${alertCount} alert`)}
                      className="absolute right-0.5 top-0 flex h-2.5 w-2.5 rounded-full bg-alert ring-2 ring-white"
                    />
                  ) : null}
                </span>

                <span
                  className={`text-[11.5px] leading-none ${
                    active ? 'font-bold text-civic' : 'font-medium text-ink-soft'
                  }`}
                >
                  {L(lang, item.hi, item.en)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
