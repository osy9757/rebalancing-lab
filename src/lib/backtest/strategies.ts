import type { Bars, BacktestConfig, StrategyParams } from '../types';

export interface DayContext {
  i: number;
  date: string;
  price: number;
  weight: number; // 현재 주식비중 (배당입금 후, 거래 전)
  total: number;
  shares: number;
  cash: number;
}

/** 목표 주식비중을 반환(리밸런싱), null이면 보유 */
export type StepFn = (ctx: DayContext) => number | null;

/** 단순이동평균 (trailing, min-period = window). 미충족 구간은 null. */
export function computeSMA(close: number[], window: number): (number | null)[] {
  const sma = new Array<number | null>(close.length).fill(null);
  let sum = 0;
  for (let i = 0; i < close.length; i++) {
    sum += close[i];
    if (i >= window) sum -= close[i - window];
    if (i >= window - 1) sma[i] = sum / window;
  }
  return sma;
}

function periodKey(date: string, period: 'monthly' | 'quarterly' | 'yearly'): string {
  const y = date.slice(0, 4);
  const m = Number(date.slice(5, 7));
  if (period === 'yearly') return y;
  if (period === 'quarterly') return `${y}-Q${Math.floor((m - 1) / 3)}`;
  return date.slice(0, 7); // monthly: YYYY-MM
}

/** 전략 파라미터 → step 함수 (내부 상태는 클로저로 보존) */
export function makeStrategy(params: StrategyParams, bars: Bars, config: BacktestConfig): StepFn {
  const w = config.targetWeight;

  switch (params.kind) {
    case 'threshold': {
      const band = params.band;
      let ref = NaN;
      return ({ i, price }) => {
        if (i === 0) {
          ref = price;
          return w;
        }
        if (Math.abs(price / ref - 1) >= band) {
          ref = price;
          return w;
        }
        return null;
      };
    }

    case 'weightBand': {
      const { tolerance, rebalanceTo } = params;
      const lower = w - tolerance;
      const upper = w + tolerance;
      return ({ i, weight }) => {
        if (i === 0) return w;
        if (weight < lower) return rebalanceTo === 'target' ? w : lower;
        if (weight > upper) return rebalanceTo === 'target' ? w : upper;
        return null;
      };
    }

    case 'trendFiltered': {
      const { band, smaWindow, mode } = params;
      const sma = computeSMA(bars.close, smaWindow);
      let ref = NaN;
      return ({ i, price, weight }) => {
        if (i === 0) {
          ref = price;
          return w;
        }
        if (Math.abs(price / ref - 1) >= band) {
          const isBuy = weight < w; // 가격 하락 → 저비중 → 매수
          const support = sma[i];
          const belowSupport = support != null && price < support;
          if (isBuy && belowSupport) {
            if (mode === 'defensive') {
              return null; // 지지선 이탈 → 매수 보류 (ref 유지, 다음날 재검사)
            }
            // aggressive: 지지선 이탈 시 오히려 더 매수 (밴드 절반만큼 오버웨이트, SPEC 2.3)
            ref = price;
            return Math.min(1, w + band / 2);
          }
          ref = price;
          return w;
        }
        return null;
      };
    }

    case 'periodic': {
      const period = params.period;
      let lastKey = '';
      return ({ i, date }) => {
        if (i === 0) {
          lastKey = periodKey(date, period);
          return w;
        }
        const key = periodKey(date, period);
        if (key !== lastKey) {
          lastKey = key;
          return w;
        }
        return null;
      };
    }

    case 'cppi': {
      // 위험노출 = multiplier × 쿠션(자산 − floor), [0,1] 클램프. 하락할수록 주식 축소.
      const m = params.multiplier;
      const floor = config.initialCash * params.floorPct;
      const band = params.band;
      const growth = 1 + (config.cashAnnualYield || 0) / 252;
      return ({ i, total, weight }) => {
        const floorT = floor * growth ** i; // floor는 무위험수익률로 성장
        const cushion = Math.max(0, total - floorT);
        const target = Math.min(1, Math.max(0, (m * cushion) / total));
        if (i === 0 || Math.abs(weight - target) >= band) return target;
        return null;
      };
    }

    case 'buyHold':
      return ({ i }) => (i === 0 ? 1 : null);

    case 'static':
      return ({ i }) => (i === 0 ? w : null);

    default:
      throw new Error(`unknown strategy: ${(params as { kind: string }).kind}`);
  }
}

/** 전략 사람이 읽는 라벨 */
export function strategyLabel(p: StrategyParams): string {
  switch (p.kind) {
    case 'threshold':
      return `가격밴드 ±${(p.band * 100).toFixed(p.band * 100 % 1 ? 1 : 0)}%`;
    case 'weightBand':
      return `비중밴드 ±${(p.tolerance * 100).toFixed(0)}%p (${p.rebalanceTo === 'target' ? '목표복귀' : '경계복귀'})`;
    case 'trendFiltered':
      return `추세필터 ±${(p.band * 100).toFixed(0)}% / SMA${p.smaWindow} (${p.mode === 'defensive' ? '방어' : '공격'})`;
    case 'periodic':
      return `정기 ${p.period === 'monthly' ? '월간' : p.period === 'quarterly' ? '분기' : '연간'}`;
    case 'cppi':
      return `CPPI m${p.multiplier} / floor ${(p.floorPct * 100).toFixed(0)}%`;
    case 'buyHold':
      return '매수후보유 (100%)';
    case 'static':
      return '50:50 고정 (무리밸런싱)';
  }
}
