// ── 데이터 ────────────────────────────────────────────────────────────────
export type Category = 'ETF' | 'STOCK';

/** Yahoo 일봉 시계열 (분할조정 close + 배당 이벤트) */
export interface PriceSeries {
  symbol: string;
  name: string;
  category: Category;
  currency: string;
  start: string; // YYYY-MM-DD
  end: string;
  count: number;
  dates: string[]; // ascending
  close: number[]; // split-adjusted close (trading price)
  adjClose: number[]; // total-return adjusted close (benchmark only)
  dividends: [number, number][]; // [indexInDates, cashDividendPerShare]
}

/** 엔진이 사용하는 정규화된 바 (밀집 배당 배열) */
export interface Bars {
  dates: string[];
  close: number[];
  div: number[]; // dense, 0 if none
}

// ── 전략 ──────────────────────────────────────────────────────────────────
export type StrategyKind =
  | 'threshold'
  | 'weightBand'
  | 'trendFiltered'
  | 'periodic'
  | 'cppi'
  | 'buyHold'
  | 'static';

export type StrategyParams =
  | { kind: 'threshold'; band: number }
  | { kind: 'weightBand'; tolerance: number; rebalanceTo: 'target' | 'edge' }
  | { kind: 'trendFiltered'; band: number; smaWindow: number; mode: 'defensive' | 'aggressive' }
  | { kind: 'periodic'; period: 'monthly' | 'quarterly' | 'yearly' }
  // CPPI(Black-Jones 1987): 위험노출 = multiplier × (자산 − floor). 하락 시 디리스킹(볼록 페이오프).
  | { kind: 'cppi'; multiplier: number; floorPct: number; band: number }
  | { kind: 'buyHold' }
  | { kind: 'static' };

export interface BacktestConfig {
  initialCash: number; // default 10000
  targetWeight: number; // default 0.5
  costBps: number; // per-trade notional cost (bps), default 5
  reinvestDividends: boolean; // credit dividends to cash, default true
  cashAnnualYield: number; // 현금 연수익률(무위험), default 0. 매 거래일 /252 누적
  strategy: StrategyParams;
}

// ── 결과 ──────────────────────────────────────────────────────────────────
export interface Trade {
  i: number;
  date: string;
  price: number;
  side: 'buy' | 'sell';
  notional: number; // |delta| traded value
  cost: number;
  shares: number; // shares after
  cash: number; // cash after
  weightBefore: number;
  weightAfter: number;
}

export interface BacktestResult {
  config: BacktestConfig;
  symbol: string;
  dates: string[];
  value: number[]; // portfolio total value per day (post-trade)
  weight: number[]; // stock weight per day (post-trade)
  drawdown: number[]; // running drawdown (<=0) per day
  trades: Trade[];
  metrics: Metrics;
}

export interface Metrics {
  initialValue: number;
  finalValue: number;
  totalReturn: number;
  cagr: number;
  years: number;
  tradingDays: number;
  volatility: number; // annualized
  sharpe: number;
  sortino: number;
  mdd: number; // most negative drawdown (<=0)
  mddPeakDate: string;
  mddTroughDate: string;
  maxDrawdownDays: number; // longest underwater duration
  recovered: boolean;
  calmar: number;
  ulcerIndex: number;
  martinRatio: number;
  trades: number;
  totalTurnover: number;
  totalCost: number;
  avgWeight: number;
  timeInMarket: number;
  bestDay: number;
  worstDay: number;
}
