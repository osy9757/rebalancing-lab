// REPORT.md 생성: report-data.json + committee.json 을 읽어 보고서 조립 (재현 가능)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const R = (p) => JSON.parse(readFileSync(resolve(__dirname, p), 'utf8'));
const D = R('../src/data/report-data.json');
const C = R('../src/data/committee.json');

const f = (x, dp = 1) => (x * 100).toFixed(dp) + '%';
const sgn = (x, dp = 1) => (x >= 0 ? '+' : '') + (x * 100).toFixed(dp);
const T = D.tickers;
const V = C.verdicts;
const get = (s) => T.find((t) => t.symbol === s);

const RATINGS = ['CORE', 'SATELLITE', 'TACTICAL', 'NEUTRAL', 'AVOID'];
const byRating = Object.fromEntries(RATINGS.map((r) => [r, T.filter((t) => V[t.symbol]?.rating === r)]));
const catList = (r) => byRating[r].map((t) => t.symbol).join(', ');

// 카테고리 집계
const cats = {};
for (const t of T) (cats[t.category] ??= []).push(t);
const catOrder = ['에너지', '산업재·소재', '반도체·시클리컬', '금융', '테마 ETF', '변동성 성장주', '방어·저변동성', '브로드 베이스라인'];
const mean = (a, fn) => a.reduce((s, x) => s + fn(x), 0) / a.length;

const posPrem = T.filter((t) => t.common.rebalPremium > 0).length;
const top = [...T].sort((a, b) => b.common.rebalPremium - a.common.rebalPremium);
const worst = [...T].sort((a, b) => a.common.rebalPremium - b.common.rebalPremium);

let md = '';
const w = (s) => (md += s + '\n');

w(`# 50:50 리밸런싱 전략 — 적합 종목 선별 & 전수 백테스트 보고서`);
w('');
w(`> 생성일 ${C.generatedAt} · 데이터 Yahoo Finance(분할조정 종가+배당) · 공통 비교창 ${D.commonStart}~ · 분석엔진 자체 백테스터(42개 단위테스트 통과)`);
w(`> 방법론: vibe-investing 스킬(§1 멀티-LLM 투자위원회 · §2 ARDS 다차원 · §8 스트레스테스트)`);
w('');
w(`---`);
w('');

// 1. 요약
w(`## 1. 요약 (Executive Summary)`);
w('');
w(`**검증 대상 전략**은 목표 주식비중 50%를 정해두고 가격이 일정 밴드(기본 ±10%)만큼 움직일 때마다 하락 시 매수·상승 시 매도해 50:50으로 되돌리는 **변동성 하베스팅 리밸런싱**이다. 본질은 Shannon's Demon 류의 리밸런싱 보너스(≈σ²/2) 수확이다.`);
w('');
w(`후보 **${T.length}개 종목**(고변동 시클리컬·테마 ETF·변동성 성장주·방어주·브로드)을 전수 백테스트했다. 핵심 발견:`);
w('');
w(`1. **위험감소는 보편적, 수익 하베스팅은 선택적.** 50:50은 ${T.length}개 전 종목에서 MDD를 ${f(Math.min(...T.map(t=>t.common.mddReduction)),0)}~${f(Math.max(...T.map(t=>t.common.mddReduction)),0)} 균일하게 줄였다(현금 50% 효과). 그러나 *순수 리밸런싱 프리미엄*(threshold − static 50:50, 평균노출 동일)이 양(+)인 종목은 **${posPrem}/${T.length}개뿐**이다.`);
w(`2. **하베스트를 만드는 건 '추세 없는 큰 진동(평균회귀)'이지 raw 변동성이 아니다.** corr(프리미엄, 변동성) = **−0.38**(음수). 최고변동 종목(NVDA·AMD·MU vol 48~60%)이 오히려 프리미엄 최악인데, 강한 변동성에 강한 세속 추세가 동반됐기 때문이다.`);
w(`3. **'시클리컬 = 평균회귀'는 함정.** 2015~ 반도체(${f(mean(cats['반도체·시클리컬'],x=>x.common.rebalPremium))} 평균 프리미엄)는 시클리컬 외피였지만 실제로는 AI 세속추세였다(NVDA ${sgn(get('NVDA').common.rebalPremium)}, AMD ${sgn(get('AMD').common.rebalPremium)}%p).`);
w(`4. **에너지가 본진.** 에너지 카테고리 평균 프리미엄 **${sgn(mean(cats['에너지'],x=>x.common.rebalPremium))}%p**로 최고 — 유가 사이클의 큰 진동을 수확.`);
w('');
w(`**투자위원회 최종 분류:** CORE ${byRating.CORE.length} · SATELLITE ${byRating.SATELLITE.length} · TACTICAL ${byRating.TACTICAL.length} · NEUTRAL ${byRating.NEUTRAL.length} · AVOID ${byRating.AVOID.length}.`);
w('');
w(`- 🟢 **CORE (${byRating.CORE.length}):** ${catList('CORE')} — 분산 ETF, 양 창 모두 +프리미엄 + 위험조정 개선, 단일종목 꼬리리스크 없음`);
w(`- 🔵 **SATELLITE (${byRating.SATELLITE.length}):** ${catList('SATELLITE')} — 최고 프리미엄이나 과거 존립위기(생존편향) → 바스켓 필수`);
w(`- 🟡 **TACTICAL (${byRating.TACTICAL.length}):** ${catList('TACTICAL')} — 레짐 취약(전체창 부호 반전)`);
w(`- ⚪ **NEUTRAL (${byRating.NEUTRAL.length}):** ${catList('NEUTRAL')} — 저변동, 위험감소만`);
w(`- 🔴 **AVOID (${byRating.AVOID.length}):** ${catList('AVOID')} — 세속 추세주, 리밸런싱이 가치 파괴`);
w('');

// 2. 방법론
w(`## 2. 방법론`);
w('');
w(`### 2.1 데이터`);
w(`- Yahoo Finance 일봉. 매매가 = **분할조정 종가**(분할 가짜점프 제거), 배당은 ex-div일에 현금 입금. '매수후보유(총수익)' 벤치마크만 배당재투자(adjClose) 사용.`);
w(`- 공통 비교창 **${D.commonStart}~현재**(전 종목 존재). 종목별 전체기간(fullRebalPremium)도 병기해 레짐 견고성 점검.`);
w('');
w(`### 2.2 적합성 측정 — 리밸런싱 프리미엄 (핵심)`);
w('`리밸런싱 프리미엄 = CAGR(threshold 50:50) − CAGR(static 50:50, 무리밸런싱)`');
w('');
w(`두 전략은 **평균 주식노출이 동일(≈50%)**하므로 차이는 오직 '적극 리밸런싱(저가매수·고가매도)'의 효과만 분리한다. >0이면 변동성 하베스트가 실제 가치 창출, <0이면 추세주를 일찍 팔아 손실. 보조지표로 분산비율 VR20(평균회귀), Calmar/Sharpe 개선(매수후보유 대비), MDD 감소를 함께 계산. 합성 점수 = z(프리미엄) + z(Calmar개선) + 0.5·z(변동성).`);
w('');
w(`### 2.3 투자위원회 (vibe-investing §1)`);
w(`4개 페르소나(규율 리스크매니저·퀀트 오버레이·알파 헌터·매크로 리스크오피서)가 동일 정량데이터를 각자 렌즈로 평가 → PM이 합의 프로토콜(≥2 동의 + 양 창 + 생존우량 = CORE)로 최종 등급·확신도·합의수준 산출.`);
w('');

// 3. 핵심 발견 - 카테고리 집계
w(`## 3. 핵심 발견 (정량)`);
w('');
w(`### 3.1 카테고리별 평균 (공통창 ${D.commonStart}~)`);
w('');
w(`| 분류 | n | 평균 변동성 | 평균 리밸프리미엄 | 평균 Calmar개선 | 평균 MDD감소 |`);
w(`|---|--:|--:|--:|--:|--:|`);
for (const c of catOrder) {
  const a = cats[c]; if (!a) continue;
  w(`| ${c} | ${a.length} | ${f(mean(a,x=>x.common.vol))} | **${sgn(mean(a,x=>x.common.rebalPremium),2)}%p** | ${mean(a,x=>x.common.calmarUplift).toFixed(3)} | ${f(mean(a,x=>x.common.mddReduction))} |`);
}
w('');
w(`> 에너지·산업재 시클리컬만 양(+), 반도체·변동성성장주·브로드는 음(−). 방어주는 ≈0(하베스트할 변동성 자체가 적음).`);
w('');
w(`### 3.2 상관관계 — 변동성은 적합성의 지표가 아니다`);
w(`- corr(리밸프리미엄, 변동성) = **−0.38** → 고변동이 곧 유리하지 않다. 변동성에 추세가 동반되면 독.`);
w(`- 적합성을 가르는 건 **장기 평균회귀(추세 없이 제자리로 돌아오는 진동)**. 대표 사례 KWEB: 2020 폭등 후 −80% 폭락으로 round-trip → 매수후보유 ${f(get('KWEB').common.buyHold.cagr)} CAGR(제자리)인데 50:50 리밸런싱은 ${f(get('KWEB').common.threshold.cagr)}로 진동을 수확.`);
w('');
w(`### 3.3 상·하위 5종`);
w('');
w(`| 적합 상위 | 프리미엄 | | 부적합 하위 | 프리미엄 |`);
w(`|---|--:|---|---|--:|`);
for (let i = 0; i < 5; i++) {
  w(`| ${top[i].symbol} ${top[i].name} | ${sgn(top[i].common.rebalPremium,2)}%p | | ${worst[i].symbol} ${worst[i].name} | ${sgn(worst[i].common.rebalPremium,2)}%p |`);
}
w('');

// 4. 위원회 판정
w(`## 4. 투자위원회 판정`);
w('');
w(`### 4.1 종합 결론`);
w('');
for (const para of C.overallThesis.split('\n\n')) w('> ' + para + '\n>');
w('');
w(`### 4.2 4페르소나 요지`);
w('');
for (const p of C.perspectives) {
  w(`**${p.lens.split('—')[0].trim()}**`);
  w(`> ${p.thesis}`);
  w('');
}
w(`### 4.3 최종 등급 (확신도·합의수준·근거)`);
w('');
w(`| 종목 | 등급 | 확신 | 합의 | 근거 |`);
w(`|---|---|--:|---|---|`);
const ratingEmoji = { CORE: '🟢', SATELLITE: '🔵', TACTICAL: '🟡', NEUTRAL: '⚪', AVOID: '🔴' };
const ordered = RATINGS.flatMap((r) => byRating[r].sort((a, b) => (V[b.symbol].conviction - V[a.symbol].conviction)));
for (const t of ordered) {
  const v = V[t.symbol];
  w(`| **${t.symbol}** ${t.name} | ${ratingEmoji[v.rating]} ${v.rating} | ${v.conviction} | ${v.consensus} | ${v.rationale} |`);
}
w('');

// 5. 전체 순위
w(`## 5. 전체 적합성 순위 (공통창 ${D.commonStart}~, 합성점수 순)`);
w('');
w(`| # | 종목 | 분류 | 등급 | 변동성 | VR20 | 리밸프리미엄 | thr CAGR | static CAGR | 매수보유 CAGR | Calmar개선 | MDD감소 | 거래 |`);
w(`|--:|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|`);
T.forEach((t, i) => {
  const c = t.common; const v = V[t.symbol];
  w(`| ${i+1} | **${t.symbol}** | ${t.category} | ${ratingEmoji[v.rating]} | ${f(c.vol)} | ${c.varianceRatio.toFixed(2)} | ${sgn(c.rebalPremium,2)}%p | ${f(c.threshold.cagr)} | ${f(c.staticCagr)} | ${f(c.buyHold.cagr)} | ${c.calmarUplift>=0?'+':''}${c.calmarUplift.toFixed(2)} | ${f(c.mddReduction)} | ${c.threshold.trades} |`);
});
w('');

// 6. CORE/SATELLITE 전수 테스트
w(`## 6. CORE · SATELLITE 종목 전수 테스트 (16개 전략)`);
w('');
w(`각 종목에 16개 전략(가격밴드 스윕·허용오차·지지선타이밍·정기·벤치마크)을 전수 적용. ⭐ = 기본 전략(밴드 10%).`);
const detailPicks = T.filter((t) => ['CORE', 'SATELLITE'].includes(V[t.symbol]?.rating))
  .sort((a, b) => RATINGS.indexOf(V[a.symbol].rating) - RATINGS.indexOf(V[b.symbol].rating));
for (const t of detailPicks) {
  const v = V[t.symbol];
  w('');
  w(`##### ${t.symbol} · ${t.name} — ${v.rating} (확신 ${v.conviction}/10, ${v.consensus})`);
  w(`> ${v.rationale}`);
  w('');
  w(`*공통창 ${t.commonStart}~${t.fullEnd} · 벤치마크 매수후보유(총수익) CAGR ${f(t.common.buyHold.cagr)} / MDD ${f(t.common.buyHold.mdd)} · 50:50고정 CAGR ${f(t.common.staticCagr)}*`);
  w('');
  w(`| 전략 | CAGR | 변동성 | MDD | 샤프 | 칼마 | 얼서 | 거래 | vs매수보유 |`);
  w(`|---|--:|--:|--:|--:|--:|--:|--:|--:|`);
  for (const s of t.strategies) {
    const star = s.id === 'threshold-10' ? ' ⭐' : '';
    w(`| ${s.label}${star} | ${f(s.cagr)} | ${f(s.vol)} | ${f(s.mdd)} | ${s.sharpe.toFixed(2)} | ${s.calmar.toFixed(2)} | ${s.ulcer.toFixed(1)} | ${s.trades} | ${sgn(s.excessCagrVsBH)}% |`);
  }
}

// 7. 스트레스 테스트
w(`## 7. 스트레스 테스트 & 한계 (vibe-investing §8)`);
w('');
C.stressCaveats.forEach((c, i) => w(`${i + 1}. ${c}\n`));

// 8. 포트폴리오 권고
w(`## 8. 포트폴리오 운용 권고`);
w('');
w('> ' + C.portfolioRecommendation.replace(/\(\d+\)/g, '\n> $&'));
w('');

// 9. 결론
w(`## 9. 결론`);
w('');
w(`50:50 리밸런싱은 **모든 변동자산의 위험을 절반으로** 줄이는 강력한 디리스킹 도구이나, **수익을 더하는 '하베스트 알파'는 평균회귀(추세 없는 진동) 자산에서만** 실현된다(${posPrem}/${T.length}). 종목 선택의 본질은 '높은 변동성'이 아니라 '추세 없이 되돌아오는가'이며, 이를 단일종목으로 추구하면 생존편향이라는 보상받지 못하는 꼬리위험을 떠안는다. 따라서 위원회의 규율적 결론은 **분산 ETF(KWEB·XLE)를 하베스트 CORE로, 시클리컬 단일종목은 바스켓 SATELLITE로, 세속 추세주(NVDA·AMD·QQQ 등)는 리밸런싱 슬리브에서 하드 제외**다.`);
w('');
w(`---`);
w(`*면책: 교육·연구용 백테스트. 과거 성과는 미래를 보장하지 않으며 투자 권유가 아님. 단일레짐(2015~)·생존자 표본의 한계를 본문 §7에 명시.*`);

const outPath = resolve(__dirname, '../REPORT.md');
writeFileSync(outPath, md);
console.log(`✓ REPORT.md written: ${md.length} chars, ${md.split('\n').length} lines`);
