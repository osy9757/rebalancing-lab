import type { Metrics, Trade } from '../types';

const TRADING_DAYS = 252;

/** 일별 단순수익률 */
export function dailyReturns(value: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < value.length; i++) {
    const prev = value[i - 1];
    r.push(prev > 0 ? value[i] / prev - 1 : 0);
  }
  return r;
}

/** 표본 표준편차 (n-1) */
export function stdev(xs: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const v = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1);
  return Math.sqrt(v);
}

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

/** 누적 낙폭 시계열 (전고점 대비, <= 0) */
export function drawdownSeries(value: number[]): number[] {
  const dd = new Array<number>(value.length);
  let peak = -Infinity;
  for (let i = 0; i < value.length; i++) {
    if (value[i] > peak) peak = value[i];
    dd[i] = peak > 0 ? value[i] / peak - 1 : 0;
  }
  return dd;
}

/** 최대 낙폭과 전고점/저점 인덱스 */
export function maxDrawdown(value: number[]): { mdd: number; peakIdx: number; troughIdx: number } {
  let peak = value.length ? value[0] : 0;
  let peakIdx = 0;
  let mdd = 0;
  let mPeakIdx = 0;
  let troughIdx = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] > peak) {
      peak = value[i];
      peakIdx = i;
    }
    const dd = peak > 0 ? value[i] / peak - 1 : 0;
    if (dd < mdd) {
      mdd = dd;
      mPeakIdx = peakIdx;
      troughIdx = i;
    }
  }
  return { mdd, peakIdx: mPeakIdx, troughIdx };
}

/** 최장 수중(underwater) 기간 = 실제 전고점 이탈 후 회복까지 최대 거래일 수, 끝까지 회복했는지.
 *  단조 상승(한 번도 전고점 미만으로 내려가지 않음)이면 0을 반환. */
export function drawdownDuration(value: number[]): { maxDays: number; recovered: boolean } {
  if (value.length < 2) return { maxDays: 0, recovered: true };
  let peak = value[0];
  let peakIdx = 0;
  let maxLen = 0;
  let dipped = false; // 직전 고점 이후 실제로 수중에 잠긴 적이 있는가
  for (let i = 1; i < value.length; i++) {
    if (value[i] >= peak) {
      if (dipped) {
        const len = i - peakIdx; // 전고점 → 회복까지
        if (len > maxLen) maxLen = len;
      }
      peak = value[i];
      peakIdx = i;
      dipped = false;
    } else {
      dipped = true;
    }
  }
  if (dipped) {
    const tailLen = value.length - 1 - peakIdx; // 끝까지 미회복
    if (tailLen > maxLen) maxLen = tailLen;
  }
  return { maxDays: maxLen, recovered: !dipped };
}

/** Ulcer Index (낙폭 제곱평균제곱근, 퍼센트 단위) */
export function ulcerIndex(value: number[]): number {
  const dd = drawdownSeries(value);
  if (!dd.length) return 0;
  const ms = dd.reduce((a, d) => a + (d * 100) ** 2, 0) / dd.length;
  return Math.sqrt(ms);
}

/** 두 YYYY-MM-DD 사이 연수 (365.25 기준) */
export function yearsBetween(start: string, end: string): number {
  const ms = Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z');
  return ms / (365.25 * 24 * 3600 * 1000);
}

export function cagr(initial: number, final: number, years: number): number {
  if (initial <= 0 || final <= 0 || years <= 0) return 0;
  return Math.pow(final / initial, 1 / years) - 1;
}

export interface MetricsInput {
  dates: string[];
  value: number[];
  weight: number[];
  trades: Trade[];
  initialValue: number;
}

export function computeMetrics(input: MetricsInput): Metrics {
  const { dates, value, weight, trades, initialValue } = input;
  const n = value.length;
  const finalValue = n ? value[n - 1] : initialValue;
  const totalReturn = initialValue > 0 ? finalValue / initialValue - 1 : 0;
  const years = n >= 2 ? yearsBetween(dates[0], dates[n - 1]) : 0;
  const cg = cagr(initialValue, finalValue, years);

  const rets = dailyReturns(value);
  const mu = mean(rets);
  const sd = stdev(rets);
  const volatility = sd * Math.sqrt(TRADING_DAYS);
  const sharpe = sd > 0 ? (mu / sd) * Math.sqrt(TRADING_DAYS) : 0;

  // downside deviation (target 0), n 기준
  const downMs = rets.length
    ? rets.reduce((a, r) => a + Math.min(0, r) ** 2, 0) / rets.length
    : 0;
  const downsideDev = Math.sqrt(downMs);
  const sortino = downsideDev > 0 ? (mu / downsideDev) * Math.sqrt(TRADING_DAYS) : 0;

  const { mdd, peakIdx, troughIdx } = maxDrawdown(value);
  const { maxDays, recovered } = drawdownDuration(value);
  const ulcer = ulcerIndex(value);
  const calmar = mdd < 0 ? cg / Math.abs(mdd) : 0;
  const martinRatio = ulcer > 0 ? (cg * 100) / ulcer : 0;

  let totalTurnover = 0;
  let totalCost = 0;
  for (const t of trades) {
    const v = value[t.i] || initialValue;
    totalTurnover += v > 0 ? t.notional / v : 0;
    totalCost += t.cost;
  }

  const avgWeight = mean(weight);
  const timeInMarket = weight.length
    ? weight.filter((w) => w > 1e-6).length / weight.length
    : 0;

  return {
    initialValue,
    finalValue,
    totalReturn,
    cagr: cg,
    years,
    tradingDays: n,
    volatility,
    sharpe,
    sortino,
    mdd,
    mddPeakDate: dates[peakIdx] ?? '',
    mddTroughDate: dates[troughIdx] ?? '',
    maxDrawdownDays: maxDays,
    recovered,
    calmar,
    ulcerIndex: ulcer,
    martinRatio,
    trades: trades.length,
    totalTurnover,
    totalCost,
    avgWeight,
    timeInMarket,
    bestDay: rets.length ? Math.max(...rets) : 0,
    worstDay: rets.length ? Math.min(...rets) : 0,
  };
}
