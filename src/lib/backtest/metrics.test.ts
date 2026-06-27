import { describe, it, expect } from 'vitest';
import {
  cagr,
  computeMetrics,
  dailyReturns,
  drawdownDuration,
  drawdownSeries,
  maxDrawdown,
  mean,
  stdev,
  ulcerIndex,
  yearsBetween,
} from './metrics';

describe('metrics: 기본 통계', () => {
  it('dailyReturns', () => {
    const r = dailyReturns([100, 110, 99]);
    expect(r[0]).toBeCloseTo(0.1, 12);
    expect(r[1]).toBeCloseTo(-0.1, 12);
  });
  it('mean/stdev (표본 n-1)', () => {
    expect(mean([0.1, -0.1])).toBeCloseTo(0, 12);
    expect(stdev([0.1, -0.1])).toBeCloseTo(0.14142136, 7);
  });
});

describe('metrics: 낙폭', () => {
  it('drawdownSeries', () => {
    const dd = drawdownSeries([100, 120, 90, 150]);
    expect(dd[0]).toBeCloseTo(0, 12);
    expect(dd[1]).toBeCloseTo(0, 12);
    expect(dd[2]).toBeCloseTo(-0.25, 12);
    expect(dd[3]).toBeCloseTo(0, 12);
  });
  it('maxDrawdown 값/피크/저점', () => {
    const { mdd, peakIdx, troughIdx } = maxDrawdown([100, 120, 90, 150]);
    expect(mdd).toBeCloseTo(-0.25, 12);
    expect(peakIdx).toBe(1);
    expect(troughIdx).toBe(2);
  });
  it('drawdownDuration 회복', () => {
    expect(drawdownDuration([100, 120, 90, 150])).toEqual({ maxDays: 2, recovered: true });
  });
  it('drawdownDuration 미회복', () => {
    expect(drawdownDuration([100, 90, 80])).toEqual({ maxDays: 2, recovered: false });
  });
  it('drawdownDuration 단조 상승은 0 (수중 없음)', () => {
    expect(drawdownDuration([100, 110, 120, 130])).toEqual({ maxDays: 0, recovered: true });
  });
  it('ulcerIndex (퍼센트)', () => {
    expect(ulcerIndex([100, 120, 90, 150])).toBeCloseTo(12.5, 9);
  });
});

describe('metrics: 연수/CAGR', () => {
  it('yearsBetween 4년 정확', () => {
    expect(yearsBetween('2000-01-01', '2004-01-01')).toBeCloseTo(4.0, 9);
  });
  it('cagr', () => {
    expect(cagr(100, 200, 1)).toBeCloseTo(1.0, 12);
    expect(cagr(100, 200, 2)).toBeCloseTo(Math.SQRT2 - 1, 12);
    expect(cagr(100, 400, 2)).toBeCloseTo(1.0, 12);
  });
  it('cagr 비정상 입력 가드', () => {
    expect(cagr(0, 200, 1)).toBe(0);
    expect(cagr(100, 200, 0)).toBe(0);
  });
});

describe('metrics: computeMetrics 통합 (폐형식)', () => {
  const m = computeMetrics({
    dates: ['2000-01-01', '2002-01-01', '2004-01-01'],
    value: [100, 110, 99],
    weight: [0.5, 0.5, 0.5],
    trades: [],
    initialValue: 100,
  });
  it('totalReturn / years / cagr', () => {
    expect(m.totalReturn).toBeCloseTo(-0.01, 12);
    expect(m.years).toBeCloseTo(4.0, 9);
    expect(m.cagr).toBeCloseTo(Math.pow(0.99, 0.25) - 1, 12);
  });
  it('mdd / volatility / sharpe', () => {
    expect(m.mdd).toBeCloseTo(99 / 110 - 1, 12);
    expect(m.volatility).toBeCloseTo(0.14142136 * Math.sqrt(252), 6);
    expect(m.sharpe).toBeCloseTo(0, 12);
  });
  it('avgWeight', () => {
    expect(m.avgWeight).toBeCloseTo(0.5, 12);
  });
});
