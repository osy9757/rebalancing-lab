import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PriceSeries, Metrics } from '../src/lib/types';
import { analyzeTicker, runStrategy, runBuyHoldTotalReturn, compare } from '../src/lib/analysis';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UNI_DIR = resolve(__dirname, '../data/universe');
const COMMON_START = '2015-01-01';

interface UniManifest {
  generatedAt: string;
  tickers: { symbol: string; name: string; category: string; hypo: string; start: string; end: string; count: number }[];
}
const manifest: UniManifest = JSON.parse(readFileSync(resolve(UNI_DIR, 'manifest.json'), 'utf8'));
const load = (s: string): PriceSeries => JSON.parse(readFileSync(resolve(UNI_DIR, `${s}.json`), 'utf8'));

/** Lo-MacKinlay 분산비율 VR(k): <1 평균회귀, >1 추세, =1 랜덤워크 (close 로그수익률) */
function varianceRatio(close: number[], k: number): number {
  const n = close.length;
  if (n < k + 2) return 1;
  const r: number[] = [];
  for (let i = 1; i < n; i++) r.push(Math.log(close[i] / close[i - 1]));
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const var1 = r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1);
  if (var1 <= 0) return 1;
  // k-기간 중첩 수익률 분산
  const m = r.length - k + 1;
  let s = 0;
  for (let i = 0; i < m; i++) {
    let sum = 0;
    for (let j = 0; j < k; j++) sum += r[i + j];
    s += (sum - k * mean) ** 2;
  }
  const varK = s / (k * m);
  return varK / var1;
}

interface Block {
  vol: number;
  varianceRatio: number;
  buyHold: { cagr: number; vol: number; mdd: number; sharpe: number; calmar: number };
  staticCagr: number;
  threshold: { cagr: number; vol: number; mdd: number; sharpe: number; calmar: number; trades: number };
  rebalPremium: number;
  calmarUplift: number;
  sharpeUplift: number;
  mddReduction: number;
  volReduction: number;
}

function pick(m: Metrics) {
  return { cagr: m.cagr, vol: m.volatility, mdd: m.mdd, sharpe: m.sharpe, calmar: m.calmar };
}

function block(series: PriceSeries, start?: string): Block {
  const opts = { start };
  const bh = runBuyHoldTotalReturn(series, opts).metrics;
  const stat = runStrategy(series, { kind: 'static' }, opts).metrics;
  const thr = runStrategy(series, { kind: 'threshold', band: 0.1 }, opts).metrics;
  const cmp = compare(thr, bh);
  // 공통창 close 추출(분산비율용)
  const lo = start ? series.dates.findIndex((d) => d >= start) : 0;
  const close = series.close.slice(lo < 0 ? series.close.length : lo);
  return {
    vol: bh.volatility,
    varianceRatio: varianceRatio(close, 20),
    buyHold: pick(bh),
    staticCagr: stat.cagr,
    threshold: { ...pick(thr), trades: thr.trades },
    rebalPremium: thr.cagr - stat.cagr,
    calmarUplift: thr.calmar - bh.calmar,
    sharpeUplift: thr.sharpe - bh.sharpe,
    mddReduction: cmp.mddReduction,
    volReduction: cmp.volReduction,
  };
}

const rows = manifest.tickers.map((t) => {
  const series = load(t.symbol);
  const hasCommon = series.dates[series.dates.length - 1] > COMMON_START && series.dates[0] <= COMMON_START;
  const commonStart = series.dates[0] > COMMON_START ? series.dates[0] : COMMON_START;
  const common = block(series, commonStart);
  const full = block(series, undefined);

  // 전체 전략 세트 (공통창) — 종목별 전수 테스트 결과
  const a = analyzeTicker(series, { start: commonStart });
  const strategies = a.rows.map((r) => ({
    id: r.def.id,
    group: r.def.group,
    label: r.def.short,
    cagr: r.result.metrics.cagr,
    vol: r.result.metrics.volatility,
    mdd: r.result.metrics.mdd,
    sharpe: r.result.metrics.sharpe,
    calmar: r.result.metrics.calmar,
    ulcer: r.result.metrics.ulcerIndex,
    trades: r.result.metrics.trades,
    excessCagrVsBH: r.vsBuyHold.excessCagr,
  }));

  return {
    symbol: t.symbol,
    name: t.name,
    category: t.category,
    hypo: t.hypo,
    fullStart: series.start,
    fullEnd: series.end,
    commonStart,
    commonFull: series.dates[0] <= COMMON_START,
    common,
    full,
    strategies,
  };
});

// 합성 적합도 점수: z(리밸프리미엄) + z(Calmar개선) + 0.5·z(변동성) (공통창 기준)
function z(vals: number[]): number[] {
  const mu = vals.reduce((a, b) => a + b, 0) / vals.length;
  const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mu) ** 2, 0) / vals.length) || 1;
  return vals.map((v) => (v - mu) / sd);
}
const zRP = z(rows.map((r) => r.common.rebalPremium));
const zCU = z(rows.map((r) => r.common.calmarUplift));
const zVol = z(rows.map((r) => r.common.vol));
rows.forEach((r, i) => {
  (r as { suitabilityScore?: number }).suitabilityScore = zRP[i] + zCU[i] + 0.5 * zVol[i];
});
rows.sort((a, b) => ((b as any).suitabilityScore ?? 0) - ((a as any).suitabilityScore ?? 0));

const out = {
  generatedAt: manifest.generatedAt,
  commonStart: COMMON_START,
  note: '적합도 = z(리밸런싱프리미엄)+z(Calmar개선)+0.5·z(변동성), 공통창 2015~ 기준',
  tickers: rows,
};
const outPath = resolve(__dirname, '../src/data/report-data.json');
writeFileSync(outPath, JSON.stringify(out));
console.log(`✓ report-data.json written: ${rows.length} tickers, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);

// 콘솔 요약 (적합도 순)
const pct = (x: number) => (x * 100).toFixed(1).padStart(6) + '%';
console.log('\n적합도 순위 (공통창 2015~):');
console.log('  ' + 'sym'.padEnd(6) + 'category'.padEnd(16) + 'hypo'.padEnd(6) + 'vol'.padStart(7) + ' VR20' + ' rebalP'.padStart(8) + ' calmrUp'.padStart(8) + ' mdd↓'.padStart(7) + ' score');
for (const r of rows) {
  console.log(
    '  ' + r.symbol.padEnd(6) + r.category.slice(0, 14).padEnd(16) + r.hypo.padEnd(6) +
    pct(r.common.vol) + ' ' + r.common.varianceRatio.toFixed(2) +
    ' ' + pct(r.common.rebalPremium) + ' ' + r.common.calmarUplift.toFixed(2).padStart(7) +
    ' ' + pct(r.common.mddReduction) + ' ' + ((r as any).suitabilityScore).toFixed(2).padStart(6),
  );
}
