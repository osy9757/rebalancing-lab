// Yahoo Finance 일봉 데이터 페치 → src/data/series/<symbol>.json (compact columnar)
// 매매가: 분할조정 close. 배당: ex-div 날짜·금액(현금 입금용). adjClose: 총수익 벤치마크용.
import YahooFinance from 'yahoo-finance2';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../src/data/series');

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });

/** @type {{symbol:string,name:string,category:string}[]} */
const TICKERS = [
  { symbol: 'SPY', name: 'S&P 500 ETF', category: 'ETF' },
  { symbol: 'QQQ', name: 'Nasdaq 100 ETF', category: 'ETF' },
  { symbol: 'AAPL', name: 'Apple', category: 'STOCK' },
  { symbol: 'MSFT', name: 'Microsoft', category: 'STOCK' },
  { symbol: 'NVDA', name: 'NVIDIA', category: 'STOCK' },
  { symbol: 'JNJ', name: 'Johnson & Johnson', category: 'STOCK' },
  { symbol: 'KO', name: 'Coca-Cola', category: 'STOCK' },
  { symbol: 'JPM', name: 'JPMorgan Chase', category: 'STOCK' },
  { symbol: 'BRK-B', name: 'Berkshire Hathaway B', category: 'STOCK' },
];

const PERIOD1 = '1990-01-01';
const TODAY = new Date().toISOString().slice(0, 10);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ymd = (d) => new Date(d).toISOString().slice(0, 10);

async function fetchOne(t, attempt = 1) {
  try {
    const r = await yf.chart(t.symbol, {
      period1: PERIOD1,
      period2: TODAY,
      interval: '1d',
      events: 'div,split',
    });

    // 배당 맵: ex-div 날짜(YYYY-MM-DD) → 금액 (분할조정 금액)
    const divMap = new Map();
    for (const d of r.events?.dividends ?? []) {
      divMap.set(ymd(d.date), (divMap.get(ymd(d.date)) ?? 0) + d.amount);
    }

    const dates = [];
    const close = [];
    const adjClose = [];
    const dividends = []; // [indexInDates, amount]

    for (const q of r.quotes) {
      if (q.close == null || !isFinite(q.close) || q.close <= 0) continue; // 거래정지/공휴일 제거
      const ds = ymd(q.date);
      const idx = dates.length;
      dates.push(ds);
      close.push(round(q.close));
      adjClose.push(q.adjclose != null && isFinite(q.adjclose) ? round(q.adjclose) : round(q.close));
      const dv = divMap.get(ds);
      if (dv && dv > 0) dividends.push([idx, round(dv, 6)]);
    }

    if (dates.length === 0) throw new Error('no rows');

    const out = {
      symbol: t.symbol,
      name: t.name,
      category: t.category,
      currency: r.meta?.currency ?? 'USD',
      start: dates[0],
      end: dates[dates.length - 1],
      count: dates.length,
      dates,
      close,
      adjClose,
      dividends,
    };
    await writeFile(resolve(OUT_DIR, `${t.symbol}.json`), JSON.stringify(out));
    console.log(
      `  ✓ ${t.symbol.padEnd(6)} ${out.count} rows  ${out.start}~${out.end}  divs=${dividends.length}`,
    );
    return { symbol: t.symbol, name: t.name, category: t.category, start: out.start, end: out.end, count: out.count };
  } catch (e) {
    if (attempt < 4) {
      const wait = attempt * 3000;
      console.log(`  … ${t.symbol} retry ${attempt} after ${wait}ms (${String(e.message).slice(0, 80)})`);
      await sleep(wait);
      return fetchOne(t, attempt + 1);
    }
    console.error(`  ✗ ${t.symbol} FAILED: ${e.message}`);
    return null;
  }
}

function round(x, dp = 4) {
  const f = 10 ** dp;
  return Math.round(x * f) / f;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  console.log(`Fetching ${TICKERS.length} tickers (${PERIOD1} ~ ${TODAY})…`);
  const manifest = [];
  for (const t of TICKERS) {
    const m = await fetchOne(t);
    if (m) manifest.push(m);
    await sleep(1500); // rate-limit 회피
  }
  manifest.sort((a, b) => (a.category < b.category ? -1 : 1) || a.symbol.localeCompare(b.symbol));
  await writeFile(
    resolve(OUT_DIR, '../manifest.json'),
    JSON.stringify({ generatedAt: TODAY, tickers: manifest }, null, 2),
  );
  console.log(`\nDone. ${manifest.length}/${TICKERS.length} tickers → src/data/series/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
