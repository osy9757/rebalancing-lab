import { useState, useMemo } from 'react';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ZAxis,
  ResponsiveContainer,
} from 'recharts';
import { Card, SectionHeader, Chip, DeltaBadge, Select, cn } from '../ui';
import { TickerPicker } from '../shared';
import { EquityChart, SERIES_COLORS } from '../charts';
import { fmtPct, fmtNum, fmtInt, fmtMultiple, fmtDate, signColor } from '../../lib/format';
import { BASE_STRATEGY_ID } from '../../lib/analysis';
import { useTickerAnalysis } from '../../hooks/useAnalysis';

// ── Sort key type ──────────────────────────────────────────────────────────
type SortKey =
  | 'cagr'
  | 'volatility'
  | 'mdd'
  | 'sharpe'
  | 'calmar'
  | 'ulcerIndex'
  | 'trades';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'cagr', label: 'CAGR' },
  { value: 'volatility', label: '변동성 ↓' },
  { value: 'mdd', label: '낙폭 작은순' },
  { value: 'sharpe', label: '샤프' },
  { value: 'calmar', label: '칼마' },
  { value: 'ulcerIndex', label: '얼서 ↓' },
  { value: 'trades', label: '거래수 ↓' },
];

// ── Group chip colour map ──────────────────────────────────────────────────
const GROUP_TONE: Record<string, 'blue' | 'gray' | 'red' | 'green' | 'amber'> = {
  '기본 로직': 'blue',
  '가격밴드 스윕': 'gray',
  '허용오차': 'green',
  '지지선 타이밍': 'amber',
  '정기': 'red',
  '벤치마크': 'gray',
};

// ── Overlay strategy IDs (module-level constant; stable across renders) ────
const OVERLAY_IDS: string[] = [BASE_STRATEGY_ID, 'wb-10-t', 'trend-10-200-def'];

// ── Scatter data shape ─────────────────────────────────────────────────────
interface ScatterPoint {
  trades: number;
  cagr: number;
  label: string;
}

// ── Custom scatter tooltip ─────────────────────────────────────────────────
interface TooltipPayloadEntry {
  payload: ScatterPoint;
}

function ScatterTip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="bg-white rounded-xl shadow-tossHover border border-gray-100 px-3.5 py-2.5 text-[13px]">
      <div className="font-bold text-gray-800 mb-1.5">{d.label}</div>
      <div className="text-gray-600 flex items-center justify-between gap-4">
        <span>거래횟수</span>
        <span className="font-bold tnum text-gray-900">{fmtInt(d.trades)}</span>
      </div>
      <div className="text-gray-600 flex items-center justify-between gap-4">
        <span>CAGR</span>
        <span className={cn('font-bold tnum', signColor(d.cagr / 100))}>
          {d.cagr.toFixed(2)}%
        </span>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export function Variants() {
  const [symbol, setSymbol] = useState('QQQ');
  const [sortKey, setSortKey] = useState<SortKey>('cagr');

  const a = useTickerAnalysis(symbol);

  // ── Sorted strategy rows ─────────────────────────────────────────────────
  const sortedRows = useMemo(() => {
    const copy = [...a.rows];
    copy.sort((x, y) => {
      const mx = x.result.metrics;
      const my = y.result.metrics;
      switch (sortKey) {
        case 'cagr':        return my.cagr - mx.cagr;
        case 'volatility':  return mx.volatility - my.volatility;
        case 'mdd':         return my.mdd - mx.mdd;          // less-negative = better = higher rank
        case 'sharpe':      return my.sharpe - mx.sharpe;
        case 'calmar':      return my.calmar - mx.calmar;
        case 'ulcerIndex':  return mx.ulcerIndex - my.ulcerIndex;
        case 'trades':      return mx.trades - my.trades;
        default:            return 0;
      }
    });
    return copy;
  }, [a.rows, sortKey]);

  // ── Threshold-band rows for scatter ─────────────────────────────────────
  const scatterData = useMemo<ScatterPoint[]>(
    () =>
      a.rows
        .filter((r) => r.def.params.kind === 'threshold')
        .map((r) => ({
          trades: r.result.metrics.trades,
          cagr: r.result.metrics.cagr * 100,
          label: r.def.short,
        })),
    [a.rows],
  );

  // ── Caption derived from live data ───────────────────────────────────────
  const scatterCaption = useMemo(() => {
    if (scatterData.length < 2) return '';
    const tradeNums = scatterData.map((d) => d.trades);
    const minT = Math.min(...tradeNums);
    const maxT = Math.max(...tradeNums);
    const cagrNums = scatterData.map((d) => d.cagr);
    const cagrRange = (Math.max(...cagrNums) - Math.min(...cagrNums)).toFixed(1);
    return `밴드를 5%로 좁히면 거래횟수가 ${fmtInt(minT)}~${fmtInt(maxT)}회로 크게 늘어나지만, CAGR 차이는 ${cagrRange}%p 수준에 불과합니다.`;
  }, [scatterData]);

  // ── Scatter Y-axis domain ────────────────────────────────────────────────
  const scatterDomain = useMemo((): [number, number] => {
    if (!scatterData.length) return [0, 20];
    const vals = scatterData.map((d) => d.cagr);
    return [Math.floor(Math.min(...vals) - 1.5), Math.ceil(Math.max(...vals) + 1.5)];
  }, [scatterData]);

  // ── Equity overlay series ─────────────────────────────────────────────────
  const overlaySeries = useMemo(() => {
    const fromRows = a.rows
      .filter((r) => OVERLAY_IDS.includes(r.def.id))
      .sort((x, y) => OVERLAY_IDS.indexOf(x.def.id) - OVERLAY_IDS.indexOf(y.def.id))
      .map((r) => ({ key: r.def.id, result: r.result }));
    return [...fromRows, { key: 'bh', result: a.buyHoldTR }];
  }, [a.rows, a.buyHoldTR]);

  const overlayLabels = useMemo(() => {
    const out: Record<string, string> = { bh: '매수후보유(TR)' };
    for (const row of a.rows) {
      if (OVERLAY_IDS.includes(row.def.id)) {
        out[row.def.id] = row.def.short;
      }
    }
    return out;
  }, [a.rows]);

  return (
    <section id="variants" className="space-y-6">
      <SectionHeader
        eyebrow="STEP 2"
        title="허용오차·지지선·정기… 변형 전략 비교"
        desc="같은 50:50 원칙 아래 밴드 크기·허용오차·추세필터·정기 방식을 바꿨을 때 수익·위험·거래비용이 어떻게 달라지는지 전 전략을 한 화면에서 비교합니다."
      />

      {/* ── 1. Ticker picker ───────────────────────────────────────────── */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-2.5 flex-wrap gap-1">
          <div className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">종목 선택</div>
          <div className="text-[12px] text-gray-400 tnum">분석 기간 {fmtDate(a.start)} ~ {fmtDate(a.end)} · 전체 가용기간</div>
        </div>
        <TickerPicker value={symbol} onChange={setSymbol} />
      </Card>

      {/* ── 2. Strategy comparison table ──────────────────────────────── */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
          <div>
            <span className="font-bold text-gray-900 text-[16px]">전략 비교</span>
            <span className="ml-2 text-[12px] text-gray-400">{a.rows.length}개 전략</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[12px] font-medium text-gray-500 whitespace-nowrap">정렬</span>
            <Select<SortKey>
              value={sortKey}
              onChange={(v) => setSortKey(v)}
              options={SORT_OPTIONS}
            />
          </div>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full text-[13px] border-collapse min-w-[800px]">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2.5 pr-3 font-semibold text-gray-500 whitespace-nowrap w-[200px]">
                  전략
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  CAGR
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  변동성
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  MDD
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  샤프
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  칼마
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  얼서
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  거래수
                </th>
                <th className="text-right py-2.5 px-2 font-semibold text-gray-500 whitespace-nowrap">
                  회전율
                </th>
                <th className="text-right py-2.5 font-semibold text-gray-500 whitespace-nowrap">
                  초과CAGR
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => {
                const m = row.result.metrics;
                const isBase = row.def.id === BASE_STRATEGY_ID;
                const tone = GROUP_TONE[row.def.group] ?? 'gray';
                return (
                  <tr
                    key={row.def.id}
                    className={cn(
                      'border-b border-gray-50 hover:bg-gray-50/60 transition-colors duration-100',
                      isBase && 'bg-[#E8F3FF]',
                    )}
                  >
                    {/* Strategy name + group chip */}
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-gray-800 whitespace-nowrap">
                          {row.def.short}
                        </span>
                        <Chip tone={tone}>{row.def.group}</Chip>
                        {isBase && <Chip tone="blue">기본</Chip>}
                      </div>
                    </td>

                    {/* Metrics */}
                    <td
                      className={cn(
                        'text-right py-2.5 px-2 tnum font-semibold',
                        signColor(m.cagr),
                      )}
                    >
                      {fmtPct(m.cagr)}
                    </td>
                    <td className="text-right py-2.5 px-2 tnum text-gray-700">
                      {fmtPct(m.volatility)}
                    </td>
                    <td className="text-right py-2.5 px-2 tnum text-gray-700">
                      {fmtPct(m.mdd)}
                    </td>
                    <td className="text-right py-2.5 px-2 tnum text-gray-700">
                      {fmtNum(m.sharpe)}
                    </td>
                    <td className="text-right py-2.5 px-2 tnum text-gray-700">
                      {fmtNum(m.calmar)}
                    </td>
                    <td className="text-right py-2.5 px-2 tnum text-gray-700">
                      {fmtNum(m.ulcerIndex)}
                    </td>
                    <td className="text-right py-2.5 px-2 tnum text-gray-700">
                      {fmtInt(m.trades)}
                    </td>
                    <td className="text-right py-2.5 px-2 tnum text-gray-700">
                      {fmtMultiple(m.totalTurnover)}
                    </td>

                    {/* Excess CAGR vs buy-hold */}
                    <td className="text-right py-2.5">
                      <DeltaBadge
                        value={row.vsBuyHold.excessCagr}
                        format={(v) => fmtPct(v)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── 3. Scatter: band size vs trades / CAGR ────────────────────── */}
      <Card className="p-5">
        <div className="font-bold text-gray-900 text-[16px] mb-1">
          밴드 크기 → 거래횟수 vs CAGR
        </div>
        <p className="text-[13px] text-gray-500 mb-5 leading-relaxed">{scatterCaption}</p>
        <ResponsiveContainer width="100%" height={280}>
          <ScatterChart margin={{ top: 10, right: 28, bottom: 24, left: 4 }}>
            <CartesianGrid stroke="#F2F4F6" />
            <XAxis
              dataKey="trades"
              type="number"
              name="거래횟수"
              tick={{ fill: '#8B95A1', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              label={{
                value: '거래횟수 (회)',
                position: 'insideBottom',
                offset: -12,
                fontSize: 11,
                fill: '#8B95A1',
              }}
            />
            <YAxis
              dataKey="cagr"
              type="number"
              name="CAGR"
              width={52}
              tick={{ fill: '#8B95A1', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${v.toFixed(1)}%`}
              domain={scatterDomain}
              label={{
                value: 'CAGR',
                angle: -90,
                position: 'insideLeft',
                offset: 10,
                fontSize: 11,
                fill: '#8B95A1',
              }}
            />
            <ZAxis range={[90, 90]} />
            <Tooltip content={<ScatterTip />} />
            <Scatter
              data={scatterData}
              fill={SERIES_COLORS[0]}
              fillOpacity={0.82}
              isAnimationActive={false}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </Card>

      {/* ── 4. Equity overlay ─────────────────────────────────────────── */}
      <Card className="p-5">
        <div className="font-bold text-gray-900 text-[16px] mb-4">
          자산곡선 오버레이 — 주요 변형 전략
        </div>
        <EquityChart
          series={overlaySeries}
          labels={overlayLabels}
          height={340}
        />
      </Card>

      {/* ── 5. Finding callout ────────────────────────────────────────── */}
      <Card style={{ backgroundColor: '#F9FAFB' }} className="p-5">
        <div className="font-bold text-gray-900 text-[15px] mb-3">Part 2 핵심 인사이트</div>
        <ul className="space-y-3 text-[14px] text-gray-700 leading-relaxed">
          <li className="flex gap-3">
            <span className="font-bold text-toss-blue text-[13px] shrink-0 mt-0.5 w-5">01</span>
            <span>
              <b className="text-gray-900">밴드 크기(가격밴드 스윕):</b>{' '}
              밴드를 좁힐수록 거래횟수와 비용이 크게 늘어나지만, CAGR과 MDD의 차이는 미미합니다.
              비용 효율을 고려하면 넓은 밴드가 유리합니다.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-toss-blue text-[13px] shrink-0 mt-0.5 w-5">02</span>
            <span>
              <b className="text-gray-900">허용오차(비중밴드):</b>{' '}
              주식비중이 목표에서 일정 %p 이상 벗어날 때만 리밸런싱해 거래횟수를 크게
              줄이면서도, 수익·위험 지표는 가격밴드 기본 전략과 유사한 수준을 유지합니다.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-toss-blue text-[13px] shrink-0 mt-0.5 w-5">03</span>
            <span>
              <b className="text-gray-900">추세필터(SMA200 방어형):</b>{' '}
              가격이 200일 이동평균을 하회할 때 주식비중을 낮춰 MDD와 얼서지수를 추가로
              줄이는 경향이 있습니다. 다만 상승 재진입 지연으로 CAGR이 소폭 낮아질 수 있습니다.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-toss-blue text-[13px] shrink-0 mt-0.5 w-5">04</span>
            <span>
              <b className="text-gray-900">정기 리밸런싱(월간·분기):</b>{' '}
              거래 타이밍이 시장가격 변동과 무관해 구현이 단순하고 예측 가능하지만,
              가격 이탈 시점에 즉각 대응하지 못해 샤프지수가 낮은 경향이 있습니다.
            </span>
          </li>
        </ul>
      </Card>
    </section>
  );
}
