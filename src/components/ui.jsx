import { useEffect } from 'react';
import { ChevronRight, Loader2, X } from 'lucide-react';
import { L } from './lib/i18n';

/** Clean white DPI card with crisp hairline border and subtle elevation. */
export function Card({ className = '', children, as: Tag = 'section', ...rest }) {
  const hasCustomBg = /\bbg-/.test(className);
  const hasCustomRing = /\b(border|ring)-/.test(className);
  return (
    <Tag
      className={`kk-surface rounded-card ${hasCustomBg ? '' : 'bg-white'} p-4 shadow-card ${
        hasCustomRing ? '' : 'border border-line'
      } ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

const BUTTON_TONES = {
  primary: 'bg-civic text-white shadow-card hover:bg-civic-deep',
  civic: 'bg-civic text-white shadow-card hover:bg-civic-deep',
  navy: 'bg-civic-deep text-white shadow-card hover:bg-civic',
  saffron: 'bg-saffron text-white shadow-lift hover:bg-saffron-deep',
  emerald: 'bg-proof text-white shadow-card hover:bg-proof-deep',
  emeraldDark: 'bg-civic text-white shadow-card hover:bg-civic-deep',
  danger: 'bg-alert text-white shadow-card hover:bg-red-800',
  quiet: 'bg-white text-civic border border-line hover:bg-canvas',
  ghost: 'bg-transparent text-ink-soft hover:bg-white/70',
};

const BUTTON_SIZES = {
  sm: 'min-h-11 px-3.5 text-[14px]',
  md: 'min-h-12 px-4 text-[15px]',
  lg: 'min-h-14 px-5 text-[16px]',
};

export function Button({
  tone = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  className = '',
  children,
  ...rest
}) {
  const isOutline = tone === 'quiet' || tone === 'ghost';
  const ctaAttr =
    tone === 'saffron'
      ? 'saffron'
      : tone === 'primary' || tone === 'civic' || tone === 'navy' || tone === 'emeraldDark'
        ? 'primary'
        : undefined;

  return (
    <button
      type="button"
      data-kk-cta={ctaAttr}
      data-kk-outline={isOutline ? 'true' : undefined}
      className={`kk-tap inline-flex w-full items-center justify-center gap-2 rounded-xl font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_TONES[tone] || BUTTON_TONES.primary} ${BUTTON_SIZES[size] || BUTTON_SIZES.md} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 size={19} className="kk-spin" /> : Icon ? <Icon size={19} strokeWidth={2.3} /> : null}
      <span>{children}</span>
      {IconRight ? <IconRight size={19} strokeWidth={2.3} /> : null}
    </button>
  );
}

const PILL_TONES = {
  indigo: 'bg-civic-soft text-civic border border-civic/20',
  civic: 'bg-civic-soft text-civic border border-civic/20',
  saffron: 'bg-saffron-tint text-saffron-deep border border-saffron/25',
  emerald: 'bg-proof-tint text-proof border border-proof/25',
  crimson: 'bg-alert-tint text-alert border border-alert/25',
  neutral: 'bg-canvas text-ink-soft border border-line',
};

export function Pill({ tone = 'neutral', className = '', children }) {
  return (
    <span
      className={`kk-pill inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
        PILL_TONES[tone] || PILL_TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

/** Section header: bilingual title + optional trailing action. */
export function SectionHeading({ lang, hi, en, icon: Icon, action, className = '' }) {
  return (
    <div className={`flex items-center justify-between gap-2.5 ${className}`}>
      <div className="flex min-w-0 items-center gap-2">
        {Icon ? (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-civic-soft text-civic">
            <Icon size={17} strokeWidth={2.3} />
          </span>
        ) : null}
        <h2 className="truncate text-[16px] font-bold leading-tight text-ink">
          {L(lang, hi, en)}
        </h2>
      </div>
      {action}
    </div>
  );
}

/** KVS / MyGov 3-column stat counter box with crisp 3px top accent bar. */
export function StatTile({ label, value, sub, tone = 'indigo', icon: Icon, className = '' }) {
  const topBorders = {
    indigo: 'border-t-[3px] border-t-civic',
    civic: 'border-t-[3px] border-t-civic',
    emerald: 'border-t-[3px] border-t-proof',
    saffron: 'border-t-[3px] border-t-saffron',
    crimson: 'border-t-[3px] border-t-alert',
  };
  const valueColors = {
    indigo: 'text-civic-deep',
    civic: 'text-civic-deep',
    emerald: 'text-proof',
    saffron: 'text-saffron-deep',
    crimson: 'text-alert',
  };

  return (
    <div
      className={`kk-surface min-w-0 rounded-card border border-line bg-white p-2.5 shadow-card ${
        topBorders[tone] || topBorders.indigo
      } ${className}`}
    >
      <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-ink-soft">
        {Icon ? <Icon size={12} strokeWidth={2.4} className="shrink-0" /> : null}
        <span className="truncate">{label}</span>
      </div>
      <div
        className={`kk-display mt-1 truncate text-[20px] sm:text-[22px] font-extrabold leading-tight tracking-tight tabular-nums ${
          valueColors[tone] || valueColors.indigo
        }`}
      >
        {value}
      </div>
      {sub ? <div className="mt-0.5 truncate text-[11px] font-medium text-ink-soft">{sub}</div> : null}
    </div>
  );
}

/** Segmented toggle with solid Civic Blue active pill. */
export function Segmented({ options, value, onChange, lang, className = '' }) {
  return (
    <div
      role="tablist"
      aria-label={L(lang, 'विकल्प चुनें', 'Choose an option')}
      className={`kk-surface flex gap-1 rounded-full border border-line bg-white p-1 shadow-card ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`kk-tap flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[13.5px] font-bold leading-tight ${
              active
                ? 'bg-civic text-white shadow-card'
                : 'text-ink-soft hover:bg-canvas hover:text-ink'
            }`}
          >
            {Icon ? <Icon size={15} strokeWidth={2.4} /> : null}
            <span className="truncate">{L(lang, option.hi, option.en)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Bottom sheet — used for PIN entry and settings confirmations. */
export function Sheet({ open, onClose, title, children, lang }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label={L(lang, 'बंद करें', 'Close')}
        onClick={onClose}
        className="absolute inset-0 bg-ink-deep/45"
      />
      <div className="kk-sheet kk-surface relative max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-2xl border-t border-line bg-canvas p-4 pb-6 shadow-phone">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-bold text-civic-deep">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={L(lang, 'बंद करें', 'Close')}
            className="kk-tap flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink-soft"
          >
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Inline "the AI is working" row with a bilingual label. */
export function WorkingRow({ lang, hi, en }) {
  return (
    <div className="kk-surface flex items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-semibold text-ink">
      <Loader2 size={18} className="kk-spin shrink-0 text-civic" />
      <span>{L(lang, hi, en)}</span>
    </div>
  );
}

/** Card-shaped skeleton loader shown while AI extracts terms, drafts claims, or scores schemes. */
export function SkeletonCard({ lang, hi, en, rows = 3 }) {
  return (
    <Card className="space-y-3" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-2.5 text-sm font-bold text-civic-deep">
        <Loader2 size={18} className="kk-spin shrink-0 text-saffron" />
        <span>{L(lang, hi, en)}</span>
      </div>
      <div className="kk-skeleton h-12 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-2">
        {Array.from({ length: Math.max(2, rows) }).map((_, idx) => (
          <div
            key={idx}
            className={`kk-skeleton h-9 rounded-xl ${idx === 2 ? 'col-span-2' : ''}`}
          />
        ))}
      </div>
    </Card>
  );
}

/** One-line link row with a chevron, used for authorities and portals. */
export function LinkRow({ icon: Icon, title, subtitle, href, onClick, className = '' }) {
  const inner = (
    <>
      {Icon ? (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-civic-soft text-civic">
          <Icon size={20} strokeWidth={2.3} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-bold text-ink">{title}</span>
        {subtitle ? (
          <span className="block truncate text-xs font-medium text-ink-soft">{subtitle}</span>
        ) : null}
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink-soft" />
    </>
  );

  const classes = `kk-tap kk-surface flex min-h-12 w-full items-center gap-3 rounded-xl border border-line bg-white p-3 text-left ${className}`;

  if (href) {
    return (
      <a className={classes} href={href} target="_blank" rel="noreferrer">
        {inner}
      </a>
    );
  }
  return (
    <button type="button" className={classes} onClick={onClick}>
      {inner}
    </button>
  );
}
