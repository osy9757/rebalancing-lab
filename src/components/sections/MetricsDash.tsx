import { useState } from 'react';
import { Card, SectionHeader, Chip, DeltaBadge, Select } from '../ui';
import { TickerPicker, TickerBadge, MetricGrid } from '../shared';
import { DrawdownChart, WeightChart } from '../charts';
import { STRATEGY_SET, BASE_STRATEGY_ID, compare, type Comparison } from '../../lib/analysis';
import { useStrategy, useBuyHoldTR } from '../../hooks/useAnalysis';
import { fmtPct, fmtNum, fmtDate } from '../../lib/format';

// ── 지표 해설 데이터 ─────────────────────────────────────────────────────
const EXPLANATIONS: {
  key: string;
  name: string;
  what: string;
  how: string;
  goodLow: boolean;
}[] = [
  {
    key: 'mdd',
    name: '최대낙폭 MDD',
    what: '전고점 대비 포트폴리오가 최대 얼마나 하락했는지를 나타내는 손실 깊이 지표입니다.',
    how: '낮을수록(0에 가까울수록) 좋음 — 절댓값이 클수록 그만큼 크게 빠진 구간이 있었다는 의미입니다.',
    goodLow: true,
  },
  {
    key: 'sharpe',
    name: '샤프지수',
    what: '변동성(위험) 1단위당 초과수익이 얼마인지 나타내는 위험 조정 수익 지표입니다.',
    how: '높을수록 좋음 — 같은 수익이라도 덜 출렁이면 샤프가 높아집니다. 1 이상이면 양호합니다.',
    goodLow: false,
  },
  {
    key: 'sortino',
    name: '소르티노지수',
    what: '하락 변동성만 위험으로 간주하고 초과수익을 나눈 지표로, 샤프지수보다 정밀합니다.',
    how: '높을수록 좋음 — 상승 변동은 패널티 없이 하락 리스크만 측정하므로 실질 투자 경험에 가깝습니다.',
    goodLow: false,
  },
  {
    key: 'calmar',
    name: '칼마지수',
    what: 'CAGR(연복리수익)을 MDD 절댓값으로 나눈 낙폭 대비 수익 효율 지표입니다.',
    how: '높을수록 좋음 — 같은 MDD라면 수익이 클수록, 같은 수익이라면 MDD가 낮을수록 칼마가 높습니다.',
    goodLow: false,
  },
  {
    key: 'ulcerIndex',
    name: '얼서지수(Ulcer Index)',
    what: '낙폭의 제곱평균제곱근으로, 손실의 깊이와 지속 기간을 모두 반영하는 고통 지수입니다.',
    how: '낮을수록 좋음 — 오래 깊게 빠질수록 값이 커지므로 투자자가 느끼는 불안을 잘 표현합니다.',
    goodLow: true,
  },
  {
    key: 'martinRatio',
    name: '마틴지수(Martin Ratio)',
    what: 'CAGR을 얼서지수로 나눈 것으로, 낙폭 고통 대비 수익 효율을 측정합니다.',
    how: '높을수록 좋음 — 얼서지수가 낮고 수익이 높을수록 마틴지수도 높아집니다.',
    goodLow: false,
  },
];

// ── 비교 카드 ────────────────────────────────────────────────────────────
interface ComparisonCardProps {
  title: string;
  c: Comparison;
}

function ComparisonCard({ title, c }: ComparisonCardProps) {
  const rows: { label: string; value: number; fmt: (v: number) => string }[] = [
    { label: '초과 CAGR', value: c.excessCagr, fmt: fmtPct },
    { label: '변동성 감소', value: c.volReduction, fmt: fmtPct },
    { label: 'MDD 감소', value: c.mddReduction, fmt: fmtPct },
    { label: '샤프 차이', value: c.sharpeDelta, fmt: fmtNum },
    { label: '칼마 차이', value: c.calmarDelta, fmt: fmtNum },
  ];
  return (
    <Card className="p-5">
      <div className="text-[13px] font-bold text-gray-500 mb-3">{title}</div>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3">
            <span className="text-[13px] text-gray-600">{r.label}</span>
            <DeltaBadge value={r.value} format={r.fmt} />
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── 메인 섹션 ────────────────────────────────────────────────────────────
export function MetricsDash() {
  const [symbol, setSymbol] = useState('AAPL');
  const [strategyId, setStrategyId] = useState(BASE_STRATEGY_ID);

  const def = STRATEGY_SET.find((d) => d.id === strategyId)!;
  const result = useStrategy(symbol, def.params);
  const buyHoldTR = useBuyHoldTR(symbol);
  const staticResult = useStrategy(symbol, { kind: 'static' });

  const { metrics } = result;
  const cmpBuyHold = compare(metrics, buyHoldTR.metrics);
  const cmpStatic = compare(metrics, staticResult.metrics);

  const stratOptions = STRATEGY_SET.map((d) => ({
    value: d.id,
    label: `${d.group} · ${d.short}`,
  }));

  return (
    <section id="metrics" className="space-y-6">
      <SectionHeader
        eyebrow="STEP 3"
        title="MDD·샤프·칼마… 전문 지표로 평가하기"
        desc="수익률 하나만으로는 전략의 가치를 알 수 없습니다. 얼마나 빠졌는지(MDD), 위험 대비 수익은 충분한지(샤프·칼마·마틴)를 함께 봐야 좋은 전략인지 판단할 수 있습니다."
      />

      {/* ── 컨트롤 ── */}
      <Card className="p-5">
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2 flex-wrap gap-1">
              <div className="text-[12px] font-semibold text-gray-400">종목 선택</div>
              <div className="text-[12px] text-gray-400 tnum">
                분석 기간 {fmtDate(result.dates[0])} ~ {fmtDate(result.dates[result.dates.length - 1])} · 전체 가용기간
              </div>
            </div>
            <TickerPicker value={symbol} onChange={setSymbol} />
          </div>
          <div>
            <div className="text-[12px] font-semibold text-gray-400 mb-2">전략 선택</div>
            <Select
              value={strategyId}
              onChange={setStrategyId}
              options={stratOptions}
              className="w-full sm:w-auto min-w-[260px]"
            />
          </div>
        </div>
      </Card>

      {/* ── 전체 지표 그리드 ── */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <TickerBadge symbol={symbol} />
          <Chip tone="blue">{def.short}</Chip>
        </div>
        <MetricGrid
          m={metrics}
          keys={[
            'cagr',
            'totalReturn',
            'finalValue',
            'volatility',
            'mdd',
            'maxDrawdownDays',
            'sharpe',
            'sortino',
            'calmar',
            'ulcerIndex',
            'martinRatio',
            'avgWeight',
            'trades',
            'totalTurnover',
            'totalCost',
            'worstDay',
          ]}
          cols={4}
        />
      </Card>

      {/* ── 차트 2열 ── */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="font-bold text-gray-900 text-[15px] mb-1">낙폭(Drawdown) 곡선</div>
          <div className="flex flex-wrap gap-4 text-[13px] text-gray-500 mb-4">
            <span>
              MDD{' '}
              <span className="font-bold text-toss-red tnum">{fmtPct(metrics.mdd)}</span>
            </span>
            <span>
              최장 회복기간{' '}
              <span className="font-bold text-gray-700 tnum">{metrics.maxDrawdownDays}일</span>
            </span>
          </div>
          <DrawdownChart result={result} height={200} />
        </Card>

        <Card className="p-5">
          <div className="font-bold text-gray-900 text-[15px] mb-1">주식 비중 추이</div>
          <div className="text-[13px] text-gray-500 mb-4">
            평균 비중{' '}
            <span className="font-bold text-toss-blue tnum">{fmtPct(metrics.avgWeight)}</span>
          </div>
          <WeightChart result={result} height={180} />
        </Card>
      </div>

      {/* ── 비교 패널 ── */}
      <div>
        <div className="text-[14px] text-gray-600 leading-relaxed mb-3">
          리밸런싱 전략의 핵심 가치는{' '}
          <b className="text-gray-900">수익률 향상이 아니라 리스크 감소</b>입니다.
          벤치마크 대비 변동성과 MDD가 얼마나 줄었는지 확인하세요.
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <ComparisonCard title="vs 매수후보유 (총수익)" c={cmpBuyHold} />
          <ComparisonCard title="vs 50:50 고정 비중" c={cmpStatic} />
        </div>
      </div>

      {/* ── 지표 해설 ── */}
      <div>
        <div className="font-bold text-gray-900 text-[17px] mb-3">
          지표 해설 — 각 숫자가 말하는 것
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXPLANATIONS.map((e) => (
            <Card key={e.key} className="p-4">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="font-bold text-gray-900 text-[14px]">{e.name}</span>
                <Chip tone={e.goodLow ? 'red' : 'green'}>
                  {e.goodLow ? '낮을수록 좋음' : '높을수록 좋음'}
                </Chip>
              </div>
              <p className="text-[13px] text-gray-600 leading-relaxed mb-1.5">{e.what}</p>
              <p className="text-[12px] text-gray-400 leading-relaxed">{e.how}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
