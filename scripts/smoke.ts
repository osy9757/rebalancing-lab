import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeTicker } from '../src/lib/analysis';
import type { PriceSeries } from '../src/lib/types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const load = (s: string): PriceSeries =>
  JSON.parse(readFileSync(resolve(__dirname, `../src/data/series/${s}.json`), 'utf8'));

const pct = (x: number) => (x * 100).toFixed(1).padStart(7) + '%';
const num = (x: number, d = 2) => x.toFixed(d).padStart(7);

for (const sym of ['SPY', 'QQQ', 'AAPL', 'NVDA', 'KO']) {
  const s = load(sym);
  const a = analyzeTicker(s, { start: '2017-01-01' });
  console.log(`\n══ ${sym} (${a.start} ~ ${a.end})  BuyHold총수익 CAGR=${pct(a.buyHoldTR.metrics.cagr)} MDD=${pct(a.buyHoldTR.metrics.mdd)} ══`);
  console.log('  ' + 'strategy'.padEnd(22) + 'CAGR'.padStart(8) + 'Vol'.padStart(8) + 'MDD'.padStart(8) + 'Sharpe'.padStart(8) + 'Calmar'.padStart(8) + 'Trades'.padStart(8) + ' vsBH-CAGR  vol↓   mdd↓');
  for (const r of a.rows) {
    const m = r.result.metrics;
    const c = r.vsBuyHold;
    console.log(
      '  ' +
        r.def.short.padEnd(22) +
        pct(m.cagr) +
        ' ' + pct(m.volatility) +
        ' ' + pct(m.mdd) +
        ' ' + num(m.sharpe) +
        ' ' + num(m.calmar) +
        num(m.trades, 0).padStart(8) +
        '  ' + pct(c.excessCagr) + ' ' + pct(c.volReduction) + ' ' + pct(c.mddReduction),
    );
  }
}
