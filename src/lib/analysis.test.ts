import { describe, it, expect } from 'vitest';
import { analyzeTicker, runBuyHoldTotalReturn, runStrategy, compare, STRATEGY_SET } from './analysis';
import { toBars } from './backtest/engine';
import type { PriceSeries } from './types';
import SPYjson from '../data/series/SPY.json';
import KOjson from '../data/series/KO.json';

const SPY = SPYjson as unknown as PriceSeries;
const KO = KOjson as unknown as PriceSeries;

describe('analysis: 벤치마크 정확도', () => {
  it('buyHoldTotalReturn 최종수익률 == adjClose 비율 (비용0)', () => {
    const r = runBuyHoldTotalReturn(SPY, { start: '2017-01-01', config: { costBps: 0 } });
    const bars = toBars(SPY, { start: '2017-01-01', includeDividends: false, priceField: 'adjClose' });
    const expected = bars.close[bars.close.length - 1] / bars.close[0] - 1;
    expect(r.metrics.totalReturn).toBeCloseTo(expected, 6);
  });

  it('배당주(KO) 총수익 벤치마크 > 가격수익 벤치마크 (배당만큼)', () => {
    const tr = runBuyHoldTotalReturn(KO, { start: '2017-01-01', config: { costBps: 0 } });
    const price = runStrategy(KO, { kind: 'buyHold' }, {
      start: '2017-01-01',
      config: { costBps: 0, reinvestDividends: false },
    });
    // 총수익(배당재투자) > 단순 가격 보유
    expect(tr.metrics.totalReturn).toBeGreaterThan(price.metrics.totalReturn);
  });
});

describe('analysis: 전략 세트 무결성', () => {
  it('모든 전략 id 고유', () => {
    const ids = STRATEGY_SET.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('모든 전략이 유한한 지표를 산출 (SPY)', () => {
    const a = analyzeTicker(SPY, { start: '2017-01-01' });
    expect(a.rows.length).toBe(STRATEGY_SET.length);
    for (const row of a.rows) {
      const m = row.result.metrics;
      for (const v of [m.cagr, m.volatility, m.mdd, m.sharpe, m.sortino, m.calmar, m.ulcerIndex]) {
        expect(Number.isFinite(v)).toBe(true);
      }
      expect(m.mdd).toBeLessThanOrEqual(0);
      expect(m.volatility).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('analysis: 비용·물성 단조성 (property)', () => {
  it('거래비용↑ → 최종자산↓ (threshold 5% on KO)', () => {
    const cheap = runStrategy(KO, { kind: 'threshold', band: 0.05 }, { start: '2017-01-01', config: { costBps: 0 } });
    const pricey = runStrategy(KO, { kind: 'threshold', band: 0.05 }, { start: '2017-01-01', config: { costBps: 50 } });
    expect(pricey.metrics.finalValue).toBeLessThan(cheap.metrics.finalValue);
  });

  it('50:50 리밸런싱은 매수후보유보다 변동성↓ (SPY, 위험감소 핵심)', () => {
    const strat = runStrategy(SPY, { kind: 'threshold', band: 0.1 }, { start: '2017-01-01' });
    const bh = runBuyHoldTotalReturn(SPY, { start: '2017-01-01' });
    const c = compare(strat.metrics, bh.metrics);
    expect(strat.metrics.volatility).toBeLessThan(bh.metrics.volatility);
    expect(c.volReduction).toBeGreaterThan(0.2); // 20%+ 변동성 감소
    expect(c.mddReduction).toBeGreaterThan(0.1);
  });

  it('현금수익률↑ → 50:50 전략 CAGR↑ (현금 50% 보유)', () => {
    const noYield = runStrategy(SPY, { kind: 'threshold', band: 0.1 }, { start: '2017-01-01', config: { cashAnnualYield: 0 } });
    const withYield = runStrategy(SPY, { kind: 'threshold', band: 0.1 }, { start: '2017-01-01', config: { cashAnnualYield: 0.04 } });
    expect(withYield.metrics.cagr).toBeGreaterThan(noYield.metrics.cagr);
  });
});
