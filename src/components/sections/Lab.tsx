import { useMemo, useState } from 'react';
import { getSeries, tickerMeta } from '../../data/prices';
import { runStrategy, runBuyHoldTotalReturn } from '../../lib/analysis';
import { strategyLabel } from '../../lib/backtest';
import type { BacktestResult, StrategyParams } from '../../lib/types';
import { fmtPct, fmtMoney, fmtInt, fmtMultiple, fmtDate, signColor } from '../../lib/format';
import {
  Card,
  SectionHeader,
  Segmented,
  Slider,
  Toggle,
  Button,
  DeltaBadge,
  cn,
} from '../ui';
import { TickerPicker, MetricGrid } from '../shared';
import { EquityChart, DrawdownChart, WeightChart, SERIES_COLORS } from '../charts';

type Kind = 'threshold' | 'weightBand' | 'trendFiltered' | 'periodic' | 'cppi';
type Preset = 'all' | '2017' | '10y' | '5y' | '3y' | '1y';

function minusYears(end: string, y: number): string {
  const d = new Date(end + 'T00:00:00Z');
  d.setUTCFullYear(d.getUTCFullYear() - y);
  return d.toISOString().slice(0, 10);
}
const maxDate = (a: string, b: string) => (a > b ? a : b);

interface Saved {
  label: string;
  params: StrategyParams;
}

export function Lab() {
  const [symbol, setSymbol] = useState('QQQ');
  const meta = tickerMeta(symbol);

  // 기간
  const [preset, setPreset] = useState<Preset>('all');
  const [customStart, setCustomStart] = useState('');
  const end = meta.end;
  const start = useMemo(() => {
    switch (preset) {
      case 'all':
        return meta.start;
      case '2017':
        return maxDate('2017-01-01', meta.start);
      case '10y':
        return maxDate(minusYears(end, 10), meta.start);
      case '5y':
        return maxDate(minusYears(end, 5), meta.start);
      case '3y':
        return maxDate(minusYears(end, 3), meta.start);
      case '1y':
        return maxDate(minusYears(end, 1), meta.start);
    }
  }, [preset, meta.start, end]);
  const effStart = customStart && customStart >= meta.start ? customStart : start;

  // 전략/파라미터
  const [kind, setKind] = useState<Kind>('threshold');
  const [band, setBand] = useState(0.1);
  const [tolerance, setTolerance] = useState(0.05);
  const [rebalanceTo, setRebalanceTo] = useState<'target' | 'edge'>('target');
  const [smaWindow, setSmaWindow] = useState('200');
  const [trendMode, setTrendMode] = useState<'defensive' | 'aggressive'>('defensive');
  const [period, setPeriod] = useState<'monthly' | 'quarterly' | 'yearly'>('quarterly');
  const [cppiM, setCppiM] = useState(3);
  const [floorPct, setFloorPct] = useState(0.5);

  // 포트폴리오 설정
  const [targetWeight, setTargetWeight] = useState(0.5);
  const [costBps, setCostBps] = useState(5);
  const [cashYield, setCashYield] = useState(0);
  const [reinvestDividends, setReinvest] = useState(true);
  const [initialCash] = useState(10000);

  // 오버레이
  const [showBuyHold, setShowBuyHold] = useState(true);
  const [showStatic, setShowStatic] = useState(true);
  const [saved, setSaved] = useState<Saved[]>([]);

  const params: StrategyParams = useMemo(() => {
    switch (kind) {
      case 'threshold':
        return { kind: 'threshold', band };
      case 'weightBand':
        return { kind: 'weightBand', tolerance, rebalanceTo };
      case 'trendFiltered':
        return { kind: 'trendFiltered', band, smaWindow: Number(smaWindow), mode: trendMode };
      case 'periodic':
        return { kind: 'periodic', period };
      case 'cppi':
        return { kind: 'cppi', multiplier: cppiM, floorPct, band };
    }
  }, [kind, band, tolerance, rebalanceTo, smaWindow, trendMode, period, cppiM, floorPct]);

  const cfg = { initialCash, targetWeight, costBps, cashAnnualYield: cashYield, reinvestDividends };
  const cfgKey = JSON.stringify(cfg);
  const opts = { start: effStart, end, config: cfg };

  // 실행 (메모)
  const result = useMemo(
    () => runStrategy(getSeries(symbol), params, opts),
    [symbol, JSON.stringify(params), effStart, end, cfgKey],
  );
  const buyHold = useMemo(
    () => runBuyHoldTotalReturn(getSeries(symbol), opts),
    [symbol, effStart, end, cfgKey],
  );
  const staticRes = useMemo(
    () => runStrategy(getSeries(symbol), { kind: 'static' }, opts),
    [symbol, effStart, end, cfgKey],
  );
  const savedResults = useMemo(
    () => saved.map((s) => runStrategy(getSeries(symbol), s.params, opts)),
    [symbol, JSON.stringify(saved), effStart, end, cfgKey],
  );

  // 차트 시리즈 구성
  const series: { key: string; result: BacktestResult }[] = [{ key: 'main', result }];
  const labels: Record<string, string> = { main: strategyLabel(params) };
  if (showBuyHold) {
    series.push({ key: 'bh', result: buyHold });
    labels.bh = '매수후보유(총수익)';
  }
  if (showStatic) {
    series.push({ key: 'static', result: staticRes });
    labels.static = '50:50 고정';
  }
  saved.forEach((s, i) => {
    series.push({ key: `s${i}`, result: savedResults[i]! });
    labels[`s${i}`] = s.label;
  });

  const m = result.metrics;
  const bh = buyHold.metrics;
  const excessCagr = m.cagr - bh.cagr;
  const volRed = bh.volatility > 0 ? 1 - m.volatility / bh.volatility : 0;
  const mddRed = bh.mdd < 0 ? 1 - Math.abs(m.mdd) / Math.abs(bh.mdd) : 0;

  const presets: { value: Preset; label: string }[] = [
    { value: 'all', label: '전체' },
    { value: '2017', label: '2017~' },
    { value: '10y', label: '10년' },
    { value: '5y', label: '5년' },
    { value: '3y', label: '3년' },
    { value: '1y', label: '1년' },
  ];

  const addCompare = () => {
    if (saved.length >= 4) return;
    setSaved((prev) => [...prev, { label: strategyLabel(params), params }]);
  };

  const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div>
      <div className="text-[13px] font-semibold text-gray-700 mb-2">{label}</div>
      {children}
    </div>
  );

  return (
    <section id="lab" className="scroll-mt-24">
      <SectionHeader
        eyebrow="TEST LAB"
        title="직접 조건을 바꿔 실험하기"
        desc="종목·기간·밴드·허용오차·거래비용·현금수익까지 바꾸면 즉시 다시 계산됩니다. 여러 전략을 겹쳐 비교해 보세요."
      />

      <div className="grid lg:grid-cols-12 gap-5">
        {/* ── 컨트롤 패널 ── */}
        <div className="lg:col-span-4">
          <Card className="p-5 lg:sticky lg:top-20 space-y-5">
            <Field label="종목">
              <TickerPicker value={symbol} onChange={(s) => { setSymbol(s); setCustomStart(''); }} />
            </Field>

            <Field label="기간">
              <div className="flex flex-wrap gap-1.5 mb-2">
                {presets.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => { setPreset(p.value); setCustomStart(''); }}
                    className={cn(
                      'px-2.5 py-1.5 rounded-lg text-[12px] font-bold transition-colors',
                      !customStart && preset === p.value
                        ? 'bg-toss-blue text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[12px] text-gray-500">
                <input
                  type="date"
                  value={effStart}
                  min={meta.start}
                  max={end}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="flex-1 h-9 px-2 rounded-lg bg-gray-100 text-gray-700 font-semibold outline-none tnum"
                />
                <span>~</span>
                <span className="tnum font-semibold text-gray-600">{fmtDate(end)}</span>
              </div>
            </Field>

            <div className="h-px bg-gray-100" />

            <Field label="전략">
              <Segmented<Kind>
                size="sm"
                value={kind}
                onChange={setKind}
                className="flex-wrap"
                options={[
                  { value: 'threshold', label: '가격밴드' },
                  { value: 'weightBand', label: '허용오차' },
                  { value: 'trendFiltered', label: '지지선' },
                  { value: 'periodic', label: '정기' },
                  { value: 'cppi', label: 'CPPI' },
                ]}
              />
            </Field>

            {/* 전략별 파라미터 */}
            {(kind === 'threshold' || kind === 'trendFiltered' || kind === 'cppi') && (
              <Slider
                label={kind === 'cppi' ? '리밸런싱 밴드' : '가격 밴드'}
                value={band}
                min={0.02}
                max={0.3}
                step={0.005}
                onChange={setBand}
                format={(v) => `±${(v * 100).toFixed(1)}`}
                suffix="%"
              />
            )}
            {kind === 'cppi' && (
              <>
                <Slider
                  label="승수 (multiplier)"
                  value={cppiM}
                  min={1}
                  max={6}
                  step={0.5}
                  onChange={setCppiM}
                  format={(v) => `${v}`}
                  suffix="×"
                />
                <Slider
                  label="바닥 (floor, 초기자본 대비)"
                  value={floorPct}
                  min={0}
                  max={0.9}
                  step={0.05}
                  onChange={setFloorPct}
                  format={(v) => `${(v * 100).toFixed(0)}`}
                  suffix="%"
                />
                <p className="text-[11px] text-gray-400 leading-relaxed">
                  CPPI는 자산이 바닥에 접근하면 주식을 줄여(디리스킹) 지속 하락을 방어합니다 — 50:50 리밸런싱의 정반대(볼록). 목표비중·허용오차는 무시됩니다.
                </p>
              </>
            )}
            {kind === 'weightBand' && (
              <>
                <Slider
                  label="허용오차(비중)"
                  value={tolerance}
                  min={0.01}
                  max={0.2}
                  step={0.005}
                  onChange={setTolerance}
                  format={(v) => `±${(v * 100).toFixed(1)}`}
                  suffix="%p"
                />
                <Field label="복귀 방식">
                  <Segmented<'target' | 'edge'>
                    size="sm"
                    value={rebalanceTo}
                    onChange={setRebalanceTo}
                    options={[
                      { value: 'target', label: '목표(50%)로' },
                      { value: 'edge', label: '경계까지만' },
                    ]}
                  />
                </Field>
              </>
            )}
            {kind === 'trendFiltered' && (
              <>
                <Field label="지지선 (이동평균)">
                  <Segmented<string>
                    size="sm"
                    value={smaWindow}
                    onChange={setSmaWindow}
                    options={[
                      { value: '50', label: 'SMA50' },
                      { value: '100', label: 'SMA100' },
                      { value: '200', label: 'SMA200' },
                    ]}
                  />
                </Field>
                <Field label="이탈 시 행동">
                  <Segmented<'defensive' | 'aggressive'>
                    size="sm"
                    value={trendMode}
                    onChange={setTrendMode}
                    options={[
                      { value: 'defensive', label: '매수 보류(방어)' },
                      { value: 'aggressive', label: '추가 매수(공격)' },
                    ]}
                  />
                </Field>
              </>
            )}
            {kind === 'periodic' && (
              <Field label="리밸런싱 주기">
                <Segmented<'monthly' | 'quarterly' | 'yearly'>
                  size="sm"
                  value={period}
                  onChange={setPeriod}
                  options={[
                    { value: 'monthly', label: '월간' },
                    { value: 'quarterly', label: '분기' },
                    { value: 'yearly', label: '연간' },
                  ]}
                />
              </Field>
            )}

            <div className="h-px bg-gray-100" />

            <Slider
              label="목표 주식비중"
              value={targetWeight}
              min={0.1}
              max={0.9}
              step={0.05}
              onChange={setTargetWeight}
              format={(v) => `${(v * 100).toFixed(0)}`}
              suffix="%"
            />
            <Slider
              label="거래비용"
              value={costBps}
              min={0}
              max={50}
              step={1}
              onChange={setCostBps}
              format={(v) => `${v}`}
              suffix="bps"
            />
            <Slider
              label="현금 연수익률"
              value={cashYield}
              min={0}
              max={0.06}
              step={0.0025}
              onChange={setCashYield}
              format={(v) => `${(v * 100).toFixed(2)}`}
              suffix="%"
            />
            <div className="flex items-center justify-between">
              <Toggle checked={reinvestDividends} onChange={setReinvest} label="배당 현금입금" />
            </div>

            <div className="h-px bg-gray-100" />
            <Field label="비교 오버레이">
              <div className="space-y-2.5">
                <Toggle checked={showBuyHold} onChange={setShowBuyHold} label="매수후보유(총수익)" />
                <Toggle checked={showStatic} onChange={setShowStatic} label="50:50 고정" />
                <Button variant="secondary" size="sm" onClick={addCompare} disabled={saved.length >= 4} className="w-full mt-1">
                  + 현재 전략을 비교에 고정 ({saved.length}/4)
                </Button>
              </div>
            </Field>
          </Card>
        </div>

        {/* ── 결과 ── */}
        <div className="lg:col-span-8 space-y-5">
          {/* Hero stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <HeroStat label="최종 자산" value={fmtMoney(m.finalValue)} sub={`${fmtPct(m.totalReturn, 0)} 누적`} />
            <HeroStat label="CAGR" value={fmtPct(m.cagr)} valueClass={signColor(m.cagr)} delta={<DeltaBadge value={excessCagr} format={(v) => fmtPct(v)} />} deltaLabel="vs 보유" />
            <HeroStat label="MDD" value={fmtPct(m.mdd)} valueClass="text-toss-red" delta={<ReductionTag value={mddRed} />} deltaLabel={mddRed >= 0 ? '낙폭감소' : '낙폭증가'} />
            <HeroStat label="샤프 / 변동성" value={`${m.sharpe.toFixed(2)}`} sub={<>변동성 {fmtPct(m.volatility, 0)} · <span className={volRed >= 0 ? 'text-toss-green' : 'text-toss-red'}>{fmtPct(Math.abs(volRed), 0)}{volRed >= 0 ? '↓' : '↑'}</span></>} />
          </div>

          {/* Equity */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <div className="font-bold text-gray-900">자산곡선 · $10,000 시작</div>
              <div className="text-[12px] text-gray-400 tnum">{fmtDate(effStart)} ~ {fmtDate(end)}</div>
            </div>
            <EquityChart series={series} labels={labels} height={340} />
            {saved.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {saved.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => setSaved((prev) => prev.filter((_, j) => j !== i))}
                    className="toss-chip bg-gray-100 text-gray-600 hover:bg-toss-redLight hover:text-toss-red transition-colors"
                  >
                    <span className="w-2 h-2 rounded-full mr-1.5" style={{ background: SERIES_COLORS[(3 + i) % SERIES_COLORS.length] }} />
                    {s.label} ✕
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* DD + Weight */}
          <div className="grid md:grid-cols-2 gap-5">
            <Card className="p-5">
              <div className="font-bold text-gray-900 mb-1">낙폭(Drawdown)</div>
              <div className="text-[12px] text-gray-400 mb-2 tnum">MDD {fmtPct(m.mdd)} · 최장회복 {fmtInt(m.maxDrawdownDays)}일</div>
              <DrawdownChart result={result} height={180} />
            </Card>
            <Card className="p-5">
              <div className="font-bold text-gray-900 mb-1">주식 비중</div>
              <div className="text-[12px] text-gray-400 mb-2 tnum">평균 {fmtPct(m.avgWeight)} · 거래 {fmtInt(m.trades)}회 · 회전율 {fmtMultiple(m.totalTurnover)}</div>
              <WeightChart result={result} height={180} />
            </Card>
          </div>

          {/* Metrics */}
          <Card className="p-5">
            <div className="font-bold text-gray-900 mb-3">전체 지표</div>
            <MetricGrid
              m={m}
              cols={4}
              keys={[
                'cagr', 'volatility', 'mdd', 'sharpe',
                'sortino', 'calmar', 'ulcerIndex', 'martinRatio',
                'maxDrawdownDays', 'avgWeight', 'trades', 'totalCost',
              ]}
            />
          </Card>
        </div>
      </div>
    </section>
  );
}

/** 부호 인지 감소율 태그: 양수=감소(좋음, 녹색↓), 음수=증가(나쁨, 적색↑) */
function ReductionTag({ value }: { value: number }) {
  const good = value >= 0;
  return (
    <span className={cn('text-[12px] font-bold tnum', good ? 'text-toss-green' : 'text-toss-red')}>
      {fmtPct(Math.abs(value), 0)} {good ? '↓' : '↑'}
    </span>
  );
}

function HeroStat({
  label,
  value,
  sub,
  valueClass,
  delta,
  deltaLabel,
}: {
  label: string;
  value: string;
  sub?: React.ReactNode;
  valueClass?: string;
  delta?: React.ReactNode;
  deltaLabel?: string;
}) {
  return (
    <Card className="p-4">
      <div className="text-[12px] text-gray-500 font-medium mb-1">{label}</div>
      <div className={cn('text-[22px] font-bold tracking-tight tnum', valueClass ?? 'text-gray-900')}>{value}</div>
      {delta ? (
        <div className="mt-1.5 flex items-center gap-1.5">
          {delta}
          {deltaLabel && <span className="text-[11px] text-gray-400">{deltaLabel}</span>}
        </div>
      ) : (
        sub && <div className="text-[12px] text-gray-400 mt-0.5 tnum">{sub}</div>
      )}
    </Card>
  );
}
