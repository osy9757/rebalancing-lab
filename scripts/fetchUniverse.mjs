// 50:50 리밸런싱(변동성 하베스팅) 적합성 검증용 후보 유니버스 수집 → data/universe/<sym>.json
// 가설: 고변동성 + 평균회귀 + 생존가능 우량주일수록 리밸런싱 프리미엄이 크다.
import YahooFinance from 'yahoo-finance2';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../data/universe');
const yf = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });

// category: 가설상 적합도 그룹. hypo: 기대 적합도(상/중/하)
const UNIVERSE = [
  // 반도체·테크 시클리컬 (고변동성·시클리컬 → 적합 기대 상)
  { s: 'INTC', n: 'Intel', c: '반도체·시클리컬', hypo: 'high' },
  { s: 'MU', n: 'Micron', c: '반도체·시클리컬', hypo: 'high' },
  { s: 'AMD', n: 'AMD', c: '반도체·시클리컬', hypo: 'high' },
  { s: 'QCOM', n: 'Qualcomm', c: '반도체·시클리컬', hypo: 'high' },
  { s: 'NVDA', n: 'NVIDIA', c: '반도체·시클리컬', hypo: 'mid' },
  // 에너지 (커머디티 시클리컬 → 적합 기대 상)
  { s: 'XOM', n: 'ExxonMobil', c: '에너지', hypo: 'high' },
  { s: 'CVX', n: 'Chevron', c: '에너지', hypo: 'high' },
  { s: 'OXY', n: 'Occidental', c: '에너지', hypo: 'high' },
  // 금융 (시클리컬 → 적합 기대 상)
  { s: 'BAC', n: 'Bank of America', c: '금융', hypo: 'high' },
  { s: 'C', n: 'Citigroup', c: '금융', hypo: 'high' },
  { s: 'GS', n: 'Goldman Sachs', c: '금융', hypo: 'high' },
  { s: 'JPM', n: 'JPMorgan', c: '금융', hypo: 'mid' },
  // 산업재·자동차·소재 (시클리컬 → 적합 기대 상)
  { s: 'BA', n: 'Boeing', c: '산업재·소재', hypo: 'high' },
  { s: 'CAT', n: 'Caterpillar', c: '산업재·소재', hypo: 'mid' },
  { s: 'F', n: 'Ford', c: '산업재·소재', hypo: 'high' },
  { s: 'FCX', n: 'Freeport-McMoRan', c: '산업재·소재', hypo: 'high' },
  { s: 'NEM', n: 'Newmont (금광)', c: '산업재·소재', hypo: 'high' },
  // 변동성 큰 성장주 (고변동성이나 강한 추세 → 혼합)
  { s: 'TSLA', n: 'Tesla', c: '변동성 성장주', hypo: 'mid' },
  { s: 'NFLX', n: 'Netflix', c: '변동성 성장주', hypo: 'mid' },
  { s: 'META', n: 'Meta', c: '변동성 성장주', hypo: 'mid' },
  { s: 'AAPL', n: 'Apple', c: '변동성 성장주', hypo: 'mid' },
  { s: 'MSFT', n: 'Microsoft', c: '변동성 성장주', hypo: 'low' },
  // 섹터·테마 ETF (고변동성·평균회귀 → 적합 기대 상)
  { s: 'SMH', n: '반도체 ETF', c: '테마 ETF', hypo: 'high' },
  { s: 'XLE', n: '에너지 섹터 ETF', c: '테마 ETF', hypo: 'high' },
  { s: 'GDX', n: '금광 ETF', c: '테마 ETF', hypo: 'high' },
  { s: 'ARKK', n: 'ARK 혁신 ETF', c: '테마 ETF', hypo: 'high' },
  { s: 'KWEB', n: '중국 인터넷 ETF', c: '테마 ETF', hypo: 'high' },
  { s: 'IWM', n: '러셀2000 소형주 ETF', c: '테마 ETF', hypo: 'mid' },
  { s: 'XBI', n: '바이오텍 ETF', c: '테마 ETF', hypo: 'high' },
  // 방어·스무스 컴파운더 (저변동성 → 적합 기대 하, 대조군)
  { s: 'KO', n: 'Coca-Cola', c: '방어·저변동성', hypo: 'low' },
  { s: 'PG', n: 'Procter & Gamble', c: '방어·저변동성', hypo: 'low' },
  { s: 'JNJ', n: 'Johnson & Johnson', c: '방어·저변동성', hypo: 'low' },
  { s: 'WMT', n: 'Walmart', c: '방어·저변동성', hypo: 'low' },
  // 브로드 베이스라인
  { s: 'SPY', n: 'S&P 500 ETF', c: '브로드 베이스라인', hypo: 'low' },
  { s: 'QQQ', n: 'Nasdaq 100 ETF', c: '브로드 베이스라인', hypo: 'low' },
  { s: 'BRK-B', n: 'Berkshire Hathaway B', c: '브로드 베이스라인', hypo: 'low' },
];

const PERIOD1 = '1990-01-01';
const TODAY = new Date().toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ymd = (d) => new Date(d).toISOString().slice(0, 10);
const round = (x, dp = 4) => Math.round(x * 10 ** dp) / 10 ** dp;

async function fetchOne(t, attempt = 1) {
  try {
    const r = await yf.chart(t.s, { period1: PERIOD1, period2: TODAY, interval: '1d', events: 'div,split' });
    const divMap = new Map();
    for (const d of r.events?.dividends ?? []) divMap.set(ymd(d.date), (divMap.get(ymd(d.date)) ?? 0) + d.amount);
    const dates = [], close = [], adjClose = [], dividends = [];
    for (const q of r.quotes) {
      if (q.close == null || !isFinite(q.close) || q.close <= 0) continue;
      const ds = ymd(q.date), idx = dates.length;
      dates.push(ds);
      close.push(round(q.close));
      adjClose.push(q.adjclose != null && isFinite(q.adjclose) ? round(q.adjclose) : round(q.close));
      const dv = divMap.get(ds);
      if (dv && dv > 0) dividends.push([idx, round(dv, 6)]);
    }
    if (!dates.length) throw new Error('no rows');
    const out = {
      symbol: t.s, name: t.n, category: t.c, hypo: t.hypo,
      currency: r.meta?.currency ?? 'USD',
      start: dates[0], end: dates[dates.length - 1], count: dates.length,
      dates, close, adjClose, dividends,
    };
    await writeFile(resolve(OUT_DIR, `${t.s}.json`), JSON.stringify(out));
    console.log(`  ✓ ${t.s.padEnd(6)} ${String(out.count).padStart(5)} rows  ${out.start}~${out.end}  ${t.c}`);
    return { symbol: t.s, name: t.n, category: t.c, hypo: t.hypo, start: out.start, end: out.end, count: out.count };
  } catch (e) {
    if (attempt < 4) { await sleep(attempt * 3000); return fetchOne(t, attempt + 1); }
    console.error(`  ✗ ${t.s} FAILED: ${e.message}`);
    return null;
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  console.log(`Fetching ${UNIVERSE.length} universe tickers…`);
  const manifest = [];
  for (const t of UNIVERSE) {
    const m = await fetchOne(t);
    if (m) manifest.push(m);
    await sleep(1300);
  }
  await writeFile(resolve(OUT_DIR, 'manifest.json'), JSON.stringify({ generatedAt: TODAY, tickers: manifest }, null, 2));
  console.log(`\nDone. ${manifest.length}/${UNIVERSE.length} → data/universe/`);
}
main().catch((e) => { console.error(e); process.exit(1); });
