import { describe, it, expect } from 'vitest';
import { computeSMA, strategyLabel } from './strategies';

describe('computeSMA', () => {
  it('window=3 trailing, 미충족 구간 null', () => {
    expect(computeSMA([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });
  it('window=1 → 원본', () => {
    expect(computeSMA([10, 20, 30], 1)).toEqual([10, 20, 30]);
  });
});

describe('strategyLabel', () => {
  it('각 전략 라벨 생성', () => {
    expect(strategyLabel({ kind: 'threshold', band: 0.1 })).toContain('10%');
    expect(strategyLabel({ kind: 'weightBand', tolerance: 0.05, rebalanceTo: 'target' })).toContain('5%p');
    expect(strategyLabel({ kind: 'buyHold' })).toContain('100%');
    expect(strategyLabel({ kind: 'static' })).toContain('50:50');
  });
});
