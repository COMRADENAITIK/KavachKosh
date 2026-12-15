import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CalendarDays,
  Check,
  ChevronRight,
  FileText,
  IndianRupee,
  Lock,
  Plus,
  Smartphone,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import PinPad from '../../components/PinPad';
import SpeakerButton from '../../components/SpeakerButton';
import { Button, Card, Pill, SectionHeading, Segmented, Sheet, StatTile } from '../../components/ui';
import { inr, L, shortDate } from '../../components/lib/i18n';
import { saveWageLogLocal } from '../../db/localStore';
import { generatePinSalt, hashPin, verifyPin } from '../../services/cryptoProof';
import { sanitizeWageAmount } from '../../services/sanitize';
import { playProofSealed, playTap, playTheftAlert } from '../../services/soundFx';

/**
 * Daily wage ledger: what was promised, what actually reached the worker's
 * hand, and — when those two numbers disagree — a loud, one-tap claim.
 */
export default function WageLedger({
  lang,
  contract,
  worker,
  wageLogs = [],
  onAddLog,
  onUpdateWorker,
  onFileClaim,
  onGoRecord,
  onSyncRequest,
}) {
  const expectedPerDay = Number(contract?.daily_wage_inr || 0);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('cash');
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [saved, setSaved] = useState(false);

  const totals = useMemo(() => {
    const promised = wageLogs.reduce((sum, row) => sum + Number(row.expected_wage_inr || 0), 0);
    const paid = wageLogs.reduce((sum, row) => sum + Number(row.paid_wage_inr || 0), 0);
    return {
      promised,
      paid,
      shortfall: Math.max(0, promised - paid),
      days: wageLogs.length,
      contractValue: expectedPerDay * Number(contract?.duration_days || 0),
    };
  }, [wageLogs, expectedPerDay, contract]);

  const shortfallText = L(
    lang,
    `मजदूरी चोरी अलर्ट। ${inr(totals.shortfall)} रुपये कम मिले हैं। दावा दर्ज करें।`,
    `Wage theft alert. ${inr(totals.shortfall)} is still unpaid. File the claim now.`
  );

  const openPin = () => {
    if (!amount || Number(amount) <= 0) return;
    playTap();
    setPin('');
    setPinError('');
    setPinOpen(true);
  };

  const confirmPayment = async () => {
    if (pin.length !== 4 || verifying) return;
    setVerifying(true);
    setPinError('');
    try {
      if (worker?.pin_hash) {
        const ok = await verifyPin(pin, worker.pin_hash, worker.pin_salt || '');
        if (!ok) {
          setPinError(
            L(
              lang,
              'गलत पिन। लॉगिन के समय चुना गया 4 अंकों का पिन डालें।',
              'Incorrect PIN. Enter the 4-digit PIN you set at login.'
            )
          );
          setPin('');
          return;
        }
      } else if (worker && onUpdateWorker) {
        const salt = generatePinSalt();
        const pinHash = await hashPin(pin, salt);
        onUpdateWorker({ ...worker, pin_hash: pinHash, pin_salt: salt });
      }

      const entry = {
        contract_client_id: contract?.client_id || null,
        work_date: new Date().toISOString().slice(0, 10),
        hours_worked: 8,
        expected_wage_inr: sanitizeWageAmount(expectedPerDay, { min: 0, max: 100000 }),
        paid_wage_inr: sanitizeWageAmount(amount, { min: 0, max: 100000 }),
        payment_mode: mode,
        notes: '',
        pin_confirmed: true,
      };

      let savedEntry = entry;
      try {
        savedEntry = (await saveWageLogLocal(entry)) || entry;
      } catch {
        /* the ledger still works in memory when IndexedDB is blocked */
      }

      if (savedEntry.paid_wage_inr < savedEntry.expected_wage_inr) {
        playTheftAlert();
      } else {
        playProofSealed();
      }

      onAddLog?.(savedEntry);
      onSyncRequest?.();
      setPinOpen(false);
      setPin('');
      setAmount('');
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } finally {
      setVerifying(false);
    }
  };

  if (!contract) {
    return (
      <div className="space-y-3.5 px-4 pb-4 pt-4">
        <Card className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-black leading-tight tracking-tight text-ink">
              {L(lang, 'मजदूरी का हिसाब', 'Wage ledger')}
            </h1>
            <p className="mt-1 text-[13px] font-semibold leading-snug text-ink-soft">
              {L(
                lang,
                'पहले समझौता रिकॉर्ड करें, फिर रोज का हिसाब लिखें।',
                'Record the agreement first, then log each day of pay.'
              )}
            </p>
          </div>
          <SpeakerButton
            lang={lang}
            text={L(lang, 'पहले समझौता रिकॉर्ड करें।', 'Record the agreement first.')}
          />
        </Card>
        <Button tone="saffron" icon={Plus} onClick={onGoRecord}>
          {L(lang, 'समझौता रिकॉर्ड करें', 'Record agreement')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 px-4 pb-4 pt-4">
      <Card className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-black leading-tight tracking-tight text-ink">
            {L(lang, 'मजदूरी का हिसाब', 'Wage ledger')}
          </h1>
          <p className="mt-1 text-[13px] font-semibold leading-snug text-ink-soft">
            {contract.employer_name} · {inr(expectedPerDay)}/{L(lang, 'दिन', 'day')}
          </p>
        </div>
        <SpeakerButton
          lang={lang}
          text={L(
            lang,
            `वादा ${inr(totals.promised)} रुपये, मिला ${inr(totals.paid)} रुपये, बाकी ${inr(totals.shortfall)} रुपये।`,
            `Promised ${inr(totals.promised)}, received ${inr(totals.paid)}, short by ${inr(totals.shortfall)}.`
          )}
        />
      </Card>

      {totals.shortfall > 0 ? (
        <div className="kk-seal-in rounded-card bg-[#ba1a1a] p-4 text-white shadow-phone">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-white">
                <AlertTriangle size={12} strokeWidth={2.8} />
                {L(lang, 'मजदूरी चोरी अलर्ट', 'Wage theft alert')}
              </div>
              <div className="kk-display mt-2 flex items-baseline gap-1.5">
                <span className="text-[36px] font-extrabold leading-none tracking-tight tabular-nums">
                  {inr(totals.shortfall)}
                </span>
                <span className="text-[18px] font-bold text-white/95">
                  {L(lang, 'कम मिले', 'short')}
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] font-medium leading-snug text-white/90">
                {L(
                  lang,
                  `${totals.days} दिन का हिसाब · ${inr(totals.promised)} का वादा, ${inr(totals.paid)} मिला।`,
                  `${totals.days} ${totals.days === 1 ? 'day' : 'days'} logged · ${inr(totals.promised)} promised, ${inr(totals.paid)} received.`
                )}
              </p>
            </div>
            <SpeakerButton lang={lang} text={shortfallText} tone="light" size="sm" />
          </div>
          <button
            type="button"
            onClick={() => onFileClaim?.({ amount: totals.shortfall, days: totals.days })}
            className="kk-tap mt-3.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-[14.5px] font-extrabold text-[#93000a] shadow-card"
          >
            <FileText size={18} strokeWidth={2.6} />
            {L(lang, 'एक टैप में दावा करें', 'File claim in 1 tap')}
            <ChevronRight size={18} strokeWidth={3} />
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        <StatTile
          label={L(lang, 'वादा', 'Promised')}
          value={inr(totals.promised)}
          sub={`${totals.days} ${L(lang, 'दिन', totals.days === 1 ? 'day' : 'days')}`}
          tone="saffron"
          icon={Wallet}
        />
        <StatTile
          label={L(lang, 'मिला', 'Paid')}
          value={inr(totals.paid)}
          sub={L(lang, 'दर्ज भुगतान', 'logged')}
          tone="emerald"
          icon={Check}
        />
        <StatTile
          label={L(lang, 'बाकी', 'Short')}
          value={inr(totals.shortfall)}
          sub={L(lang, 'देना है', 'due')}
          tone={totals.shortfall > 0 ? 'crimson' : 'indigo'}
          icon={TrendingDown}
        />
      </div>

      <Card>
        <SectionHeading
          lang={lang}
          hi="आज की मजदूरी"
          en="Today's wage"
          icon={IndianRupee}
          action={
            <Pill tone="neutral">
              {L(lang, 'पूरा', 'Full')}: {inr(expectedPerDay)}
            </Pill>
          }
        />

        <div className="mt-2.5 text-[12px] font-semibold text-ink-soft">
          {L(lang, 'मिली राशि', 'Amount received')}
        </div>
        <div className="mt-1.5 flex items-center gap-2 rounded-2xl bg-white px-3.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-ink">
          <IndianRupee size={22} className="shrink-0 text-ink" strokeWidth={2.5} />
          <input
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, '').slice(0, 6))}
            placeholder={String(expectedPerDay || 0)}
            aria-label={L(lang, 'मिली मजदूरी', 'Wage received')}
            className="kk-display h-14 w-full bg-transparent text-[28px] font-bold tabular-nums text-ink outline-none placeholder:text-ink/25"
          />
        </div>

        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => setAmount(String(expectedPerDay))}
            className="kk-tap min-h-12 flex-1 rounded-full bg-ink px-3 text-[12px] font-bold text-white shadow-card"
          >
            {L(lang, 'पूरा मिला', 'Paid in full')} · {inr(expectedPerDay)}
          </button>
          <button
            type="button"
            onClick={() => setAmount(String(Math.max(0, expectedPerDay - 200)))}
            className="kk-tap min-h-12 flex-1 rounded-full bg-white px-3 text-[12px] font-bold text-ink ring-1 ring-line"
          >
            {L(lang, '₹200 कम', '₹200 less')}
          </button>
        </div>

        <div className="mt-3">
          <Segmented
            lang={lang}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'cash', icon: Banknote, hi: 'नकद', en: 'Cash' },
              { value: 'upi', icon: Smartphone, hi: 'UPI', en: 'UPI' },
            ]}
          />
        </div>

        <div className="mt-3">
          <Button tone="saffron" icon={Lock} onClick={openPin} disabled={!amount}>
            {L(lang, 'पिन से पक्का करें', 'Confirm with PIN')}
          </Button>
        </div>

        {saved ? (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] font-bold text-proof">
            <Check size={14} strokeWidth={3} />
            {L(lang, 'हिसाब में जुड़ गया', 'Added to the ledger')}
          </p>
        ) : null}
      </Card>

      <div>
        <SectionHeading
          lang={lang}
          hi="पिछला हिसाब"
          en="Recent entries"
          icon={CalendarDays}
          className="mb-2 px-1"
          action={
            <span className="text-[11px] font-bold text-ink-soft">
              {L(lang, 'कुल', 'Total')}: {totals.days}
            </span>
          }
        />
        {wageLogs.length === 0 ? (
          <Card className="text-center text-[13px] font-semibold text-ink-soft">
            {L(lang, 'अभी कोई हिसाब नहीं। ऊपर पहला दिन जोड़ें।', 'No entries yet. Add the first day above.')}
          </Card>
        ) : (
          <ul className="space-y-2">
            {wageLogs.map((row) => {
              const short = Number(row.expected_wage_inr) - Number(row.paid_wage_inr) > 0;
              return (
                <li
                  key={row.client_id || `${row.work_date}-${row.paid_wage_inr}`}
                  className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card ring-1 ring-line/70"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      short
                        ? 'bg-[#ffdad6] text-[#93000a]'
                        : 'bg-[#d8f8e8] text-[#005137]'
                    }`}
                  >
                    {short ? (
                      <AlertTriangle size={18} strokeWidth={2.4} />
                    ) : row.payment_mode === 'upi' ? (
                      <Smartphone size={18} strokeWidth={2.4} />
                    ) : (
                      <Banknote size={18} strokeWidth={2.4} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-extrabold text-ink">
                      {shortDate(row.work_date, lang)} · {row.payment_mode === 'upi' ? 'UPI' : L(lang, 'नकद', 'Cash')}
                    </div>
                    <div className={`text-[11.5px] font-semibold ${short ? 'text-[#ba1a1a]' : 'text-ink-soft'}`}>
                      {short
                        ? L(
                            lang,
                            `${inr(Number(row.expected_wage_inr) - Number(row.paid_wage_inr))} कम (${inr(row.expected_wage_inr)} में से)`,
                            `${inr(Number(row.expected_wage_inr) - Number(row.paid_wage_inr))} short of ${inr(row.expected_wage_inr)}`
                          )
                        : L(lang, 'पूरा भुगतान पक्का', 'Paid in full')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="kk-display text-[17px] font-extrabold tabular-nums text-ink">
                      {inr(row.paid_wage_inr)}
                    </div>
                    <span
                      className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        short
                          ? 'bg-[#ffdad6] text-[#93000a]'
                          : 'bg-[#85f8c4] text-[#005137]'
                      }`}
                    >
                      {short ? L(lang, 'कम मिला', 'Shortfall') : L(lang, 'पक्का', 'Verified')}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Sheet
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        lang={lang}
        title={L(lang, 'पिन से पक्का करें', 'Confirm with PIN')}
      >
        <div className="rounded-2xl bg-white p-3 ring-1 ring-line">
          <div className="mb-2 flex items-center justify-between text-[13px] font-bold text-ink">
            <span>{L(lang, 'मिली मजदूरी', 'Wage received')}</span>
            <span className="text-lg font-black tabular-nums">{inr(amount || 0)}</span>
          </div>
          <div className="flex items-center justify-between text-[12px] font-semibold text-ink-soft">
            <span>{mode === 'upi' ? 'UPI' : L(lang, 'नकद', 'Cash')}</span>
            <span>{shortDate(new Date().toISOString(), lang)}</span>
          </div>
        </div>
        <div className="mt-3">
          <PinPad
            value={pin}
            onChange={(next) => {
              setPin(next);
              setPinError('');
            }}
            lang={lang}
            disabled={verifying}
          />
        </div>
        {pinError ? (
          <p className="mt-3 rounded-xl bg-alert-tint px-3 py-2 text-[12.5px] font-bold text-alert">
            {pinError}
          </p>
        ) : null}
        <div className="mt-3">
          <Button
            tone="emerald"
            icon={Check}
            onClick={confirmPayment}
            loading={verifying}
            disabled={pin.length !== 4 || verifying}
          >
            {L(lang, 'हिसाब में जोड़ें', 'Add to ledger')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
