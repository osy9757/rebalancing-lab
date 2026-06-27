// 계단식 우하향에서 50:50 리밸런싱의 수학적 거동 — 폐형식 도출을 엔진으로 검증
import { runBacktest, DEFAULT_CONFIG } from '../src/lib/backtest/engine';
import type { Bars, BacktestConfig, StrategyParams } from '../src/lib/types';

const f = (x: number) => '$' + x.toLocaleString('en-US', { maximumFractionDigits: 0 });
const pc = (x: number) => (x * 100).toFixed(2) + '%';

function mkBars(close: number[], div?: number[]): Bars {
  const dates = close.map((_, i) => new Date(Date.UTC(2000, 0, 1) + i * 86400000).toISOString().slice(0, 10));
  return { dates, close, div: div ?? close.map(() => 0) };
}
function cfg(strategy: StrategyParams, over: Partial<BacktestConfig> = {}): BacktestConfig {
  return { ...DEFAULT_CONFIG, costBps: 0, strategy, ...over };
}

const band = 0.1; // 리밸런싱 밴드 10%
const d = 0.12; // 매 스텝 가격 변동 12% (밴드보다 크게 → 매 스텝 깔끔히 발동, fp 경계 회피)
const INIT = 10000;

// ── 1) 단조 계단하락: 매 스텝 가격 ×(1-d), → 원금의 ~1% ──
console.log('═══ 1) 단조 계단하락 (가격 100 → ~1, 매 스텝 −12%, 밴드 10%, 비용0) ═══');
const nDown = 36;
const decline = Array.from({ length: nDown + 1 }, (_, i) => 100 * (1 - d) ** i);
console.log(`최종가격 = 시작가의 ${pc((1 - d) ** nDown)} (주식 $10k → ${f(INIT * (1 - d) ** nDown)} 상당)\n`);

const bars1 = mkBars(decline);
const thr1 = runBacktest(bars1, cfg({ kind: 'threshold', band }), 'X');
const stat1 = runBacktest(bars1, cfg({ kind: 'static' }), 'X');
const bh1 = runBacktest(bars1, cfg({ kind: 'buyHold' }), 'X');

// 폐형식 예측 (스텝 변동 d 기준)
const thrCF = INIT * (1 - d / 2) ** nDown;            // 리밸런싱 total ×(1-d/2)/스텝
const statCF = INIT * (0.5 * (1 - d) ** nDown + 0.5); // 정적: 주식반쪽만 하락
const bhCF = INIT * (1 - d) ** nDown;                 // 100% 주식

console.log('전략             | 엔진 최종      | 폐형식 예측    | 최종 현금   | 최종 주식비중');
const lastCashThr = thr1.trades[thr1.trades.length - 1].cash;
const lastShThr = thr1.trades[thr1.trades.length - 1].shares;
console.log(`50:50 리밸런싱   | ${f(thr1.value[nDown]).padEnd(13)} | ${f(thrCF).padEnd(13)} | ${f(lastCashThr).padEnd(10)} | ${pc(thr1.weight[nDown])}`);
console.log(`50:50 정적(무리밸)| ${f(stat1.value[nDown]).padEnd(13)} | ${f(statCF).padEnd(13)} | (현금 $5,000 고정) | ${pc(stat1.weight[nDown])}`);
console.log(`매수후보유(100%) | ${f(bh1.value[nDown]).padEnd(13)} | ${f(bhCF).padEnd(13)} | $0`);
console.log(`\n핵심: 리밸런싱 현금은 0이 아니라 항상 '남은 자산의 50%'(=${f(lastCashThr)})로 유지. 그러나`);
console.log(`리밸런싱(${f(thr1.value[nDown])}) < 정적(${f(stat1.value[nDown])}) — 떨어지는 칼날을 계속 매수해 현금쿠션을 '소진'한 결과.`);

// 누적 매수 금액 (떨어지는 칼날에 쏟아부은 현금)
const totalBuys = thr1.trades.filter((t) => t.side === 'buy').reduce((s, t) => s + t.notional, 0);
console.log(`리밸런싱이 하락 중 누적 매수에 투입한 현금 = ${f(totalBuys)} (초기 주식매수 $5,000 + 추가 ${f(totalBuys - 5000)})`);

// 스텝당 감소율 검증
console.log(`\n스텝당 total 감소율: 엔진 ${pc(1 - thr1.value[1] / thr1.value[0])} vs 폐형식 d/2=${pc(d / 2)} ✓`);

// ── 2) 완전 왕복 (하락 후 동일경로 회복) ──
console.log('\n═══ 2) 완전 왕복 (1%까지 하락 후 100%로 회복, 비용0) ═══');
const up = Array.from({ length: nDown }, (_, i) => decline[nDown] / (1 - d) ** (i + 1));
const roundtrip = [...decline, ...up];
const N = roundtrip.length - 1;
const bars2 = mkBars(roundtrip);
const thr2 = runBacktest(bars2, cfg({ kind: 'threshold', band }), 'X');
const stat2 = runBacktest(bars2, cfg({ kind: 'static' }), 'X');
const bh2 = runBacktest(bars2, cfg({ kind: 'buyHold' }), 'X');
// 폐형식: 왕복 1회 = total ×(2-d)²/(4(1-d))
const wigglePerRT = (2 - d) ** 2 / (4 * (1 - d));
const thr2CF = INIT * wigglePerRT ** nDown;
console.log(`가격은 제자리로 복귀(시작=끝). 그런데:`);
console.log(`50:50 리밸런싱   | ${f(thr2.value[N])} (${pc(thr2.value[N] / INIT - 1)}) | 폐형식 ${f(thr2CF)}  ← 변동성 수확(harvest)`);
console.log(`50:50 정적       | ${f(stat2.value[N])} (${pc(stat2.value[N] / INIT - 1)})`);
console.log(`매수후보유       | ${f(bh2.value[N])} (${pc(bh2.value[N] / INIT - 1)})`);
console.log(`왕복 1회당 수확율 = ${pc(wigglePerRT - 1)} (Shannon's Demon 펌프). 가격이 제자리여도 리밸런싱만 +${pc(thr2.value[N] / INIT - 1)}.`);

// ── 3) 추세필터(지지선 이탈 매수보류)가 단조하락을 어떻게 방어하나 ──
console.log('\n═══ 3) 더 나은 방법 ①: 추세필터(SMA 이탈 시 매수보류) — 단조하락 방어 ═══');
const bars3 = mkBars(decline);
const trend = runBacktest(bars3, cfg({ kind: 'trendFiltered', band, smaWindow: 10, mode: 'defensive' }), 'X');
console.log(`추세필터(SMA10 방어): 최종 ${f(trend.value[nDown])} vs 순수리밸런싱 ${f(thr1.value[nDown])} vs 정적 ${f(stat1.value[nDown])}`);
console.log(`→ 가격이 추세선 아래면 '떨어지는 칼날' 매수를 보류 → 현금 보존(정적에 근접). 매수 ${trend.trades.filter(t=>t.side==='buy').length}회 vs 순수 ${thr1.trades.filter(t=>t.side==='buy').length}회.`);

// ── 4) 더 나은 방법 ②: CPPI (하락할수록 디리스킹) — 인라인 시뮬 ──
console.log('\n═══ 4) 더 나은 방법 ②: CPPI (floor 보호, 하락 시 주식 축소) — 단조하락 방어 ═══');
function cppi(close: number[], { initial = INIT, floorPct = 0.5, m = 3, band = 0.1 } = {}) {
  const floor = initial * floorPct;
  let shares = 0, cash = initial;
  let value = initial;
  for (let i = 0; i < close.length; i++) {
    const p = close[i];
    const stock = shares * p;
    const total = stock + cash;
    const cushion = Math.max(0, total - floor);
    const targetW = Math.min(1, Math.max(0, (m * cushion) / total));
    const curW = total > 0 ? stock / total : 0;
    if (i === 0 || Math.abs(curW - targetW) > band) {
      const targetStock = targetW * total;
      let delta = targetStock - stock;
      if (delta > 0) delta = Math.min(delta, cash); // 매수 현금한도
      shares += delta / p;
      cash -= delta;
    }
    value = shares * p + cash;
  }
  return value;
}
const cppiDecline = cppi(decline);
console.log(`CPPI(floor 50%, m=3): 단조하락 최종 ${f(cppiDecline)} vs 순수리밸런싱 ${f(thr1.value[nDown])}`);
console.log(`→ 하락할수록 주식을 '줄여' floor를 지킴(리밸런싱의 정반대). 단, 왕복 회복장에선 수확을 포기(아래).`);
const cppiRT = cppi(roundtrip);
console.log(`CPPI 왕복: ${f(cppiRT)} (${pc(cppiRT / INIT - 1)}) vs 리밸런싱 왕복 ${f(thr2.value[N])} (${pc(thr2.value[N]/INIT-1)}) — CPPI는 회복 수확을 놓침(추세장 유리/횡보장 불리, Perold-Sharpe).`);
