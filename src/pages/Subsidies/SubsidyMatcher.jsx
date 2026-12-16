import { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  Search,
} from 'lucide-react';
import SpeakerButton from '../../components/SpeakerButton';
import { Button, Card, SkeletonCard } from '../../components/ui';
import { useVoice } from '../../hooks/useVoice';
import { isHindi, L } from '../../components/lib/i18n';
import schemes from '../../data/schemes.json';
import { matchWelfareSchemes } from '../../ai/geminiService';
import { sanitizeWageAmount } from '../../services/sanitize';
import { playProofSealed, playTap } from '../../services/soundFx';

const OCCUPATIONS = [
  { value: 'construction', hi: 'निर्माण', en: 'Construction' },
  { value: 'domestic', hi: 'घरेलू काम', en: 'Domestic' },
  { value: 'gig', hi: 'गिग', en: 'Gig' },
  { value: 'vendor', hi: 'ठेला', en: 'Vendor' },
  { value: 'agriculture', hi: 'खेती', en: 'Farm' },
  { value: 'driver', hi: 'ड्राइवर', en: 'Driver' },
];

function offlineMatch(profile) {
  const age = Number(profile.age) || 30;
  const income = Number(profile.monthly_income_inr) || 12000;
  return schemes
    .map((scheme) => {
      const eligibility = scheme.eligibility || {};
      let score = 56;
      if (age >= (eligibility.age_min ?? 0) && age <= (eligibility.age_max ?? 120)) score += 20;
      else score -= 35;
      if (eligibility.max_monthly_income_inr && income <= eligibility.max_monthly_income_inr) score += 12;
      if ((eligibility.occupations || []).includes(profile.occupation)) score += 16;
      if (scheme.id === 'onorc' && profile.migrant) score += 12;
      if (scheme.id === 'mgnrega' && !profile.rural) score -= 20;
      return {
        scheme_id: scheme.id,
        name_en: scheme.name_en,
        name_hi: scheme.name_hi,
        category: scheme.category,
        eligibility_score: Math.max(10, Math.min(98, score)),
        matched_reasons: [eligibility.summary_en || 'Unorganised worker'],
        spoken_explanation_hi: `${scheme.name_hi}: ${scheme.benefit_summary_hi} ज़रूरी कागज़: ${(scheme.documents_needed || []).join(', ')}।`,
        spoken_explanation_en: `${scheme.name_en}: ${scheme.benefit_summary_en} Documents: ${(scheme.documents_needed || []).join(', ')}.`,
        documents_needed: scheme.documents_needed || [],
        official_portal: scheme.official_portal,
        benefit_summary_en: scheme.benefit_summary_en,
        benefit_summary_hi: scheme.benefit_summary_hi,
      };
    })
    .sort((a, b) => b.eligibility_score - a.eligibility_score);
}

/**
 * Page 5: Government Welfare Schemes Matcher.
 * Clean occupation chips, labeled Age & Income inputs, Migrant/Rural pills,
 * saffron Find My Schemes CTA, and 4px India Green matched schemes card.
 */
export default function SubsidyMatcher({ lang, contract, onAiMode }) {
  const { speak } = useVoice();
  const defaultIncome = useMemo(() => {
    const wage = Number(contract?.daily_wage_inr || 0);
    return wage > 0 ? Math.min(25000, wage * 24) : 16800;
  }, [contract]);

  const initialProfile = useMemo(
    () => ({
      occupation: 'construction',
      age: 32,
      monthly_income_inr: defaultIncome,
      rural: false,
      migrant: true,
      state: 'Uttar Pradesh',
    }),
    [defaultIncome]
  );

  const [profile, setProfile] = useState(initialProfile);
  const [results, setResults] = useState(() => ({
    list: offlineMatch(initialProfile),
    mode: 'offline',
  }));
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const setField = (key, value) => setProfile((prev) => ({ ...prev, [key]: value }));

  const findSchemes = useCallback(async () => {
    playTap();
    setLoading(true);
    setError('');
    const normalizedProfile = {
      ...profile,
      age: Math.max(14, Math.min(110, Number(profile.age) || 30)),
      monthly_income_inr: sanitizeWageAmount(profile.monthly_income_inr || 12000, { min: 0, max: 500000 }),
    };
    try {
      let payload;
      try {
        payload = await matchWelfareSchemes(normalizedProfile, schemes, lang);
      } catch {
        payload = { ranked_schemes: offlineMatch(normalizedProfile), _meta: { mode: 'demo' } };
      }
      const list = payload?.ranked_schemes?.length ? payload.ranked_schemes : offlineMatch(normalizedProfile);
      const enriched = list.map((item) => {
        const source = schemes.find((scheme) => scheme.id === item.scheme_id) || {};
        return {
          ...source,
          ...item,
          benefit_summary_en: item.benefit_summary_en || source.benefit_summary_en,
          benefit_summary_hi: item.benefit_summary_hi || source.benefit_summary_hi,
        };
      });
      setResults({
        list: enriched,
        summaryHi: payload?.summary_spoken_hi,
        summaryEn: payload?.summary_spoken_en,
        mode: payload?._meta?.mode || 'demo',
      });
      onAiMode?.(payload?._meta?.mode === 'live' ? 'live' : 'demo');
      playProofSealed();
    } catch {
      setError(L(lang, 'योजनाएं नहीं मिल पाईं। दोबारा कोशिश करें।', 'Could not load schemes. Please retry.'));
    } finally {
      setLoading(false);
    }
  }, [profile, lang, onAiMode]);

  const visibleSchemes = useMemo(() => {
    if (!results?.list?.length) return [];
    return showAll ? results.list : results.list.slice(0, 2);
  }, [results, showAll]);

  return (
    <div className="space-y-3 px-4 pb-5 pt-3.5">
      <Card className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[19px] font-bold leading-snug text-civic-deep">
            {L(lang, 'सरकारी कल्याण योजनाएं', 'Government Welfare Schemes')}
          </h1>
          <p className="mt-0.5 text-[13px] font-medium leading-snug text-ink-soft">
            {L(
              lang,
              'अपने काम के अनुसार मुफ़्त सरकारी लाभ खोजें',
              'Match your work profile to free public benefits'
            )}
          </p>
        </div>
        <SpeakerButton
          lang={lang}
          tone="solid"
          text={L(
            lang,
            'अपना काम चुनें और मेरी योजनाएं खोजें दबाएं। हर योजना को सुन भी सकते हैं।',
            'Select your work type and tap Find My Schemes. Every scheme has voice guidance.'
          )}
        />
      </Card>

      {/* Profile Selector Card */}
      <Card>
        <h2 className="text-[15.5px] font-bold text-civic-deep">
          {L(lang, 'अपना काम चुनें', 'Select Your Work')}
        </h2>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {OCCUPATIONS.map((option) => {
            const active = profile.occupation === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setField('occupation', option.value)}
                className={`kk-tap inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${
                  active
                    ? 'bg-civic text-white shadow-card'
                    : 'border border-line bg-white text-ink hover:bg-canvas'
                }`}
              >
                {active ? <Check size={14} strokeWidth={2.8} /> : null}
                {L(lang, option.hi, option.en)}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="kk-age-input" className="block text-[12.5px] font-semibold text-ink-soft">
              {L(lang, 'उम्र', 'Age')}
            </label>
            <div className="kk-field-box mt-1 flex h-12 items-center rounded-xl border border-line bg-white px-3 focus-within:border-civic">
              <input
                id="kk-age-input"
                inputMode="numeric"
                value={profile.age}
                onChange={(event) =>
                  setField('age', event.target.value.replace(/\D/g, '').slice(0, 3) || '')
                }
                className="kk-display w-full bg-transparent text-[16px] font-bold tabular-nums text-ink outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="kk-income-input" className="block text-[12.5px] font-semibold text-ink-soft">
              {L(lang, 'मासिक आय', 'Monthly Income')}
            </label>
            <div className="kk-field-box mt-1 flex h-12 items-center gap-1 rounded-xl border border-line bg-white px-3 focus-within:border-civic">
              <span className="font-bold text-ink">₹</span>
              <input
                id="kk-income-input"
                inputMode="numeric"
                value={profile.monthly_income_inr}
                onChange={(event) =>
                  setField('monthly_income_inr', event.target.value.replace(/\D/g, '').slice(0, 6) || '')
                }
                className="kk-display w-full bg-transparent text-[16px] font-bold tabular-nums text-ink outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { key: 'migrant', hi: 'प्रवासी', en: 'Migrant' },
            { key: 'rural', hi: 'गाँव', en: 'Rural' },
          ].map((flag) => {
            const active = Boolean(profile[flag.key]);
            return (
              <button
                key={flag.key}
                type="button"
                aria-pressed={active}
                onClick={() => setField(flag.key, !active)}
                className={`kk-tap inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${
                  active
                    ? 'bg-proof text-white shadow-card'
                    : 'border border-line bg-white text-ink-soft hover:bg-canvas'
                }`}
              >
                {active ? <Check size={14} strokeWidth={2.8} /> : null}
                {L(lang, flag.hi, flag.en)}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5">
          <Button tone="saffron" icon={Search} onClick={findSchemes} loading={loading} disabled={loading}>
            {L(lang, 'मेरी योजनाएं खोजें', 'Find My Schemes')}
          </Button>
        </div>
      </Card>

      {loading ? (
        <SkeletonCard
          lang={lang}
          hi="आपके लिए योजनाएं खोज रहे हैं…"
          en="Matching schemes to your profile…"
          rows={3}
        />
      ) : null}

      {error ? (
        <p className="rounded-xl border border-alert/25 bg-alert-tint px-3.5 py-3 text-[13px] font-bold text-alert">
          {error}
        </p>
      ) : null}

      {/* 4px India Green Left-Bordered Eligible Schemes Card */}
      {results?.list?.length ? (
        <Card className="kk-fade border border-line border-l-4 border-l-proof p-4">
          <div className="flex items-center gap-2 text-[15.5px] font-extrabold text-proof">
            <Check size={18} strokeWidth={2.8} className="shrink-0" />
            <span>
              {L(
                lang,
                `${results.list.length} पात्र योजनाएं मिलीं`,
                `${results.list.length} Eligible Schemes Found`
              )}
            </span>
          </div>

          <div className="mt-3 divide-y divide-line">
            {visibleSchemes.map((item) => {
              const title = isHindi(lang) ? item.name_hi : item.name_en;
              const benefit = isHindi(lang)
                ? item.benefit_summary_hi || item.spoken_explanation_hi
                : item.benefit_summary_en || item.spoken_explanation_en;
              const audio = isHindi(lang)
                ? item.spoken_explanation_hi || item.benefit_summary_hi
                : item.spoken_explanation_en || item.benefit_summary_en;

              return (
                <div key={item.scheme_id || item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14.5px] font-bold leading-snug text-civic-deep">{title}</h3>
                      <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-ink-soft">{benefit}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="kk-pill rounded-full border border-proof/25 bg-proof-tint px-2.5 py-1 text-[11.5px] font-bold text-proof">
                        {L(lang, 'पात्र', 'Eligible')}
                      </span>
                      <SpeakerButton
                        lang={lang}
                        size="sm"
                        tone="solid"
                        text={audio}
                        label={L(lang, `${title} सुनें`, `Listen to ${title}`)}
                      />
                    </div>
                  </div>

                  {showAll ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      {(item.documents_needed || []).length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {(item.documents_needed || []).slice(0, 3).map((doc) => (
                            <span
                              key={doc}
                              className="rounded-md border border-line bg-canvas px-2 py-0.5 text-[10.5px] font-semibold text-ink-soft"
                            >
                              {doc}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {item.official_portal ? (
                        <a
                          href={item.official_portal}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[12px] font-bold text-civic underline"
                        >
                          {L(lang, 'आधिकारिक पोर्टल', 'Official Portal')}
                          <ExternalLink size={12} />
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {results.list.length > 2 ? (
            <button
              type="button"
              onClick={() => {
                playTap();
                setShowAll((prev) => !prev);
                if (!showAll) {
                  speak(
                    L(
                      lang,
                      `सभी ${results.list.length} पात्र योजनाएं दिखा रहे हैं।`,
                      `Showing all ${results.list.length} eligible schemes.`
                    ),
                    lang
                  );
                }
              }}
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas/60 text-[13.5px] font-bold text-civic-deep hover:bg-canvas"
            >
              <span>
                {showAll
                  ? L(lang, 'केवल मुख्य योजनाएं दिखाएं', 'Show Top Schemes')
                  : L(lang, `सभी ${results.list.length} योजनाएं देखें`, `View All ${results.list.length} Schemes`)}
              </span>
              <ArrowRight size={15} strokeWidth={2.4} />
            </button>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
