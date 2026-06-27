import type { BacktestConfig, BacktestResult, Metrics, PriceSeries, StrategyParams } from './types';
import { DEFAULT_CONFIG, runBacktest, toBars } from './backtest/engine';
import { strategyLabel } from './backtest/strategies';

export interface StrategyDef {
  id: string;
  group: string;
  label: string;
  short: string;
  params: StrategyParams;
  highlight?: boolean; // 기본(Part1) 전략 강조
}

const def = (
  id: string,
  group: string,
  short: string,
  params: StrategyParams,
  highlight = false,
): StrategyDef => ({ id, group, label: strategyLabel(params), short, params, highlight });

/** Part1 기본 + Part2 변형 + 벤치마크 전체 세트 */
export const STRATEGY_SET: StrategyDef[] = [
  // Part 1 — 기본 로직 (가격밴드 10%)
  def('threshold-10', '기본 로직', '밴드 10%', { kind: 'threshold', band: 0.1 }, true),

  // Part 2-a — 가격밴드 민감도 스윕
  def('threshold-05', '가격밴드 스윕', '밴드 5%', { kind: 'threshold', band: 0.05 }),
  def('threshold-075', '가격밴드 스윕', '밴드 7.5%', { kind: 'threshold', band: 0.075 }),
  def('threshold-15', '가격밴드 스윕', '밴드 15%', { kind: 'threshold', band: 0.15 }),
  def('threshold-20', '가격밴드 스윕', '밴드 20%', { kind: 'threshold', band: 0.2 }),

  // Part 2-b — 허용오차(비중밴드)
  def('wb-03-t', '허용오차', '비중 ±3%p→목표', { kind: 'weightBand', tolerance: 0.03, rebalanceTo: 'target' }),
  def('wb-05-t', '허용오차', '비중 ±5%p→목표', { kind: 'weightBand', tolerance: 0.05, rebalanceTo: 'target' }),
  def('wb-10-t', '허용오차', '비중 ±10%p→목표', { kind: 'weightBand', tolerance: 0.1, rebalanceTo: 'target' }),
  def('wb-05-e', '허용오차', '비중 ±5%p→경계', { kind: 'weightBand', tolerance: 0.05, rebalanceTo: 'edge' }),

  // Part 2-c — 지지선 이탈(추세필터)
  def('trend-10-200-def', '지지선 타이밍', 'SMA200 방어', { kind: 'trendFiltered', band: 0.1, smaWindow: 200, mode: 'defensive' }),
  def('trend-10-100-def', '지지선 타이밍', 'SMA100 방어', { kind: 'trendFiltered', band: 0.1, smaWindow: 100, mode: 'defensive' }),
  def('trend-10-200-agg', '지지선 타이밍', 'SMA200 공격', { kind: 'trendFiltered', band: 0.1, smaWindow: 200, mode: 'aggressive' }),

  // Part 2-d — 정기 리밸런싱
  def('periodic-m', '정기', '월간', { kind: 'periodic', period: 'monthly' }),
  def('periodic-q', '정기', '분기', { kind: 'periodic', period: 'quarterly' }),

  // 벤치마크
  def('buyhold', '벤치마크', '매수후보유', { kind: 'buyHold' }),
  def('static', '벤치마크', '50:50 고정', { kind: 'static' }),
];

export const BASE_STRATEGY_ID = 'threshold-10';

/** 벤치마크 대비 비교 지표 */
export interface Comparison {
  excessCagr: number;
  excessTotalReturn: number;
  volReduction: number; // 1 - vol/benchVol
  mddReduction: number; // 1 - |mdd|/|benchMdd|
  sharpeDelta: number;
  calmarDelta: number;
}

export function compare(m: Metrics, bench: Metrics): Comparison {
  return {
    excessCagr: m.cagr - bench.cagr,
    excessTotalReturn: m.totalReturn - bench.totalReturn,
    volReduction: bench.volatility > 0 ? 1 - m.volatility / bench.volatility : 0,
    mddReduction: bench.mdd < 0 ? 1 - Math.abs(m.mdd) / Math.abs(bench.mdd) : 0,
    sharpeDelta: m.sharpe - bench.sharpe,
    calmarDelta: m.calmar - bench.calmar,
  };
}

export interface RunOptions {
  start?: string;
  end?: string;
  config?: Partial<Omit<BacktestConfig, 'strategy'>>;
}

export function baseConfig(over: Partial<Omit<BacktestConfig, 'strategy'>> = {}) {
  return { ...DEFAULT_CONFIG, ...over };
}

/** 단일 전략 실행 */
export function runStrategy(series: PriceSeries, params: StrategyParams, opts: RunOptions = {}): BacktestResult {
  const bars = toBars(series, { start: opts.start, end: opts.end });
  return runBacktest(bars, { ...baseConfig(opts.config), strategy: params }, series.symbol);
}

/** 총수익(배당재투자) 매수후보유 벤치마크 — adjClose 기반 */
export function runBuyHoldTotalReturn(series: PriceSeries, opts: RunOptions = {}): BacktestResult {
  const bars = toBars(series, {
    start: opts.start,
    end: opts.end,
    includeDividends: false,
    priceField: 'adjClose',
  });
  return runBacktest(bars, { ...baseConfig(opts.config), strategy: { kind: 'buyHold' } }, series.symbol);
}

export interface AnalysisRow {
  def: StrategyDef;
  result: BacktestResult;
  vsBuyHold: Comparison;
}

export interface TickerAnalysis {
  symbol: string;
  rows: AnalysisRow[];
  buyHoldTR: BacktestResult; // 총수익 벤치마크
  start: string;
  end: string;
}

/** 한 종목에 대해 전체 전략 세트 실행 + 벤치마크 비교 */
export function analyzeTicker(series: PriceSeries, opts: RunOptions = {}): TickerAnalysis {
  const buyHoldTR = runBuyHoldTotalReturn(series, opts);
  const benchM = buyHoldTR.metrics;
  const rows: AnalysisRow[] = STRATEGY_SET.map((d) => {
    const result = runStrategy(series, d.params, opts);
    return { def: d, result, vsBuyHold: compare(result.metrics, benchM) };
  });
  const first = rows[0].result;
  return {
    symbol: series.symbol,
    rows,
    buyHoldTR,
    start: first.dates[0] ?? '',
    end: first.dates[first.dates.length - 1] ?? '',
  };
}
