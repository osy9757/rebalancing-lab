// 우량주에 50:50 리밸런싱 vs 추세필터 vs CPPI 비교 (2000~, 닷컴·GFC·2020·2022 포함)
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PriceSeries, StrategyParams, BacktestResult } from '../src/lib/types';
import { runStrategy, runBuyHoldTotalReturn } from '../src/lib/analysis';

const __dirname = dirname(fileURLToPath(import.meta.url));
const load = (s: string): PriceSeries =>
  JSON.parse(readFileSync(resolve(__dirname, `../data/universe/${s}.json`), 'utf8'));

const START = '2000-01-01';
const f = (x: number, dp = 1) => (x * 100).toFixed(dp);

// 우량주 (대형 ETF + 개별 우량주)
const BLUE = ['SPY', 'QQQ', 'AAPL', 'MSFT', 'JNJ', 'KO', 'PG', 'WMT', 'JPM', 'BRK-B'];

interface Strat { key: string; params: StrategyParams | 'buyHoldTR'; }
const STRATS: Strat[] = [
  { key: '매수후보유', params: 'buyHoldTR' },
  { key: '50:50리밸', params: { kind: 'threshold', band: 0.1 } },
  { key: '추세필터(SMA200방어)', params: { kind: 'trendFiltered', band: 0.1, smaWindow: 200, mode: 'defensive' } },
  { key: 'CPPI(m2,바닥50%)', params: { kind: 'cppi', multiplier: 2, floorPct: 0.5, band: 0.05 } },
  { key: 'CPPI(m2,바닥75%)', params: { kind: 'cppi', multiplier: 2, floorPct: 0.75, band: 0.05 } },
];

function run(series: PriceSeries, s: Strat): BacktestResult {
  if (s.params === 'buyHoldTR') return runBuyHoldTotalReturn(series, { start: START });
  return runStrategy(series, s.params, { start: START });
}

console.log(`우량주 × 전략 비교 (공통창 ${START}~, 거래비용 5bps, 배당반영)\n`);

// 종목별 표
const agg: Record<string, { cagr: number[]; mdd: number[]; sharpe: number[]; calmar: number[]; w: number[] }> = {};
for (const s of STRATS) agg[s.key] = { cagr: [], mdd: [], sharpe: [], calmar: [], w: [] };

for (const sym of BLUE) {
  const series = load(sym);
  if (series.start > START) { console.log(`(${sym} 생략: 데이터 ${series.start} > ${START})`); continue; }
  console.log(`══ ${sym} (${series.name}) ══`);
  console.log('  전략'.padEnd(26) + 'CAGR'.padStart(7) + 'MDD'.padStart(8) + '샤프'.padStart(7) + '칼마'.padStart(7) + '평균주식'.padStart(9) + '거래'.padStart(6));
  for (const s of STRATS) {
    const r = run(series, s);
    const m = r.metrics;
    agg[s.key].cagr.push(m.cagr); agg[s.key].mdd.push(m.mdd); agg[s.key].sharpe.push(m.sharpe);
    agg[s.key].calmar.push(m.calmar); agg[s.key].w.push(m.avgWeight);
    console.log('  ' + s.key.padEnd(24) + (f(m.cagr) + '%').padStart(7) + (f(m.mdd) + '%').padStart(8) +
      m.sharpe.toFixed(2).padStart(7) + m.calmar.toFixed(2).padStart(7) + (f(m.avgWeight) + '%').padStart(9) + String(m.trades).padStart(6));
  }
  console.log('');
}

// 평균 (모든 우량주)
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
console.log('═══ 우량주 평균 ═══');
console.log('  전략'.padEnd(26) + 'CAGR'.padStart(7) + 'MDD'.padStart(8) + '샤프'.padStart(7) + '칼마'.padStart(7) + '평균주식'.padStart(9));
for (const s of STRATS) {
  const a = agg[s.key];
  console.log('  ' + s.key.padEnd(24) + (f(mean(a.cagr)) + '%').padStart(7) + (f(mean(a.mdd)) + '%').padStart(8) +
    mean(a.sharpe).toFixed(2).padStart(7) + mean(a.calmar).toFixed(2).padStart(7) + (f(mean(a.w)) + '%').padStart(9));
}
