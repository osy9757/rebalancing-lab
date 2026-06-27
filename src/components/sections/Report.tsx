import { useMemo, useState } from 'react';
import {
  REPORT,
  COMMITTEE,
  RATING_ORDER,
  RATING_META,
  type Rating,
  type ReportTicker,
} from '../../data/report';
import { Card, SectionHeader, Chip, cn } from '../ui';
import { fmtPct } from '../../lib/format';

const RATING_COLOR: Record<Rating, string> = {
  CORE: '#00C896',
  SATELLITE: '#3182F6',
  TACTICAL: '#C99A00',
  NEUTRAL: '#8B95A1',
  AVOID: '#F04452',
};
const EMOJI: Record<Rating, string> = { CORE: '🟢', SATELLITE: '🔵', TACTICAL: '🟡', NEUTRAL: '⚪', AVOID: '🔴' };

const CAT_ORDER = [
  '에너지', '산업재·소재', '반도체·시클리컬', '금융', '테마 ETF', '변동성 성장주', '방어·저변동성', '브로드 베이스라인',
];

function RatingBadge({ r, small }: { r: Rating; small?: boolean }) {
  return (
    <Chip tone={RATING_META[r].tone} className={small ? 'text-[10px] px-1.5 py-0.5' : ''}>
      {r}
    </Chip>
  );
}

// ── 리밸런싱 프리미엄 다이버징 바 ───────────────────────────────────────
function PremiumBars({ tickers }: { tickers: ReportTicker[] }) {
  const sorted = useMemo(() => [...tickers].sort((a, b) => b.common.rebalPremium - a.common.rebalPremium), [tickers]);
  const maxAbs = Math.max(...sorted.map((t) => Math.abs(t.common.rebalPremium)), 0.001);
  return (
    <div className="space-y-[3px]">
      {sorted.map((t) => {
        const p = t.common.rebalPremium;
        const wpct = (Math.abs(p) / maxAbs) * 50;
        const color = RATING_COLOR[t.verdict?.rating ?? 'NEUTRAL'];
        return (
          <div key={t.symbol} className="flex items-center gap-2 text-[12px]" title={t.name}>
            <span className="w-11 text-right font-bold tnum text-gray-700 shrink-0">{t.symbol}</span>
            <div className="flex-1 relative h-[14px]">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gray-200" />
              {p >= 0 ? (
                <div className="absolute left-1/2 top-0 h-full rounded-r-[3px]" style={{ width: `${wpct}%`, background: color }} />
              ) : (
                <div className="absolute right-1/2 top-0 h-full rounded-l-[3px]" style={{ width: `${wpct}%`, background: color }} />
              )}
            </div>
            <span className={cn('w-16 text-right tnum font-semibold shrink-0', p >= 0 ? 'text-toss-green' : 'text-toss-red')}>
              {fmtPct(p, 2, true)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function KeyStat({ value, label, sub, color }: { value: string; label: string; sub?: string; color?: string }) {
  return (
    <Card className="p-4">
      <div className="text-[12px] text-gray-500 font-medium mb-1">{label}</div>
      <div className="text-[24px] font-bold tracking-tight tnum" style={{ color: color ?? '#191F28' }}>{value}</div>
      {sub && <div className="text-[12px] text-gray-400 mt-0.5">{sub}</div>}
    </Card>
  );
}

export function Report() {
  const T = REPORT.tickers;
  const [openLens, setOpenLens] = useState(false);

  const posPrem = T.filter((t) => t.common.rebalPremium > 0).length;
  const byRating = useMemo(() => {
    const m: Record<Rating, ReportTicker[]> = { CORE: [], SATELLITE: [], TACTICAL: [], NEUTRAL: [], AVOID: [] };
    for (const t of T) m[t.verdict?.rating ?? 'NEUTRAL'].push(t);
    return m;
  }, [T]);

  const cats = useMemo(() => {
    const m: Record<string, ReportTicker[]> = {};
    for (const t of T) (m[t.category] ??= []).push(t);
    const mean = (a: ReportTicker[], f: (x: ReportTicker) => number) => a.reduce((s, x) => s + f(x), 0) / a.length;
    return CAT_ORDER.filter((c) => m[c]).map((c) => ({
      cat: c,
      n: m[c].length,
      vol: mean(m[c], (x) => x.common.vol),
      prem: mean(m[c], (x) => x.common.rebalPremium),
      mdd: mean(m[c], (x) => x.common.mddReduction),
    }));
  }, [T]);
  const maxCatPrem = Math.max(...cats.map((c) => Math.abs(c.prem)), 0.001);

  return (
    <section id="report" className="scroll-mt-24">
      <SectionHeader
        eyebrow="투자 리포트 · vibe-investing"
        title="어떤 종목이 50:50 리밸런싱에 적합한가"
        desc={`후보 ${T.length}개 종목을 전수 백테스트하고 멀티-LLM 투자위원회로 선별했습니다. 핵심 측정치는 '리밸런싱 프리미엄'(threshold − static 50:50)으로, 평균 주식노출이 같은 두 전략의 차이라 순수 하베스팅 효과만 분리합니다.`}
      />

      {/* 핵심 발견 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <KeyStat value={`${posPrem} / ${T.length}`} label="양(+)의 프리미엄 종목" sub="하베스트가 실제 가치 창출" color="#00C896" />
        <KeyStat value="−0.38" label="corr(프리미엄, 변동성)" sub="고변동 ≠ 적합" color="#F04452" />
        <KeyStat value="+1.9%p" label="에너지 평균 프리미엄" sub="유가 사이클 = 본진" color="#3182F6" />
        <KeyStat value="32~49%" label="MDD 감소 (전 종목)" sub="위험감소는 보편적" />
      </div>

      {/* 등급 분포 */}
      <Card className="p-5 mb-5">
        <div className="font-bold text-gray-900 mb-3">투자위원회 최종 분류</div>
        <div className="flex flex-wrap gap-2 mb-3">
          {RATING_ORDER.map((r) => (
            <div key={r} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-50">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: RATING_COLOR[r] }} />
              <span className="font-bold text-[14px] text-gray-900">{r}</span>
              <span className="text-[13px] text-gray-500 tnum">{byRating[r].length}</span>
            </div>
          ))}
        </div>
        <div className="space-y-1.5 text-[13px]">
          {RATING_ORDER.map((r) => (
            <div key={r} className="flex gap-2">
              <span className="shrink-0">{EMOJI[r]}</span>
              <span className="font-bold text-gray-800 w-[78px] shrink-0">{r}</span>
              <span className="text-gray-400 shrink-0 hidden sm:inline w-[1px]">·</span>
              <span className="text-gray-600">
                <span className="text-gray-400">{RATING_META[r].desc} — </span>
                {byRating[r].map((t) => t.symbol).join(', ')}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* 프리미엄 다이버징 차트 + 카테고리 */}
      <div className="grid lg:grid-cols-2 gap-5 mb-5">
        <Card className="p-5">
          <div className="font-bold text-gray-900 mb-1">리밸런싱 프리미엄 (종목별)</div>
          <div className="text-[12px] text-gray-400 mb-3">threshold − static 50:50 CAGR · 색상 = 위원회 등급 · 공통창 {REPORT.commonStart}~</div>
          <PremiumBars tickers={T} />
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <div className="font-bold text-gray-900 mb-1">카테고리별 평균 프리미엄</div>
            <div className="text-[12px] text-gray-400 mb-3">시클리컬(에너지·산업재)만 양(+), 추세군은 음(−)</div>
            <div className="space-y-2">
              {cats.map((c) => (
                <div key={c.cat} className="flex items-center gap-2 text-[12px]">
                  <span className="w-24 text-gray-600 shrink-0 truncate">{c.cat}</span>
                  <div className="flex-1 relative h-[14px]">
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gray-200" />
                    {c.prem >= 0 ? (
                      <div className="absolute left-1/2 top-0 h-full rounded-r-[3px] bg-toss-green" style={{ width: `${(Math.abs(c.prem) / maxCatPrem) * 50}%` }} />
                    ) : (
                      <div className="absolute right-1/2 top-0 h-full rounded-l-[3px] bg-toss-red" style={{ width: `${(Math.abs(c.prem) / maxCatPrem) * 50}%` }} />
                    )}
                  </div>
                  <span className={cn('w-14 text-right tnum font-semibold shrink-0', c.prem >= 0 ? 'text-toss-green' : 'text-toss-red')}>
                    {fmtPct(c.prem, 2, true)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5 bg-toss-blueLight border-toss-blue/20">
            <div className="font-bold text-gray-900 mb-2">한 줄 결론</div>
            <p className="text-[14px] text-gray-700 leading-relaxed">
              50:50 리밸런싱은 <b>모든 변동자산의 위험을 절반으로</b> 줄이지만, <b>수익을 더하는 하베스트 알파는 평균회귀(추세 없는 진동) 자산에서만</b> 실현됩니다.
              종목 선택의 본질은 '높은 변동성'이 아니라 <b>'추세 없이 되돌아오는가'</b>입니다.
            </p>
          </Card>
        </div>
      </div>

      {/* 위원회 판정 카드 (CORE/SATELLITE/TACTICAL) */}
      <div className="mb-5">
        <div className="font-bold text-gray-900 mb-3 text-[17px]">위원회 판정 · 근거</div>
        <div className="space-y-3">
          {(['CORE', 'SATELLITE', 'TACTICAL'] as Rating[]).map((r) => (
            <Card key={r} className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-3 h-3 rounded-full" style={{ background: RATING_COLOR[r] }} />
                <span className="font-bold text-gray-900">{r}</span>
                <RatingBadge r={r} />
                <span className="text-[12px] text-gray-400">{RATING_META[r].desc}</span>
              </div>
              <div className="space-y-2.5">
                {byRating[r]
                  .sort((a, b) => (b.verdict?.conviction ?? 0) - (a.verdict?.conviction ?? 0))
                  .map((t) => (
                    <div key={t.symbol} className="flex gap-3">
                      <div className="shrink-0 w-[120px]">
                        <div className="font-bold text-gray-900 tnum text-[14px]">{t.symbol}</div>
                        <div className="text-[11px] text-gray-400">{t.name}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">확신 {t.verdict?.conviction}/10 · {t.verdict?.consensus}</div>
                      </div>
                      <p className="text-[13px] text-gray-600 leading-relaxed flex-1">{t.verdict?.rationale}</p>
                    </div>
                  ))}
              </div>
            </Card>
          ))}
          {/* NEUTRAL / AVOID 요약 */}
          <div className="grid sm:grid-cols-2 gap-3">
            {(['NEUTRAL', 'AVOID'] as Rating[]).map((r) => (
              <Card key={r} className="p-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-3 h-3 rounded-full" style={{ background: RATING_COLOR[r] }} />
                  <span className="font-bold text-gray-900">{r}</span>
                  <span className="text-[12px] text-gray-400">{byRating[r].length}종목</span>
                </div>
                <p className="text-[13px] text-gray-500 mb-2">{RATING_META[r].desc}</p>
                <div className="flex flex-wrap gap-1.5">
                  {byRating[r].map((t) => (
                    <span key={t.symbol} className="toss-chip bg-gray-100 text-gray-600 tnum">
                      {t.symbol} <span className="text-gray-400 ml-1">{fmtPct(t.common.rebalPremium, 1, true)}</span>
                    </span>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* 전체 순위표 */}
      <Card className="p-5 mb-5 overflow-x-auto">
        <div className="font-bold text-gray-900 mb-3">전체 적합성 순위 (합성점수 순, 공통창 {REPORT.commonStart}~)</div>
        <table className="w-full text-[12.5px] tnum min-w-[680px]">
          <thead>
            <tr className="text-gray-400 border-b border-gray-100">
              <th className="text-left font-semibold py-2 pl-1">#</th>
              <th className="text-left font-semibold">종목</th>
              <th className="text-left font-semibold">등급</th>
              <th className="text-right font-semibold">변동성</th>
              <th className="text-right font-semibold">VR20</th>
              <th className="text-right font-semibold">리밸프리미엄</th>
              <th className="text-right font-semibold">thr CAGR</th>
              <th className="text-right font-semibold">매수보유</th>
              <th className="text-right font-semibold">MDD감소</th>
              <th className="text-right font-semibold pr-1">거래</th>
            </tr>
          </thead>
          <tbody>
            {T.map((t, i) => (
              <tr key={t.symbol} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="py-1.5 pl-1 text-gray-400">{i + 1}</td>
                <td className="font-bold text-gray-900">{t.symbol}<span className="text-gray-400 font-normal ml-1 hidden md:inline">{t.name}</span></td>
                <td><RatingBadge r={t.verdict?.rating ?? 'NEUTRAL'} small /></td>
                <td className="text-right text-gray-600">{fmtPct(t.common.vol, 0)}</td>
                <td className="text-right text-gray-500">{t.common.varianceRatio.toFixed(2)}</td>
                <td className={cn('text-right font-bold', t.common.rebalPremium >= 0 ? 'text-toss-green' : 'text-toss-red')}>
                  {fmtPct(t.common.rebalPremium, 2, true)}
                </td>
                <td className="text-right text-gray-700">{fmtPct(t.common.threshold.cagr, 1)}</td>
                <td className="text-right text-gray-400">{fmtPct(t.common.buyHold.cagr, 1)}</td>
                <td className="text-right text-gray-500">{fmtPct(t.common.mddReduction, 0)}</td>
                <td className="text-right text-gray-500 pr-1">{t.common.threshold.trades}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* 종합 견해 + 4페르소나 */}
      <Card className="p-5 mb-5">
        <div className="font-bold text-gray-900 mb-3">위원회 종합 견해</div>
        <div className="space-y-2.5 text-[14px] text-gray-700 leading-relaxed">
          {COMMITTEE.overallThesis.split('\n\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <button onClick={() => setOpenLens((v) => !v)} className="mt-4 text-[13px] font-semibold text-toss-blue hover:underline">
          {openLens ? '4개 페르소나 관점 접기 ▲' : '4개 페르소나 관점 펼치기 ▼'}
        </button>
        {openLens && (
          <div className="mt-3 grid md:grid-cols-2 gap-3">
            {COMMITTEE.perspectives.map((p, i) => (
              <div key={i} className="p-3.5 rounded-xl bg-gray-50">
                <div className="font-bold text-gray-800 text-[13px] mb-1.5">{p.lens.split('—')[0].trim()}</div>
                <p className="text-[12.5px] text-gray-600 leading-relaxed">{p.thesis}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 스트레스 테스트 + 권고 */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-5 bg-toss-redLight border-toss-red/15">
          <div className="font-bold text-gray-900 mb-3">⚠️ 스트레스 테스트 & 한계</div>
          <ol className="space-y-2 text-[13px] text-gray-700 leading-relaxed list-decimal pl-4">
            {COMMITTEE.stressCaveats.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ol>
        </Card>
        <Card className="p-5">
          <div className="font-bold text-gray-900 mb-3">📋 포트폴리오 운용 권고</div>
          <p className="text-[13px] text-gray-700 leading-relaxed whitespace-pre-line">
            {COMMITTEE.portfolioRecommendation.replace(/\((\d)\)/g, '\n($1)')}
          </p>
        </Card>
      </div>

      <p className="text-[12px] text-gray-400 mt-6 leading-relaxed">
        면책: 교육·연구용 백테스트입니다. 과거 성과는 미래를 보장하지 않으며 투자 권유가 아닙니다. 모든 프리미엄은 단일레짐(2015~)·생존자 표본에서 계산됐으며, 단일종목 시클리컬은 생존편향으로 꼬리위험이 과소평가됩니다. 전체 보고서는 저장소의 <code className="text-gray-500">REPORT.md</code> 참조.
      </p>
    </section>
  );
}
