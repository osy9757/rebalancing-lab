import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import type { BacktestResult } from '../lib/types';
import { fmtPct, fmtMoney, fmtDate } from '../lib/format';

export const SERIES_COLORS = ['#3182F6', '#8B95A1', '#00C896', '#F04452', '#9B59F6', '#FF9F2E'];

/** 인덱스 균등 다운샘플 (마지막 점 항상 포함) */
function sampleIdx(n: number, target: number): number[] {
  if (n <= target) return Array.from({ length: n }, (_, i) => i);
  const out: number[] = [];
  const step = (n - 1) / (target - 1);
  for (let i = 0; i < target; i++) out.push(Math.round(i * step));
  out[out.length - 1] = n - 1;
  return out;
}

interface NamedResult {
  key: string;
  result: BacktestResult;
}

/** 여러 결과를 동일 날짜축으로 병합 (자산곡선) */
export function mergeEquity(series: NamedResult[], target = 800) {
  if (!series.length) return [];
  const base = series[0].result;
  const idx = sampleIdx(base.dates.length, target);
  return idx.map((i) => {
    const row: Record<string, number | string> = { date: base.dates[i] };
    for (const s of series) row[s.key] = s.result.value[i] ?? NaN;
    return row;
  });
}

function TossTooltip({
  active,
  payload,
  label,
  valueFmt,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
  valueFmt: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl shadow-tossHover border border-gray-100 px-3.5 py-2.5">
      <div className="text-[11px] text-gray-400 font-medium mb-1.5">{fmtDate(String(label))}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-[13px]">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-gray-600">{p.name}</span>
          <span className="ml-auto font-bold text-gray-900 tnum">{valueFmt(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

const axisProps = {
  tick: { fill: '#8B95A1', fontSize: 11 },
  axisLine: false,
  tickLine: false,
} as const;

function yearTick(d: string) {
  return d?.slice(0, 4) ?? '';
}

// ── 자산곡선 ────────────────────────────────────────────────────────────
export function EquityChart({
  series,
  labels,
  height = 320,
  log = false,
}: {
  series: NamedResult[];
  labels: Record<string, string>;
  height?: number;
  log?: boolean;
}) {
  const data = mergeEquity(series);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="#F2F4F6" vertical={false} />
        <XAxis dataKey="date" {...axisProps} tickFormatter={yearTick} minTickGap={48} />
        <YAxis
          {...axisProps}
          width={52}
          scale={log ? 'log' : 'auto'}
          domain={log ? ['auto', 'auto'] : [0, 'auto']}
          tickFormatter={(v) => fmtMoney(Number(v), 0)}
        />
        <Tooltip content={<TossTooltip valueFmt={(v) => fmtMoney(v)} />} />
        {series.map((s, i) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={labels[s.key] ?? s.key}
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeWidth={i === 0 ? 2.4 : 1.8}
            strokeDasharray={i === 0 ? undefined : '5 4'}
            dot={false}
            isAnimationActive={false}
          />
        ))}
        {series.length > 1 && (
          <Legend
            iconType="plainline"
            wrapperStyle={{ fontSize: 12, color: '#4E5968', paddingTop: 8 }}
          />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── 낙폭 차트 ───────────────────────────────────────────────────────────
export function DrawdownChart({
  result,
  height = 200,
  color = '#F04452',
}: {
  result: BacktestResult;
  height?: number;
  color?: string;
}) {
  const idx = sampleIdx(result.dates.length, 800);
  const data = idx.map((i) => ({ date: result.dates[i], dd: (result.drawdown[i] ?? 0) * 100 }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <defs>
          <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.05} />
            <stop offset="100%" stopColor={color} stopOpacity={0.28} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#F2F4F6" vertical={false} />
        <XAxis dataKey="date" {...axisProps} tickFormatter={yearTick} minTickGap={48} />
        <YAxis {...axisProps} width={44} tickFormatter={(v) => `${Number(v).toFixed(0)}%`} />
        <Tooltip content={<TossTooltip valueFmt={(v) => `${v.toFixed(1)}%`} />} />
        <ReferenceLine y={0} stroke="#D1D6DB" />
        <Area
          type="monotone"
          dataKey="dd"
          name="낙폭"
          stroke={color}
          strokeWidth={1.5}
          fill="url(#ddGrad)"
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── 주식 비중 차트 ──────────────────────────────────────────────────────
export function WeightChart({ result, height = 180 }: { result: BacktestResult; height?: number }) {
  const idx = sampleIdx(result.dates.length, 800);
  const data = idx.map((i) => ({ date: result.dates[i], w: (result.weight[i] ?? 0) * 100 }));
  const target = result.config.targetWeight * 100;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <defs>
          <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3182F6" stopOpacity={0.22} />
            <stop offset="100%" stopColor="#3182F6" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#F2F4F6" vertical={false} />
        <XAxis dataKey="date" {...axisProps} tickFormatter={yearTick} minTickGap={48} />
        <YAxis {...axisProps} width={44} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
        <Tooltip content={<TossTooltip valueFmt={(v) => `${v.toFixed(1)}%`} />} />
        <ReferenceLine y={target} stroke="#F04452" strokeDasharray="4 4" />
        <Area
          type="stepAfter"
          dataKey="w"
          name="주식비중"
          stroke="#3182F6"
          strokeWidth={1.5}
          fill="url(#wGrad)"
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── 막대 비교 (지표) ────────────────────────────────────────────────────
export function MiniBars({
  items,
  height = 8,
  max,
}: {
  items: { label: string; value: number; color?: string }[];
  height?: number;
  max?: number;
}) {
  const hi = max ?? Math.max(...items.map((i) => Math.abs(i.value)), 1e-9);
  return (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2">
          <span className="text-[12px] text-gray-500 w-28 shrink-0 truncate">{it.label}</span>
          <div className="flex-1 bg-gray-100 rounded-full overflow-hidden" style={{ height }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${(Math.abs(it.value) / hi) * 100}%`,
                background: it.color ?? '#3182F6',
              }}
            />
          </div>
          <span className="text-[12px] font-bold text-gray-700 tnum w-14 text-right">
            {fmtPct(it.value)}
          </span>
        </div>
      ))}
    </div>
  );
}
