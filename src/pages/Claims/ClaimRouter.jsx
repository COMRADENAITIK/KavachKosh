import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Download,
  FileText,
  Landmark,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import SpeakerButton from '../../components/SpeakerButton';
import { Button, Card, Segmented, SkeletonCard } from '../../components/ui';
import { useVoice } from '../../hooks/useVoice';
import { inr, L } from '../../components/lib/i18n';
import { compressImage } from '../../components/lib/media';
import { scanDocumentAndDraftClaim } from '../../ai/geminiService';
import { downloadClaimPdf } from '../../services/pdfClaim';
import { saveClaimLocal } from '../../db/localStore';
import { sanitizeText, sanitizeWageAmount, validateImageUpload } from '../../services/sanitize';
import { playProofSealed, playTap } from '../../services/soundFx';

/**
 * Page 4: File a Grievance Claim & Official PDF Generator.
 * Preserves image capture/upload validation, voice dictation, Gemini claim drafting,
 * bilingual preview tabs, and official jsPDF export.
 */
export default function ClaimRouter({
  lang,
  contract,
  worker,
  pendingClaim,
  onAiMode,
  onClaim,
  onSyncRequest,
}) {
  const { speak, startListening, stopListening, isListening, sttSupported } = useVoice();
  const cameraRef = useRef(null);
  const uploadRef = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [grievance, setGrievance] = useState('');
  const [processing, setProcessing] = useState(false);
  const [claim, setClaim] = useState(null);
  const [langTab, setLangTab] = useState(lang === 'hi-IN' ? 'hi' : 'en');
  const [error, setError] = useState('');
  const [pdfState, setPdfState] = useState('idle');

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  useEffect(() => {
    setLangTab(lang === 'hi-IN' ? 'hi' : 'en');
  }, [lang]);

  useEffect(() => {
    if (!pendingClaim?.amount) return;
    const dayTextEn = pendingClaim.days === 1 ? '1 day' : `${pendingClaim.days || ''} days`;
    setGrievance(
      L(
        lang,
        `मेरी ${pendingClaim.days || ''} दिन की मजदूरी ${inr(pendingClaim.amount)} अभी तक नहीं मिली। ठेकेदार भुगतान नहीं कर रहा।`,
        `My wages of ${inr(pendingClaim.amount)} for ${dayTextEn} have not been paid. The contractor is refusing to pay.`
      )
    );
  }, [pendingClaim, lang]);

  const attachImage = async (file) => {
    if (!file) return;
    const check = validateImageUpload(file);
    if (!check.ok) {
      setError(
        check.reason === 'too_large'
          ? L(lang, 'फ़ोटो 10 MB से छोटी चुनें।', 'Please choose an image smaller than 10 MB.')
          : L(lang, 'केवल JPG, PNG या WebP फ़ोटो अपलोड करें।', 'Please upload a valid JPG, PNG, or WebP image.')
      );
      return;
    }
    setError('');
    const optimized = await compressImage(file);
    setImageFile(optimized);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(optimized);
    });
    setClaim(null);
    setPdfState('idle');
  };

  const toggleVoice = () => {
    if (isListening) {
      stopListening();
      return;
    }
    const started = startListening(lang, (text, isFinal) => {
      setGrievance((prev) => (isFinal ? `${prev ? `${prev} ` : ''}${text}` : text));
      if (isFinal) stopListening();
    });
    if (!started) {
      setError(
        L(
          lang,
          'इस ब्राउज़र में आवाज़ पहचान नहीं है। नीचे लिख दें।',
          'Voice typing is unavailable in this browser. Please type instead.'
        )
      );
    }
  };

  const draftClaim = useCallback(async () => {
    const cleanGrievance = sanitizeText(grievance, { maxLength: 1200 });
    const fallbackText =
      cleanGrievance ||
      (contract?.daily_wage_inr
        ? L(
            lang,
            `ठेकेदार ${contract.employer_name} द्वारा बकाया मजदूरी का भुगतान नहीं किया गया।`,
            `Unpaid wages owed by contractor ${contract.employer_name}.`
          )
        : '');

    if (!fallbackText && !imageFile) {
      setError(L(lang, 'फोटो अपलोड करें या अपनी समस्या बोलें।', 'Upload photo proof or describe what happened.'));
      return null;
    }
    setProcessing(true);
    setError('');
    try {
      let result;
      try {
        result = await scanDocumentAndDraftClaim(imageFile, fallbackText, lang);
      } catch {
        result = {
          extracted_fields: {
            employer_name: contract?.employer_name || 'Ramesh Verma (Contractor)',
            work_type: contract?.work_type || 'Construction',
            daily_wage_inr: contract?.daily_wage_inr || 700,
            days_unpaid: pendingClaim?.days || 1,
            amount_disputed_inr: pendingClaim?.amount || contract?.daily_wage_inr || 200,
            document_detected: imageFile ? 'Uploaded site receipt' : 'Worker grievance statement',
          },
          claim_letter_en:
            'To, The Assistant Labour Commissioner (ALC). Subject: Non-payment of earned wages. I request recovery of my unpaid wages under the Payment of Wages Act.',
          claim_letter_hi:
            'सेवा में, सहायक श्रम आयुक्त (ALC)। विषय: बकाया मजदूरी का भुगतान। मेरी मेहनत की मजदूरी दिलाने की कृपा करें।',
          target_authority: 'Assistant Labour Commissioner (ALC)',
          _meta: { mode: 'demo' },
        };
      }

      const record = {
        ...result,
        claim_type: 'wage_theft',
        worker_name: sanitizeText(worker?.name, { maxLength: 100, allowNewlines: false }),
        worker_phone: worker?.phone || '',
        employer_name: sanitizeText(contract?.employer_name || result?.extracted_fields?.employer_name, {
          maxLength: 120,
          allowNewlines: false,
        }),
        work_type: sanitizeText(contract?.work_type, { maxLength: 100, allowNewlines: false }),
        location: sanitizeText(contract?.location, { maxLength: 120, allowNewlines: false }),
        grievance_text: fallbackText,
        amount_disputed_inr: sanitizeWageAmount(
          pendingClaim?.amount ?? result?.extracted_fields?.amount_disputed_inr ?? 0
        ),
        contract_client_id: contract?.client_id || null,
        contract_proof_hash: contract?.proof_hash || '',
        language: lang,
      };

      let savedRecord = record;
      try {
        savedRecord = (await saveClaimLocal(record)) || record;
      } catch {
        /* claim still renders from memory */
      }

      playProofSealed();
      setClaim(savedRecord);
      onClaim?.(savedRecord);
      onAiMode?.(result?._meta?.mode === 'live' ? 'live' : 'demo');
      onSyncRequest?.();
      return savedRecord;
    } catch {
      setError(L(lang, 'दावा नहीं बन पाया। दोबारा कोशिश करें।', 'Could not draft the claim. Please retry.'));
      return null;
    } finally {
      setProcessing(false);
    }
  }, [grievance, imageFile, lang, contract, worker, pendingClaim, onAiMode, onClaim, onSyncRequest]);

  const handleDownloadPdf = async () => {
    playTap();
    const targetClaim = claim || (await draftClaim());
    if (!targetClaim) return;
    try {
      downloadClaimPdf(
        {
          client_id: targetClaim.client_id,
          worker_name: targetClaim.worker_name,
          worker_phone: targetClaim.worker_phone,
          employer_name: targetClaim.employer_name,
          work_type: targetClaim.work_type,
          location: targetClaim.location,
          amount_disputed_inr: targetClaim.amount_disputed_inr,
          target_authority: targetClaim.target_authority,
          grievance_text: targetClaim.grievance_text,
          claim_letter_en: targetClaim.claim_letter_en,
          claim_letter_hi: targetClaim.claim_letter_hi,
          extracted_fields: targetClaim.extracted_fields,
        },
        targetClaim.contract_proof_hash || ''
      );
      setPdfState('done');
      playProofSealed();
      speak(L(lang, 'आधिकारिक दावा पीडीएफ डाउनलोड हो गई।', 'Official claim PDF downloaded.'), lang);
    } catch {
      setPdfState('error');
      setError(L(lang, 'पीडीएफ नहीं बनी। फिर कोशिश करें।', 'PDF could not be generated. Please retry.'));
    }
  };

  const authority =
    claim?.target_authority || L(lang, 'सहायक श्रम आयुक्त (ALC)', 'Assistant Labour Commissioner (ALC)');
  const letterHi = claim?.claim_letter_hi || '';
  const letterEn = claim?.claim_letter_en || '';
  const activeLetter = langTab === 'hi' ? letterHi : letterEn;

  return (
    <div className="space-y-2.5 px-4 pb-4 pt-3">
      <Card className="flex items-start justify-between gap-3 p-3.5">
        <div className="min-w-0 flex-1">
          <h1 className="text-[18.5px] font-bold leading-snug text-civic-deep">
            {L(lang, 'शिकायत दावा दर्ज करें', 'File a Grievance Claim')}
          </h1>
          <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-ink-soft">
            {L(
              lang,
              'फ़ोटो सबूत अपलोड करें या अपनी बात बोलें',
              'Upload photo proof or speak what happened'
            )}
          </p>
        </div>
        <SpeakerButton
          lang={lang}
          tone="solid"
          text={L(
            lang,
            'कागज़ की फोटो खींचें या अपनी बात बोलकर आधिकारिक दावा पीडीएफ डाउनलोड करें।',
            'Upload photo proof or speak your grievance, then download your official claim PDF.'
          )}
        />
      </Card>

      {/* 2-Column Evidence Tiles */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          className="kk-tap kk-surface flex min-h-[92px] flex-col items-center justify-center gap-1 rounded-card border border-line bg-white p-2.5 text-center shadow-card hover:bg-canvas/50"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-civic-soft text-civic">
            <Camera size={20} strokeWidth={2.2} />
          </span>
          <span className="text-[13.5px] font-bold leading-tight text-civic-deep">
            {L(lang, 'फोटो खींचें', 'Take Photo')}
          </span>
          <span className="text-[11px] font-medium text-ink-soft">
            {L(lang, 'रसीद या कागज़', 'Scan receipt or paper')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => uploadRef.current?.click()}
          className="kk-tap kk-surface flex min-h-[92px] flex-col items-center justify-center gap-1 rounded-card border border-line bg-white p-2.5 text-center shadow-card hover:bg-canvas/50"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-civic-soft text-civic">
            <FileText size={20} strokeWidth={2.2} />
          </span>
          <span className="text-[13.5px] font-bold leading-tight text-civic-deep">
            {L(lang, 'फ़ाइल चुनें', 'Choose File')}
          </span>
          <span className="text-[11px] font-medium text-ink-soft">JPG, PNG or WebP</span>
        </button>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => attachImage(event.target.files?.[0])}
      />
      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => attachImage(event.target.files?.[0])}
      />

      {preview ? (
        <div className="kk-surface relative overflow-hidden rounded-card border border-line">
          <img src={preview} alt={L(lang, 'दस्तावेज़', 'Document')} className="h-40 w-full object-cover" />
          <button
            type="button"
            onClick={() => {
              setPreview('');
              setImageFile(null);
            }}
            className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-civic-deep/85 text-white"
            aria-label={L(lang, 'फोटो हटाएं', 'Remove photo')}
          >
            <RotateCcw size={16} strokeWidth={2.5} />
          </button>
          <span className="absolute bottom-2 left-2 rounded-full bg-proof px-2.5 py-0.5 text-[11px] font-bold text-white">
            {L(lang, 'तैयार', 'Attached')}
          </span>
        </div>
      ) : null}

      {/* Speak Your Grievance */}
      <Card className="p-3.5">
        <h2 className="text-[15px] font-bold leading-snug text-civic-deep">
          {L(lang, 'अपनी समस्या बोलें', 'Speak Your Grievance')}
        </h2>
        <div className="kk-field-box mt-1.5 rounded-xl border border-line bg-canvas p-2 focus-within:border-civic focus-within:bg-white">
          <textarea
            value={grievance}
            onChange={(event) => setGrievance(event.target.value)}
            rows={2}
            placeholder={L(
              lang,
              'जैसे: मेरी 1 दिन की ₹200 मजदूरी अभी तक नहीं मिली। ठेकेदार पैसे देने से मना कर रहा है।',
              'e.g. My wages for 1 day have not been paid. The contractor is refusing to pay.'
            )}
            className="w-full resize-none bg-transparent text-[13px] font-medium leading-relaxed text-ink outline-none placeholder:text-ink/40"
          />
        </div>

        <button
          type="button"
          data-kk-cta="saffron"
          onClick={toggleVoice}
          disabled={!sttSupported && isListening}
          className={`kk-tap mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-[14.5px] font-bold text-white ${
            isListening ? 'bg-alert' : 'bg-saffron hover:bg-saffron-deep'
          }`}
        >
          {isListening ? <MicOff size={18} strokeWidth={2.4} /> : <Mic size={18} strokeWidth={2.4} />}
          {isListening
            ? L(lang, 'सुनना बंद करें', 'Stop Listening')
            : L(lang, 'बोलकर बताएं', 'Speak Instead of Typing')}
        </button>
      </Card>

      {processing ? (
        <SkeletonCard
          lang={lang}
          hi="AI दस्तावेज़ पढ़कर दावा लिख रहा है…"
          en="AI is drafting your official claim…"
          rows={3}
        />
      ) : null}

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-alert/25 bg-alert-tint px-3.5 py-3 text-[13px] font-bold leading-snug text-alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* 4px Civic Blue Left-Bordered ROUTED AUTHORITY Card */}
      <Card className="border border-line border-l-4 border-l-civic p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-ink-soft">
            <Landmark size={14} className="text-civic" strokeWidth={2.3} />
            <span>{L(lang, 'भेजा जाने वाला विभाग · ROUTED TO', 'ROUTED TO')}</span>
          </div>
          {claim?.amount_disputed_inr ? (
            <span className="kk-pill rounded-full border border-alert/25 bg-alert-tint px-2.5 py-0.5 text-[11px] font-bold text-alert tabular-nums">
              {inr(claim.amount_disputed_inr)}
            </span>
          ) : null}
        </div>

        <h3 className="mt-1.5 text-[16px] font-extrabold leading-snug text-civic-deep">{authority}</h3>
        <p className="mt-0.5 text-[12.5px] font-medium text-ink-soft">
          {L(
            lang,
            'समाधान पोर्टल (labour.gov.in) · मजदूरी विवाद',
            'Samadhan Portal (labour.gov.in) · Wage Dispute'
          )}
        </p>

        <div className="mt-3 space-y-2">
          <Button
            tone="civic"
            icon={pdfState === 'done' ? Check : Download}
            onClick={handleDownloadPdf}
            loading={processing}
            disabled={processing}
          >
            {pdfState === 'done'
              ? L(lang, 'आधिकारिक दावा PDF डाउनलोड हुई', 'Official Claim PDF Downloaded')
              : L(lang, 'आधिकारिक दावा PDF डाउनलोड करें', 'Download Official Claim PDF')}
          </Button>

          {!claim && (grievance.trim() || imageFile) ? (
            <button
              type="button"
              data-kk-outline="true"
              onClick={draftClaim}
              disabled={processing}
              className="kk-tap flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-[13px] font-bold text-civic"
            >
              <Sparkles size={15} strokeWidth={2.3} />
              {L(lang, 'AI से द्विभाषी दावा पत्र देखें', 'Preview Bilingual Letter (AI)')}
            </button>
          ) : null}
        </div>
      </Card>

      {/* Bilingual Letter Preview once generated */}
      {claim ? (
        <Card className="kk-fade">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-civic-deep">
              {L(lang, 'आधिकारिक दावा पत्र', 'Official Claim Letter')}
            </h3>
            <SpeakerButton lang={lang} text={activeLetter} tone="soft" size="sm" />
          </div>

          <div className="mt-2.5">
            <Segmented
              lang={lang}
              value={langTab}
              onChange={setLangTab}
              options={[
                { value: 'hi', icon: Landmark, hi: 'हिन्दी', en: 'Hindi' },
                { value: 'en', icon: FileText, hi: 'अंग्रेज़ी', en: 'English' },
              ]}
            />
          </div>

          <pre className="kk-mono mt-2.5 max-h-52 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-canvas p-3 text-[12px] font-medium leading-relaxed text-ink">
{activeLetter || L(lang, 'पत्र तैयार नहीं हुआ।', 'No letter was generated.')}
          </pre>

          <button
            type="button"
            data-kk-outline="true"
            onClick={() => {
              setClaim(null);
              setPdfState('idle');
            }}
            className="kk-tap mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-[13px] font-bold text-ink-soft"
          >
            <RotateCcw size={15} strokeWidth={2.3} />
            {L(lang, 'नया दावा तैयार करें', 'Reset Claim Draft')}
          </button>
        </Card>
      ) : null}
    </div>
  );
}
