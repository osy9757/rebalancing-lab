import { describe, it, expect } from 'vitest';
import { runBacktest, toBars, DEFAULT_CONFIG } from './engine';
import type { Bars, BacktestConfig, PriceSeries, StrategyParams } from '../types';
import SPYjson from '../../data/series/SPY.json';

const SPY = SPYjson as unknown as PriceSeries;

/** 합성 Bars 생성 (날짜는 연속 캘린더일, 엔진 회계 검증용) */
function mkBars(close: number[], div?: number[]): Bars {
  const dates = close.map((_, i) =>
    new Date(Date.UTC(2020, 0, 1) + i * 86400000).toISOString().slice(0, 10),
  );
  return { dates, close, div: div ?? close.map(() => 0) };
}

function cfg(strategy: StrategyParams, over: Partial<BacktestConfig> = {}): BacktestConfig {
  return { ...DEFAULT_CONFIG, costBps: 0, strategy, ...over };
}

const REL = (a: number) => Math.max(1e-9, Math.abs(a) * 1e-9);

describe('engine: threshold 가격밴드 (손계산 일치)', () => {
  it('밴드 10%, [100,100,110], 비용0 → value=[10000,10000,10500], 2거래', () => {
    const r = runBacktest(mkBars([100, 100, 110]), cfg({ kind: 'threshold', band: 0.1 }), 'X');
    expect(r.value[0]).toBeCloseTo(10000, 9);
    expect(r.value[1]).toBeCloseTo(10000, 9);
    expect(r.value[2]).toBeCloseTo(10500, 9);
    expect(r.weight[2]).toBeCloseTo(0.5, 9);
    expect(r.trades.length).toBe(2);
    expect(r.trades[0].side).toBe('buy');
    expect(r.trades[0].notional).toBeCloseTo(5000, 9);
    expect(r.trades[1].side).toBe('sell');
    expect(r.trades[1].i).toBe(2);
    expect(r.trades[1].notional).toBeCloseTo(250, 9);
    expect(r.trades[1].shares).toBeCloseTo(5250 / 110, 9);
    expect(r.trades[1].cash).toBeCloseTo(5250, 9);
  });

  it('밴드 10%, [100,110], 비용 10bps → 정확한 비용 차감', () => {
    const r = runBacktest(mkBars([100, 110]), cfg({ kind: 'threshold', band: 0.1 }, { costBps: 10 }), 'X');
    expect(r.value[0]).toBeCloseTo(9995, 9); // 초기매수 비용 5
    expect(r.value[1]).toBeCloseTo(10494.7475, 6);
    expect(r.trades[0].cost).toBeCloseTo(5, 9);
    expect(r.trades[1].cost).toBeCloseTo(0.2525, 9);
    expect(r.trades[1].shares).toBeCloseTo(5247.5 / 110, 9);
    expect(r.trades[1].cash).toBeCloseTo(5247.2475, 6);
  });

  it('밴드 미달이면 거래 없음 (band 20%, [100,110])', () => {
    const r = runBacktest(mkBars([100, 110]), cfg({ kind: 'threshold', band: 0.2 }), 'X');
    expect(r.trades.length).toBe(1); // 초기매수만
    expect(r.value[1]).toBeCloseTo(50 * 110 + 5000, 9); // 10500, 무리밸런싱
  });
});

describe('engine: 배당 현금입금', () => {
  it('[100,100] div[0,2] → value[1]=10100 (배당 100 현금가산)', () => {
    const r = runBacktest(mkBars([100, 100], [0, 2]), cfg({ kind: 'threshold', band: 0.1 }), 'X');
    expect(r.value[1]).toBeCloseTo(10100, 9);
    expect(r.weight[1]).toBeCloseTo(5000 / 10100, 9);
    expect(r.trades.length).toBe(1);
  });

  it('reinvestDividends=false면 배당 무시', () => {
    const r = runBacktest(
      mkBars([100, 100], [0, 2]),
      cfg({ kind: 'threshold', band: 0.1 }, { reinvestDividends: false }),
      'X',
    );
    expect(r.value[1]).toBeCloseTo(10000, 9);
  });

  it('현금 수익률 누적 (annual 25.2% → 일 0.1%)', () => {
    // static 50:50, [100,100], 현금 5000 → day1 이자 0.1% → value 10005
    const r = runBacktest(
      mkBars([100, 100]),
      cfg({ kind: 'static' }, { cashAnnualYield: 0.252 }),
      'X',
    );
    expect(r.value[0]).toBeCloseTo(10000, 9);
    expect(r.value[1]).toBeCloseTo(10005, 6);
  });
});

describe('engine: weightBand 비중밴드', () => {
  it('tolerance5%, 배당으로 비중<45% → target 복귀 (value 12000, w=0.5)', () => {
    const r = runBacktest(
      mkBars([100, 100], [0, 40]),
      cfg({ kind: 'weightBand', tolerance: 0.05, rebalanceTo: 'target' }),
      'X',
    );
    // i1: cash 7000, stock 5000, total 12000, w=0.4167 < 0.45 → 0.5 복귀
    expect(r.value[1]).toBeCloseTo(12000, 9);
    expect(r.weight[1]).toBeCloseTo(0.5, 9);
    expect(r.trades[1].side).toBe('buy');
    expect(r.trades[1].notional).toBeCloseTo(1000, 9);
  });

  it('rebalanceTo edge → 경계(0.45)로만 복귀', () => {
    const r = runBacktest(
      mkBars([100, 100], [0, 40]),
      cfg({ kind: 'weightBand', tolerance: 0.05, rebalanceTo: 'edge' }),
      'X',
    );
    expect(r.weight[1]).toBeCloseTo(0.45, 9);
    expect(r.trades[1].notional).toBeCloseTo(400, 9);
  });

  it('밴드 내면 거래 없음', () => {
    const r = runBacktest(
      mkBars([100, 100], [0, 2]),
      cfg({ kind: 'weightBand', tolerance: 0.05, rebalanceTo: 'target' }),
      'X',
    );
    expect(r.trades.length).toBe(1);
  });
});

describe('engine: periodic 정기', () => {
  it('같은 달 안에서는 가격이 움직여도 리밸런싱 안 함', () => {
    const bars: Bars = {
      dates: ['2020-01-15', '2020-01-20', '2020-01-25'],
      close: [100, 120, 150],
      div: [0, 0, 0],
    };
    const r = runBacktest(bars, cfg({ kind: 'periodic', period: 'monthly' }), 'X');
    expect(r.trades.length).toBe(1); // 초기만
  });

  it('월 경계에서 리밸런싱', () => {
    const bars: Bars = {
      dates: ['2020-01-31', '2020-02-03'],
      close: [100, 120],
      div: [0, 0],
    };
    const r = runBacktest(bars, cfg({ kind: 'periodic', period: 'monthly' }), 'X');
    expect(r.trades.length).toBe(2);
    expect(r.trades[1].i).toBe(1);
    expect(r.trades[1].side).toBe('sell'); // 상승분 매도
  });
});

describe('engine: trendFiltered 지지선 이탈', () => {
  const close = [100, 100, 100, 85];
  it('defensive: 지지선 이탈 매수 보류 → 거래 없음', () => {
    const r = runBacktest(
      mkBars(close),
      cfg({ kind: 'trendFiltered', band: 0.1, smaWindow: 3, mode: 'defensive' }),
      'X',
    );
    // i3: price 85 < SMA3(95), 매수신호 → 보류
    expect(r.trades.length).toBe(1);
    expect(r.value[3]).toBeCloseTo(50 * 85 + 5000, 9);
  });

  it('aggressive: 지지선 이탈 시 밴드 절반만큼 오버웨이트 매수 (w+band/2)', () => {
    const r = runBacktest(
      mkBars(close),
      cfg({ kind: 'trendFiltered', band: 0.1, smaWindow: 3, mode: 'aggressive' }),
      'X',
    );
    expect(r.trades.length).toBe(2);
    expect(r.trades[1].side).toBe('buy');
    expect(r.weight[3]).toBeCloseTo(0.55, 9); // 0.5 + 0.1/2
  });
});

describe('engine: 벤치마크', () => {
  it('buyHold: 100% 주식, 무리밸런싱', () => {
    const r = runBacktest(mkBars([100, 110]), cfg({ kind: 'buyHold' }), 'X');
    expect(r.weight[0]).toBeCloseTo(1, 9);
    expect(r.value[1]).toBeCloseTo(11000, 9);
    expect(r.trades.length).toBe(1);
  });

  it('CPPI: 하락 시 주식 비중 축소(디리스킹) — 리밸런싱의 정반대', () => {
    // m=2, floor 50%($5000), [100,80]: day0 100% → day1 가격하락 시 75%로 축소
    const r = runBacktest(
      mkBars([100, 80]),
      cfg({ kind: 'cppi', multiplier: 2, floorPct: 0.5, band: 0.05 }),
      'X',
    );
    expect(r.weight[0]).toBeCloseTo(1, 9); // 쿠션 5000×2/10000 = 1.0
    expect(r.weight[1]).toBeCloseTo(0.75, 9); // 쿠션 3000×2/8000 = 0.75 (하락→축소)
    expect(r.trades[1].side).toBe('sell');
    expect(r.value[1]).toBeCloseTo(8000, 9);
  });

  it('static 50:50: 초기 1회 후 무리밸런싱', () => {
    const r = runBacktest(mkBars([100, 110]), cfg({ kind: 'static' }), 'X');
    expect(r.value[1]).toBeCloseTo(10500, 9);
    expect(r.weight[1]).toBeCloseTo(5500 / 10500, 9);
    expect(r.trades.length).toBe(1);
  });

  it('buyHold + 거래비용: 무레버리지 불변식 유지 (현금≥0, 비중≤1)', () => {
    const r = runBacktest(mkBars([100, 110]), cfg({ kind: 'buyHold' }, { costBps: 50 }), 'X');
    // target=1 + 비용 → 매수를 현금 한도로 캡, 현금 0, 비중 정확히 1
    expect(r.trades[0].cash).toBeGreaterThanOrEqual(-1e-9);
    expect(r.weight[0]).toBeLessThanOrEqual(1 + 1e-9);
    expect(r.weight[0]).toBeCloseTo(1, 9);
    expect(r.trades[0].cash).toBeCloseTo(0, 6);
  });
});

describe('engine: 실데이터 불변식 (SPY)', () => {
  it('buyHold(배당 미반영, 비용0) totalReturn == close 가격수익률', () => {
    const bars = toBars(SPY, { includeDividends: false });
    const r = runBacktest(bars, cfg({ kind: 'buyHold' }), 'SPY');
    const priceReturn = bars.close[bars.close.length - 1] / bars.close[0] - 1;
    expect(r.metrics.totalReturn).toBeCloseTo(priceReturn, 6);
  });

  it('회계 불변식: value 유한·양수, weight∈[0,1], drawdown≤0', () => {
    const bars = toBars(SPY, { start: '2017-01-01' });
    const r = runBacktest(bars, cfg({ kind: 'threshold', band: 0.1 }, { costBps: 5 }), 'SPY');
    for (let i = 0; i < r.value.length; i++) {
      expect(Number.isFinite(r.value[i])).toBe(true);
      expect(r.value[i]).toBeGreaterThan(0);
      expect(r.weight[i]).toBeGreaterThanOrEqual(-1e-9);
      expect(r.weight[i]).toBeLessThanOrEqual(1 + 1e-9);
      expect(r.drawdown[i]).toBeLessThanOrEqual(1e-9);
    }
    // 모든 거래에서 현금/주식 음수 불가
    for (const t of r.trades) {
      expect(t.cash).toBeGreaterThanOrEqual(-REL(t.cash));
      expect(t.shares).toBeGreaterThanOrEqual(-1e-9);
    }
    expect(Number.isFinite(r.metrics.cagr)).toBe(true);
    expect(Number.isFinite(r.metrics.sharpe)).toBe(true);
    expect(r.metrics.mdd).toBeLessThanOrEqual(0);
  });
});
