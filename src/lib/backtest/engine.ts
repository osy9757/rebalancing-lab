import type { Bars, BacktestConfig, BacktestResult, PriceSeries, Trade } from '../types';
import { computeMetrics, drawdownSeries } from './metrics';
import { makeStrategy } from './strategies';

/** 부동소수 거래 임계 (이보다 작은 명목금액은 거래 안 함) */
const TRADE_EPS = 1e-9;

export interface SliceOpts {
  start?: string; // YYYY-MM-DD inclusive
  end?: string; // inclusive
  includeDividends?: boolean; // 기본 true
  priceField?: 'close' | 'adjClose'; // 기본 close. 총수익 벤치마크는 adjClose
}

/** PriceSeries(희소 배당) → Bars(밀집 배당), 기간 슬라이스 */
export function toBars(series: PriceSeries, opts: SliceOpts = {}): Bars {
  const includeDiv = opts.includeDividends !== false;
  const priceArr = opts.priceField === 'adjClose' ? series.adjClose : series.close;
  const dense = new Array<number>(series.dates.length).fill(0);
  if (includeDiv) {
    for (const [idx, amt] of series.dividends) dense[idx] = amt;
  }
  let lo = 0;
  let hi = series.dates.length; // exclusive
  if (opts.start) {
    while (lo < hi && series.dates[lo] < opts.start) lo++;
  }
  if (opts.end) {
    while (hi > lo && series.dates[hi - 1] > opts.end) hi--;
  }
  return {
    dates: series.dates.slice(lo, hi),
    close: priceArr.slice(lo, hi),
    div: dense.slice(lo, hi),
  };
}

export const DEFAULT_CONFIG: Omit<BacktestConfig, 'strategy'> = {
  initialCash: 10000,
  targetWeight: 0.5,
  costBps: 5,
  reinvestDividends: true,
  cashAnnualYield: 0,
};

/**
 * 백테스트 핵심 루프. O(n). 매 거래일:
 *  1) 배당 현금입금  2) 현재 비중 계산  3) 전략에 목표비중 질의  4) 리밸런싱(비용 차감)
 *  회계 항등식: 거래 후 total == shares*price + cash, 거래로 total은 정확히 cost만큼 감소.
 */
export function runBacktest(bars: Bars, config: BacktestConfig, symbol: string): BacktestResult {
  const { close, div, dates } = bars;
  const n = close.length;
  const step = makeStrategy(config.strategy, bars, config);
  const costRate = config.costBps / 10000;

  let shares = 0;
  let cash = config.initialCash;
  const dailyCashGrowth = 1 + (config.cashAnnualYield || 0) / 252;

  const value = new Array<number>(n);
  const weight = new Array<number>(n);
  const trades: Trade[] = [];

  for (let i = 0; i < n; i++) {
    const price = close[i];

    // 0) 현금 무위험수익 누적 (i>=1)
    if (i > 0 && dailyCashGrowth !== 1) {
      cash *= dailyCashGrowth;
    }

    // 1) 배당 입금
    if (config.reinvestDividends && div[i] > 0 && shares > 0) {
      cash += shares * div[i];
    }

    // 2) 현재 상태
    let stockValue = shares * price;
    let total = stockValue + cash;
    const weightBefore = total > 0 ? stockValue / total : 0;

    // 3) 전략 질의
    const target = step({ i, date: dates[i], price, weight: weightBefore, total, shares, cash });

    // 4) 리밸런싱
    if (target != null && total > 0) {
      const targetStockValue = target * total;
      let delta = targetStockValue - stockValue; // +매수 / -매도
      // 매수는 현금 한도 내로 캡 (수수료 포함). target≈1에서 현금 음수/레버리지 방지.
      // target=0.5 등 정상 경로에서는 수학적으로 캡이 바인딩되지 않아 동작 불변.
      if (delta > TRADE_EPS) {
        const maxBuy = cash / (1 + costRate);
        if (delta > maxBuy) delta = maxBuy;
      }
      if (Math.abs(delta) > TRADE_EPS) {
        const notional = Math.abs(delta);
        const cost = notional * costRate;
        shares += delta / price;
        cash -= delta + cost;
        stockValue = shares * price;
        total = stockValue + cash;
        trades.push({
          i,
          date: dates[i],
          price,
          side: delta > 0 ? 'buy' : 'sell',
          notional,
          cost,
          shares,
          cash,
          weightBefore,
          weightAfter: total > 0 ? stockValue / total : 0,
        });
      }
    }

    value[i] = shares * price + cash;
    weight[i] = value[i] > 0 ? (shares * price) / value[i] : 0;
  }

  const drawdown = drawdownSeries(value);
  const metrics = computeMetrics({
    dates,
    value,
    weight,
    trades,
    initialValue: config.initialCash,
  });

  return { config, symbol, dates, value, weight, drawdown, trades, metrics };
}
