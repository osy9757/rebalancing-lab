import reportJson from './report-data.json';
import committeeJson from './committee.json';

export interface MetricBlock {
  vol: number;
  varianceRatio: number;
  buyHold: { cagr: number; vol: number; mdd: number; sharpe: number; calmar: number };
  staticCagr: number;
  threshold: { cagr: number; vol: number; mdd: number; sharpe: number; calmar: number; trades: number };
  rebalPremium: number;
  calmarUplift: number;
  sharpeUplift: number;
  mddReduction: number;
  volReduction: number;
}

export interface StrategyRow {
  id: string;
  group: string;
  label: string;
  cagr: number;
  vol: number;
  mdd: number;
  sharpe: number;
  calmar: number;
  ulcer: number;
  trades: number;
  excessCagrVsBH: number;
}

export type Rating = 'CORE' | 'SATELLITE' | 'TACTICAL' | 'NEUTRAL' | 'AVOID';

export interface CommitteeVerdict {
  rating: Rating;
  conviction: number;
  consensus: 'Unanimous' | 'Strong' | 'Split' | 'Single';
  rationale: string;
}

export interface ReportTicker {
  symbol: string;
  name: string;
  category: string;
  hypo: 'high' | 'mid' | 'low';
  fullStart: string;
  fullEnd: string;
  commonStart: string;
  commonFull: boolean;
  common: MetricBlock;
  full: MetricBlock;
  strategies: StrategyRow[];
  suitabilityScore: number;
  verdict?: CommitteeVerdict; // 위원회 판정 (committee.json에서 병합)
}

export interface ReportData {
  generatedAt: string;
  commonStart: string;
  note: string;
  tickers: ReportTicker[];
}

export interface Perspective {
  lens: string;
  thesis: string;
  caveat: string;
  highlights: { symbol: string; rating: Rating; reason: string }[];
}

export interface Committee {
  generatedAt: string;
  overallThesis: string;
  coreBasket: string[];
  portfolioRecommendation: string;
  stressCaveats: string[];
  perspectives: Perspective[];
  verdicts: Record<string, CommitteeVerdict>;
}

export const COMMITTEE = committeeJson as unknown as Committee;

const _report = reportJson as unknown as ReportData;
// 위원회 판정을 종목에 병합
for (const t of _report.tickers) t.verdict = COMMITTEE.verdicts[t.symbol];
export const REPORT = _report;

export const RATING_ORDER: Rating[] = ['CORE', 'SATELLITE', 'TACTICAL', 'NEUTRAL', 'AVOID'];

export const RATING_META: Record<Rating, { label: string; tone: 'green' | 'blue' | 'amber' | 'gray' | 'red'; desc: string }> = {
  CORE: { label: 'CORE', tone: 'green', desc: '전략 핵심 적합 (양의 하베스팅 프리미엄 + 생존우량)' },
  SATELLITE: { label: 'SATELLITE', tone: 'blue', desc: '적합하나 보조 (집중·구조 리스크 동반)' },
  TACTICAL: { label: 'TACTICAL', tone: 'amber', desc: '특정 레짐·전술적으로만' },
  NEUTRAL: { label: 'NEUTRAL', tone: 'gray', desc: '위험감소만, 하베스트 미미 (저변동)' },
  AVOID: { label: 'AVOID', tone: 'red', desc: '추세주 — 리밸런싱이 가치 파괴' },
};
