// 계단식 하락에서 50:50 리밸런싱의 거동을 폐형식 도출 + 엔진으로 검증
import { runBacktest } from '../src/lib/backtest/engine';
import type { Bars, BacktestConfig, StrategyParams } from '../src/lib/types';

const cfg = (strategy: StrategyParams, costBps = 0): BacktestConfig => ({
  initialCash: 10000, targetWeight: 0.5, costBps, reinvestDividends: false, cashAnnualYield: 0, strategy,
});
const mkBars = (close: number[]): Bars => ({
  dates: close.map((_, i) => new Date(Date.UTC(2020, 0, 1) + i * 86400000).toISOString().slice(0, 10)),
  close, div: close.map(() => 0),
});
const money = (x: number) => '$' + x.toFixed(0).padStart(6);
const pct = (x: number) => (x * 100).toFixed(1) + '%';

// 가격경로: 15% 스텝(×0.85)으로 밴드 ±10%를 확실히 넘겨 매 스텝 트리거 (부동소수 모호성 제거)
const DOWN = 0.85, N = 28; // 0.85^28 ≈ 0.01 → 가격 1%까지
const buildDecline = () => { const p = [100]; for (let i = 0; i < N; i++) p.push(p[p.length - 1] * DOWN); return p; };
const buildRoundTrip = () => { const p = buildDecline(); const up = 1 / DOWN; for (let i = 0; i < N; i++) p.push(p[p.length - 1] * up); return p; };
// 바닥 부근 횡보(휩쏘): 100↔85 진동 30회 (매 스텝 확실히 트리거)
const buildChop = () => { const p = [100]; for (let i = 0; i < 60; i++) p.push(i % 2 === 0 ? 85 : 100); return p; };

function run(name: string, close: number[]) {
  const reb = runBacktest(mkBars(close), cfg({ kind: 'threshold', band: 0.1 }), 'X');
  const sta = runBacktest(mkBars(close), cfg({ kind: 'static' }), 'X');
  const bh = runBacktest(mkBars(close), cfg({ kind: 'buyHold' }), 'X');
  const last = (r: typeof reb) => r.value[r.value.length - 1];
  console.log(`\n══ ${name} (가격 ${close[0]}→${close[close.length - 1].toFixed(2)}, ${close.length - 1} 스텝) ══`);
  console.log(`  리밸런싱 50:50 : ${money(last(reb))}  (${pct(last(reb) / 10000 - 1)})  거래 ${reb.trades.length}회`);
  console.log(`  고정 50:50     : ${money(last(sta))}  (${pct(last(sta) / 10000 - 1)})  거래 ${sta.trades.length}회`);
  console.log(`  매수후보유100% : ${money(last(bh))}  (${pct(last(bh) / 10000 - 1)})`);
  return { reb, sta, bh };
}

const downF = (DOWN + 1) / 2;      // 하락 스텝당 총자산 배수 (m+1)/2
const upF = (1 / DOWN + 1) / 2;     // 상승 스텝당 총자산 배수
console.log('━━━ 폐형식 도출 검증 (15% 스텝, 매 스텝 리밸런싱) ━━━');
console.log(`리밸런싱 후 stock=cash=T/2. 가격×m이면 거래전 총자산=(T/2)(m+1) → 스텝당 총자산 ×(m+1)/2`);
console.log(`  하락 m=0.85 → ×${downF.toFixed(4)} | 상승 m=${(1 / DOWN).toFixed(4)} → ×${upF.toFixed(4)} | 왕복1회 ×${(downF * upF).toFixed(5)}(=하베스트)`);
console.log(`예측 — 계단하락 ${N}스텝: 리밸=10000×${downF.toFixed(3)}^${N}=${money(10000 * downF ** N)}, 고정=${money(10000 * (0.5 * DOWN ** N + 0.5))}, 보유=${money(10000 * DOWN ** N)}`);

const dec = run('① 계단식 단조 하락 (회복 없음)', buildDecline());

// 현금 궤적: 리밸런싱은 현금이 0이 되는가?
const reb = dec.reb;
console.log('\n  [현금 궤적 검증] 리밸런싱 50:50 — 현금은 0이 되는가?');
const idxs = [0, 7, 14, 21, 28];
for (const i of idxs) {
  const cash = reb.value[i] * (1 - reb.weight[i]);
  console.log(`   스텝${String(i).padStart(2)} 가격 ${(100 * DOWN ** i).toFixed(2).padStart(7)} | 총자산 ${money(reb.value[i])} | 현금 ${money(cash)} (${pct(reb.weight[i] === 1 ? 0 : 1 - reb.weight[i])}) | 주식비중 ${pct(reb.weight[i])}`);
}
// 누적 매수 금액
const totalBuys = reb.trades.filter(t => t.side === 'buy').reduce((s, t) => s + t.notional, 0);
console.log(`   → 현금은 0이 아니라 항상 총자산의 50%. 단, 누적 ${money(totalBuys)}를 떨어지는 주식에 매수 투입(초기현금 $5,000의 ${(totalBuys / 5000).toFixed(1)}배).`);

const rt = run('② 완전 왕복 (1%까지 하락 후 100으로 회복)', buildRoundTrip());
console.log(`   → 가격은 제자리(100)인데 리밸런싱만 ${pct(rt.reb.value[rt.reb.value.length - 1] / 10000 - 1)} 수익 = 변동성 하베스트(Shannon's Demon).`);
console.log(`   예측: 10000×(${downF.toFixed(4)}×${upF.toFixed(4)})^${N}=10000×${(downF * upF).toFixed(5)}^${N}=${money(10000 * (downF * upF) ** N)}`);

console.log('\n━━━ 횡보 휩쏘: 거래비용의 잡음 ━━━');
const chopClose = buildChop();
for (const bps of [0, 5, 20]) {
  const r = runBacktest(mkBars(chopClose), cfg({ kind: 'threshold', band: 0.1 }, bps), 'X');
  const v = r.value[r.value.length - 1];
  console.log(`  비용 ${String(bps).padStart(2)}bps: 최종 ${money(v)} (${pct(v / 10000 - 1)})  거래 ${r.trades.length}회  누적비용 ${money(r.metrics.totalCost)}`);
}
// 허용오차 밴드(no-trade)로 휩쏘 완화
const wbEdge = runBacktest(mkBars(chopClose), cfg({ kind: 'weightBand', tolerance: 0.05, rebalanceTo: 'edge' }, 20), 'X');
console.log(`  [완화] 허용오차밴드(±5%p→경계,20bps): 최종 ${money(wbEdge.value[wbEdge.value.length - 1])}  거래 ${wbEdge.trades.length}회  누적비용 ${money(wbEdge.metrics.totalCost)}`);

// ── 더 나은 방법론 실증: 3개 레짐 × 전략 매트릭스 ─────────────────────
console.log('\n\n━━━ Perold-Sharpe 트레이드오프 실증 (3 레짐 × 전략) ━━━');

// 최소 CPPI 시뮬레이터 (floor 고정, 승수 m, 무비용). 시작 50% 주식 매칭.
function cppi(close: number[], m: number, floorFrac: number, V0 = 10000) {
  const F = floorFrac * V0;
  let shares = 0, cash = V0;
  for (let i = 0; i < close.length; i++) {
    const p = close[i];
    const V = shares * p + cash;
    const cushion = Math.max(0, V - F);
    const targetEq = Math.max(0, Math.min(V, m * cushion));
    const delta = targetEq - shares * p; // +매수/-매도
    shares += delta / p; cash -= delta;
  }
  const pf = close[close.length - 1];
  return shares * pf + cash;
}

const regimes = {
  '계단하락': buildDecline(),
  '완전왕복': buildRoundTrip(),
  '횡보진동': buildChop(),
};
const strat = (name: string, fn: (c: number[]) => number) => {
  const row = Object.values(regimes).map((c) => pct(fn(c) / 10000 - 1).padStart(8));
  console.log('  ' + name.padEnd(26) + row.join(' '));
};
console.log('  ' + '전략'.padEnd(24) + '  계단하락   완전왕복   횡보진동');
const last = (c: number[], s: StrategyParams) => { const r = runBacktest(mkBars(c), cfg(s), 'X'); return r.value[r.value.length - 1]; };
strat('50:50 리밸런싱(밴드10%)', (c) => last(c, { kind: 'threshold', band: 0.1 }));
strat('고정 50:50(무리밸런싱)', (c) => last(c, { kind: 'static' }));
strat('매수후보유 100%', (c) => last(c, { kind: 'buyHold' }));
strat('추세필터 방어(SMA5)', (c) => last(c, { kind: 'trendFiltered', band: 0.1, smaWindow: 5, mode: 'defensive' }));
strat('허용오차밴드(±10%p)', (c) => last(c, { kind: 'weightBand', tolerance: 0.1, rebalanceTo: 'target' }));
strat('CPPI(m=2, floor=75%)', (c) => last(c, { kind: 'cppi', multiplier: 2, floorPct: 0.75, band: 0.05 }));
strat('CPPI(m=3, floor=85%)', (c) => last(c, { kind: 'cppi', multiplier: 3, floorPct: 0.85, band: 0.05 }));
void cppi; // 표준 검증용 (엔진 cppi 사용)
