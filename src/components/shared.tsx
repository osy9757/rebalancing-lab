import type { Metrics } from '../lib/types';
import { ETFS, STOCKS, MANIFEST } from '../data/prices';
import { fmtPct, fmtNum, fmtMultiple, fmtInt, fmtMoney, signColor } from '../lib/format';
import { Card, Chip, cn } from './ui';

// ── 종목 선택 ───────────────────────────────────────────────────────────
export const TICKER_OPTIONS = MANIFEST.tickers.map((t) => ({
  value: t.symbol,
  label: t.symbol,
  name: t.name,
  category: t.category,
}));

export function TickerPicker({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (s: string) => void;
  className?: string;
}) {
  const Group = ({ title, items }: { title: string; items: typeof ETFS }) => (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[12px] font-semibold text-gray-400 mr-1">{title}</span>
      {items.map((t) => (
        <button
          key={t.symbol}
          onClick={() => onChange(t.symbol)}
          title={t.name}
          className={cn(
            'px-3 py-1.5 rounded-lg text-[13px] font-bold transition-colors tnum',
            value === t.symbol
              ? 'bg-toss-blue text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
          )}
        >
          {t.symbol}
        </button>
      ))}
    </div>
  );
  return (
    <div className={cn('flex flex-col sm:flex-row gap-2.5', className)}>
      <Group title="ETF" items={ETFS} />
      <Group title="개별주" items={STOCKS} />
    </div>
  );
}

// ── 지표 중앙 정의 (라벨·설명·포맷·좋은방향) ────────────────────────────
export type MetricKey =
  | 'cagr'
  | 'totalReturn'
  | 'finalValue'
  | 'volatility'
  | 'mdd'
  | 'sharpe'
  | 'sortino'
  | 'calmar'
  | 'ulcerIndex'
  | 'martinRatio'
  | 'maxDrawdownDays'
  | 'trades'
  | 'totalTurnover'
  | 'totalCost'
  | 'avgWeight'
  | 'bestDay'
  | 'worstDay';

interface MetricDef {
  label: string;
  tip: string;
  fmt: (m: Metrics) => string;
  // 값의 부호색 적용 여부 (수익률류)
  colored?: boolean;
  rawPct?: (m: Metrics) => number; // 색상 판단용 원시값
}

export const METRIC_DEFS: Record<MetricKey, MetricDef> = {
  cagr: { label: '연복리수익률 CAGR', tip: '연평균 복리 성장률. (최종/초기)^(1/연수)-1', fmt: (m) => fmtPct(m.cagr), colored: true, rawPct: (m) => m.cagr },
  totalReturn: { label: '총수익률', tip: '전체 기간 누적 수익률', fmt: (m) => fmtPct(m.totalReturn), colored: true, rawPct: (m) => m.totalReturn },
  finalValue: { label: '최종 자산', tip: '$10,000 시작 시 최종 평가금액', fmt: (m) => fmtMoney(m.finalValue) },
  volatility: { label: '변동성(연율)', tip: '일수익률 표준편차 × √252. 낮을수록 안정적', fmt: (m) => fmtPct(m.volatility) },
  mdd: { label: '최대낙폭 MDD', tip: '전고점 대비 최대 하락폭. 0에 가까울수록 좋음', fmt: (m) => fmtPct(m.mdd), colored: true, rawPct: (m) => m.mdd },
  sharpe: { label: '샤프지수', tip: '위험(변동성) 1단위당 초과수익. 높을수록 좋음 (rf=0)', fmt: (m) => fmtNum(m.sharpe) },
  sortino: { label: '소르티노지수', tip: '하방위험 1단위당 수익. 높을수록 좋음', fmt: (m) => fmtNum(m.sortino) },
  calmar: { label: '칼마지수', tip: 'CAGR ÷ |MDD|. 낙폭 대비 수익효율', fmt: (m) => fmtNum(m.calmar) },
  ulcerIndex: { label: '얼서지수', tip: '낙폭의 제곱평균제곱근(%). 고통의 깊이·길이. 낮을수록 좋음', fmt: (m) => fmtNum(m.ulcerIndex) },
  martinRatio: { label: '마틴지수', tip: 'CAGR ÷ 얼서지수. 낙폭고통 대비 수익', fmt: (m) => fmtNum(m.martinRatio) },
  maxDrawdownDays: { label: '최장 회복기간', tip: '전고점 회복까지 최대 거래일 수', fmt: (m) => `${fmtInt(m.maxDrawdownDays)}일` },
  trades: { label: '총 거래횟수', tip: '리밸런싱 체결 횟수(초기 매수 포함)', fmt: (m) => fmtInt(m.trades) },
  totalTurnover: { label: '누적 회전율', tip: '거래명목금액 ÷ 그날 자산가치의 누적합', fmt: (m) => fmtMultiple(m.totalTurnover) },
  totalCost: { label: '총 거래비용', tip: '지불한 누적 거래비용', fmt: (m) => fmtMoney(m.totalCost, 0) },
  avgWeight: { label: '평균 주식비중', tip: '기간 평균 주식 비중', fmt: (m) => fmtPct(m.avgWeight) },
  bestDay: { label: '최고 하루', tip: '일간 최대 상승', fmt: (m) => fmtPct(m.bestDay), colored: true, rawPct: (m) => m.bestDay },
  worstDay: { label: '최악 하루', tip: '일간 최대 하락', fmt: (m) => fmtPct(m.worstDay), colored: true, rawPct: (m) => m.worstDay },
};

export function MetricTile({ k, m }: { k: MetricKey; m: Metrics }) {
  const d = METRIC_DEFS[k];
  const color = d.colored && d.rawPct ? signColor(d.rawPct(m)) : 'text-gray-900';
  return (
    <div className="px-3.5 py-3 rounded-xl bg-gray-50" title={d.tip}>
      <div className="text-[12px] text-gray-500 font-medium mb-1 leading-tight">{d.label}</div>
      <div className={cn('text-[18px] font-bold tnum tracking-tight', color)}>{d.fmt(m)}</div>
    </div>
  );
}

export function MetricGrid({
  m,
  keys,
  cols = 4,
}: {
  m: Metrics;
  keys: MetricKey[];
  cols?: 2 | 3 | 4 | 5 | 6;
}) {
  const colClass: Record<number, string> = {
    2: 'grid-cols-2',
    3: 'grid-cols-2 sm:grid-cols-3',
    4: 'grid-cols-2 sm:grid-cols-4',
    5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
    6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
  };
  return (
    <div className={cn('grid gap-2.5', colClass[cols])}>
      {keys.map((k) => (
        <MetricTile key={k} k={k} m={m} />
      ))}
    </div>
  );
}

// ── 비교 헤더(종목명 칩) ────────────────────────────────────────────────
export function TickerBadge({ symbol }: { symbol: string }) {
  const t = MANIFEST.tickers.find((x) => x.symbol === symbol);
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-bold text-gray-900 tnum">{symbol}</span>
      {t && <Chip tone={t.category === 'ETF' ? 'blue' : 'gray'}>{t.category === 'ETF' ? 'ETF' : '개별주'}</Chip>}
      {t && <span className="text-gray-400 text-[13px]">{t.name}</span>}
    </span>
  );
}

export { Card };
