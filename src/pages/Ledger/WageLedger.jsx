import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarDays,
  Check,
  IndianRupee,
  Lock,
  Plus,
  Smartphone,
} from 'lucide-react';
import PinPad from '../../components/PinPad';
import SpeakerButton from '../../components/SpeakerButton';
import { Button, Card, Segmented, Sheet, StatTile } from '../../components/ui';
import { inr, L, shortDate } from '../../components/lib/i18n';
import { saveWageLogLocal } from '../../db/localStore';
import { generatePinSalt, hashPin, verifyPin } from '../../services/cryptoProof';
import { sanitizeWageAmount } from '../../services/sanitize';
import { playProofSealed, playTap, playTheftAlert } from '../../services/soundFx';

/**
 * Page 3: Daily Wage Ledger with 4px left-bordered Wage Theft Alert,
 * 3-column KVS/MyGov stat tiles, quick chips, Cash/UPI toggle, and PIN confirmation.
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
    };
  }, [wageLogs]);

  const shortfallText = L(
    lang,
    `मजदूरी चोरी अलर्ट। ${inr(totals.shortfall)} रुपये कम मिले हैं। दावा दर्ज करें।`,
    `Wage theft alert. ${inr(totals.shortfall)} short paid. File claim in 1 tap.`
  );

  const latestShort = wageLogs.find((row) => Number(row.expected_wage_inr) > Number(row.paid_wage_inr));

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
        /* ledger continues cleanly in memory when IndexedDB is unavailable */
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
      <div className="space-y-3 px-4 pb-5 pt-3.5">
        <Card className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[19px] font-bold leading-snug text-civic-deep">
              {L(lang, 'मजदूरी का हिसाब', 'Wage Ledger')}
            </h1>
            <p className="mt-1 text-[13px] font-medium leading-snug text-ink-soft">
              {L(
                lang,
                'पहले समझौता रिकॉर्ड करें, फिर रोज का हिसाब लिखें।',
                'Record an agreement first, then track daily wages here.'
              )}
            </p>
          </div>
          <SpeakerButton
            lang={lang}
            tone="solid"
            text={L(lang, 'पहले समझौता रिकॉर्ड करें।', 'Record an agreement first.')}
          />
        </Card>
        <Button tone="civic" icon={Plus} onClick={onGoRecord}>
          {L(lang, 'समझौता रिकॉर्ड करें', 'Record Agreement')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 pb-5 pt-3.5">
      {/* 4px Crimson Left-Bordered Wage Theft Alert */}
      {totals.shortfall > 0 ? (
        <section
          aria-live="polite"
          className="kk-seal-in kk-surface rounded-card border border-alert/25 border-l-4 border-l-alert bg-alert-tint p-3.5 shadow-card"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-alert text-white">
                <AlertTriangle size={15} strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <h2 className="text-[14.5px] font-bold leading-snug text-alert">
                  {L(
                    lang,
                    `मजदूरी चोरी अलर्ट: ${inr(totals.shortfall)} कम मिले`,
                    `Wage Theft Alert: ${inr(totals.shortfall)} Short Paid`
                  )}
                </h2>
                <p className="mt-0.5 text-[12.5px] font-medium text-ink">
                  {latestShort
                    ? L(
                        lang,
                        `${shortDate(latestShort.work_date, lang)} दर्ज · ${inr(latestShort.expected_wage_inr)} तय, ${inr(latestShort.paid_wage_inr)} मिले`,
                        `${shortDate(latestShort.work_date, lang)} entry · ${inr(latestShort.expected_wage_inr)} promised, ${inr(latestShort.paid_wage_inr)} received`
                      )
                    : L(
                        lang,
                        `${inr(totals.promised)} तय, ${inr(totals.paid)} मिले`,
                        `${inr(totals.promised)} promised, ${inr(totals.paid)} received`
                      )}
                </p>
              </div>
            </div>
            <SpeakerButton lang={lang} text={shortfallText} tone="light" size="sm" />
          </div>

          <button
            type="button"
            onClick={() => onFileClaim?.({ amount: totals.shortfall, days: totals.days })}
            className="kk-tap mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-alert px-4 text-[13.5px] font-bold text-white shadow-card hover:bg-red-800"
          >
            {L(lang, '1 टैप में दावा करें', 'File Claim in 1 Tap')}
            <ArrowRight size={16} strokeWidth={2.6} />
          </button>
        </section>
      ) : null}

      {/* 3-Column KVS/MyGov Stat Counters */}
      <div className="grid grid-cols-3 gap-2">
        <StatTile label={L(lang, 'तय राशि', 'PROMISED')} value={inr(totals.promised)} tone="civic" />
        <StatTile label={L(lang, 'मिला', 'PAID')} value={inr(totals.paid)} tone="emerald" />
        <StatTile
          label={L(lang, 'बाकी', 'DUE')}
          value={inr(totals.shortfall)}
          tone={totals.shortfall > 0 ? 'crimson' : 'civic'}
        />
      </div>

      {/* Log Today's Wage Form */}
      <Card>
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-[17px] font-bold leading-snug text-civic-deep">
              {L(lang, 'आज की मजदूरी जोड़ें', "Log Today's Wage")}
            </h1>
            <p className="text-[12px] font-medium text-ink-soft">
              {contract.employer_name} · {inr(expectedPerDay)}/{L(lang, 'दिन', 'day')}
            </p>
          </div>
          <SpeakerButton
            lang={lang}
            tone="solid"
            text={L(
              lang,
              `आज की मिली मजदूरी लिखें और पिन से पक्का करें। तय मजदूरी ${inr(expectedPerDay)} रुपये है।`,
              `Enter today's received wage and confirm with PIN. Agreed wage is ${inr(expectedPerDay)}.`
            )}
          />
        </div>

        <label htmlFor="kk-wage-input" className="mt-3 block text-[13px] font-semibold text-ink-soft">
          {L(lang, 'मिली राशि (₹)', 'Amount Received (₹)')}
        </label>
        <div className="kk-field-box mt-1.5 flex h-13 items-center gap-2 rounded-xl border border-line bg-white px-3 focus-within:border-civic focus-within:ring-2 focus-within:ring-civic/20">
          <IndianRupee size={20} className="shrink-0 text-ink-soft" strokeWidth={2.4} />
          <input
            id="kk-wage-input"
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, '').slice(0, 6))}
            placeholder={String(expectedPerDay || 0)}
            className="kk-display h-full w-full bg-transparent text-[26px] font-extrabold tabular-nums text-civic-deep outline-none placeholder:text-ink/25"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAmount(String(expectedPerDay))}
            className="kk-tap inline-flex min-h-11 items-center gap-1.5 rounded-full border border-proof/30 bg-proof-tint px-3.5 text-[13px] font-bold text-proof"
          >
            <Check size={14} strokeWidth={2.8} />
            {L(lang, 'पूरा मिला', 'Paid in full')}
          </button>
          <button
            type="button"
            onClick={() => setAmount(String(Math.max(0, expectedPerDay - 200)))}
            className="kk-tap inline-flex min-h-11 items-center rounded-full border border-alert/30 bg-alert-tint px-3.5 text-[13px] font-bold text-alert"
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
          <Button tone="civic" icon={Lock} onClick={openPin} disabled={!amount}>
            {L(lang, 'पिन से पक्का करें', 'Confirm with PIN')}
          </Button>
        </div>

        {saved ? (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[12.5px] font-bold text-proof">
            <Check size={15} strokeWidth={2.8} />
            {L(lang, 'हिसाब में जुड़ गया', 'Added to the ledger')}
          </p>
        ) : null}
      </Card>

      {/* Recent Entries */}
      <div>
        <div className="mb-2 flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-bold text-civic-deep">
            {L(lang, 'पिछला हिसाब', 'Recent Entries')}
          </h2>
          <span className="text-[12px] font-semibold text-ink-soft">
            {L(lang, 'कुल', 'Total')}: {totals.days}
          </span>
        </div>

        {wageLogs.length === 0 ? (
          <Card className="text-center text-[13px] font-medium text-ink-soft">
            {L(lang, 'अभी कोई हिसाब नहीं। ऊपर पहला दिन जोड़ें।', 'No entries yet. Add the first day above.')}
          </Card>
        ) : (
          <ul className="space-y-2">
            {wageLogs.map((row) => {
              const gap = Number(row.expected_wage_inr) - Number(row.paid_wage_inr);
              const short = gap > 0;
              return (
                <li
                  key={row.client_id || `${row.work_date}-${row.paid_wage_inr}`}
                  className="kk-surface flex items-center gap-3 rounded-card border border-line bg-white p-3 shadow-card"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                      short
                        ? 'border-alert/25 bg-alert-tint text-alert'
                        : 'border-civic/20 bg-civic-soft text-civic'
                    }`}
                  >
                    <CalendarDays size={18} strokeWidth={2.2} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-bold text-ink">
                      {shortDate(row.work_date, lang)} · {row.payment_mode === 'upi' ? 'UPI' : L(lang, 'नकद', 'Cash')}
                    </div>
                    <div className="truncate text-[12px] font-medium text-ink-soft">
                      {short
                        ? L(lang, `${inr(gap)} कम (${inr(row.expected_wage_inr)} में से)`, 'Daily Wage Entry')
                        : L(lang, 'दैनिक मजदूरी दर्ज · पूरा भुगतान', 'Daily Wage Entry')}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 text-right">
                    <span className="kk-display text-[16px] font-extrabold tabular-nums text-ink">
                      {inr(row.paid_wage_inr)}
                    </span>
                    <span
                      className={`kk-pill rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        short
                          ? 'bg-alert-tint text-alert border border-alert/25'
                          : 'bg-proof-tint text-proof border border-proof/25'
                      }`}
                    >
                      {short ? `-${inr(gap)}` : L(lang, 'पक्का', 'Full')}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* PIN Confirmation Bottom Sheet */}
      <Sheet
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        lang={lang}
        title={L(lang, 'पिन से पक्का करें', 'Confirm with PIN')}
      >
        <div className="kk-surface rounded-xl border border-line bg-white p-3">
          <div className="mb-1.5 flex items-center justify-between text-[13.5px] font-bold text-ink">
            <span>{L(lang, 'मिली मजदूरी', 'Wage received')}</span>
            <span className="text-lg font-extrabold tabular-nums text-civic-deep">{inr(amount || 0)}</span>
          </div>
          <div className="flex items-center justify-between text-[12px] font-medium text-ink-soft">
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
          <p className="mt-3 rounded-xl border border-alert/25 bg-alert-tint px-3 py-2 text-[12.5px] font-bold text-alert">
            {pinError}
          </p>
        ) : null}

        <div className="mt-3">
          <Button
            tone="civic"
            icon={Check}
            onClick={confirmPayment}
            loading={verifying}
            disabled={pin.length !== 4 || verifying}
          >
            {L(lang, 'हिसाब में जोड़ें', 'Add to Ledger')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
