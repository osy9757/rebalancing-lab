import { useMemo } from 'react';
import { getSeries } from '../data/prices';
import {
  analyzeTicker,
  runStrategy,
  runBuyHoldTotalReturn,
  type RunOptions,
  type TickerAnalysis,
} from '../lib/analysis';
import type { BacktestConfig, BacktestResult, StrategyParams } from '../lib/types';

type CfgOver = Partial<Omit<BacktestConfig, 'strategy'>>;

/** 한 종목의 전체 전략 세트 분석 (메모) */
export function useTickerAnalysis(
  symbol: string,
  start?: string,
  end?: string,
  config?: CfgOver,
): TickerAnalysis {
  const cfgKey = JSON.stringify(config ?? {});
  return useMemo(
    () => analyzeTicker(getSeries(symbol), { start, end, config }),
    [symbol, start, end, cfgKey],
  );
}

/** 단일 전략 실행 (메모) */
export function useStrategy(symbol: string, params: StrategyParams, opts: RunOptions = {}): BacktestResult {
  const key = JSON.stringify({ params, opts });
  return useMemo(() => runStrategy(getSeries(symbol), params, opts), [symbol, key]);
}

/** 총수익 매수후보유 벤치마크 (메모) */
export function useBuyHoldTR(symbol: string, opts: RunOptions = {}): BacktestResult {
  const key = JSON.stringify(opts);
  return useMemo(() => runBuyHoldTotalReturn(getSeries(symbol), opts), [symbol, key]);
}
