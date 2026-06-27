import type { PriceSeries } from '../lib/types';
import manifestJson from './manifest.json';

export interface TickerMeta {
  symbol: string;
  name: string;
  category: 'ETF' | 'STOCK';
  start: string;
  end: string;
  count: number;
}

export const MANIFEST = manifestJson as { generatedAt: string; tickers: TickerMeta[] };

// 모든 시계열을 번들 (eager) — 엔진이 브라우저에서 라이브 실행
const modules = import.meta.glob<{ default: PriceSeries }>('./series/*.json', { eager: true });

const SERIES: Record<string, PriceSeries> = {};
for (const path in modules) {
  const s = modules[path].default;
  SERIES[s.symbol] = s;
}

export function getSeries(symbol: string): PriceSeries {
  const s = SERIES[symbol];
  if (!s) throw new Error(`Unknown symbol: ${symbol}`);
  return s;
}

export function allSymbols(): string[] {
  return MANIFEST.tickers.map((t) => t.symbol);
}

export function tickerMeta(symbol: string): TickerMeta {
  const m = MANIFEST.tickers.find((t) => t.symbol === symbol);
  if (!m) throw new Error(`Unknown symbol: ${symbol}`);
  return m;
}

export const ETFS = MANIFEST.tickers.filter((t) => t.category === 'ETF');
export const STOCKS = MANIFEST.tickers.filter((t) => t.category === 'STOCK');
