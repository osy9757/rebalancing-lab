import { useState, useMemo } from 'react';
import { MANIFEST, getSeries } from '../../data/prices';
import {
  runStrategy,
  runBuyHoldTotalReturn,
  compare,
  BASE_STRATEGY_ID,
} from '../../lib/analysis';
import { useTickerAnalysis } from '../../hooks/useAnalysis';
import { Card, SectionHeader, Chip, DeltaBadge, cn } from '../ui';
import { TickerPicker, MetricGrid } from '../shared';
import { EquityChart, DrawdownChart } from '../charts';
import { fmtPct, fmtNum, fmtInt, fmtDate, signColor } from '../../lib/format';

const COMMON_START = '2017-01-01';

export function Overview() {
  const [sym, setSym] = useState('SPY');

  // Block 1: compute all 9 tickers in one useMemo — hooks must not go inside loops
  const tableData = useMemo(() => {
    return MANIFEST.tickers.map((t) => {
      const series = getSeries(t.symbol);
      const stratResult = runStrategy(
        series,
        { kind: 'threshold', band: 0.1 },
        { start: COMMON_START },
      );
      const bhResult = runBuyHoldTotalReturn(series, { start: COMMON_START });
      const comp = compare(stratResult.metrics, bhResult.metrics);
      return {
        symbol: t.symbol,
        name: t.name,
        category: t.category,
        strat: stratResult.metrics,
        comp,
      };
    });
  }, []);

  // Block 2: per-ticker full-history analysis via hook
  const a = useTickerAnalysis(sym, undefined, undefined);
  const baseRow = a.rows.find((r) => r.def.id === BASE_STRATEGY_ID);
  const staticRow = a.rows.find((r) => r.def.id === 'static');

  if (!baseRow || !staticRow) return null;

  const equitySeries = [
    { key: 'strat', result: baseRow.result },
    { key: 'bh', result: a.buyHoldTR },
    { key: 'static', result: staticRow.result },
  ];
  const equityLabels: Record<string, string> = {
    strat: '50:50 리밸런싱(밴드10%)',
    bh: '매수후보유(총수익)',
    static: '50:50 고정',
  };

  return (
    <section id="overview" className="space-y-10">
      <SectionHeader
        eyebrow="STEP 1"
        title="로직 그대로, 9개 종목 백테스트"
        desc="50:50 가격밴드 리밸런싱(밴드 10%)을 변형 없이 ETF 2종목·개별주 7종목에 그대로 적용했습니다. 전략이 숫자로 어떻게 작동하는지 먼저 확인합니다."
      />

      {/* ── Block 1: Cross-ticker summary table ── */}
      <div className="space-y-2">
        <p className="text-[13px] text-gray-500">
          공정 비교를 위해 공통 구간{' '}
          <span className="font-semibold text-gray-700">2017-01-01 ~ 현재</span>로 통일
        </p>
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap align-bottom"
                  >
                    종목
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-right font-semibold text-gray-600 whitespace-nowrap align-bottom"
                  >
                    CAGR
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-right font-semibold text-gray-600 whitespace-nowrap align-bottom"
                  >
                    변동성
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-right font-semibold text-gray-600 whitespace-nowrap align-bottom"
                  >
                    MDD
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-right font-semibold text-gray-600 whitespace-nowrap align-bottom"
                  >
                    샤프
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-right font-semibold text-gray-600 whitespace-nowrap align-bottom"
                  >
                    칼마
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-right font-semibold text-gray-600 whitespace-nowrap align-bottom"
                  >
                    거래수
                  </th>
                  <th
                    colSpan={3}
                    className="px-4 py-2 text-center font-semibold text-toss-blue whitespace-nowrap border-l border-gray-100"
                  >
                    매수후보유 대비
                  </th>
                </tr>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-4 py-2 text-right text-[12px] font-semibold text-gray-500 whitespace-nowrap border-l border-gray-100">
                    초과 CAGR
                  </th>
                  <th className="px-4 py-2 text-right text-[12px] font-semibold text-gray-500 whitespace-nowrap">
                    변동성↓
                  </th>
                  <th className="px-4 py-2 text-right text-[12px] font-semibold text-gray-500 whitespace-nowrap">
                    MDD↓
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableData.map((row, i) => (
                  <tr
                    key={row.symbol}
                    onClick={() => setSym(row.symbol)}
                    className={cn(
                      'border-b border-gray-50 cursor-pointer transition-colors hover:bg-blue-50/40',
                      i % 2 === 1 && 'bg-gray-50/60',
                      sym === row.symbol && 'bg-toss-blueLight',
                    )}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-gray-900 tnum">{row.symbol}</span>
                        <Chip tone={row.category === 'ETF' ? 'blue' : 'gray'}>
                          {row.category === 'ETF' ? 'ETF' : '개별주'}
                        </Chip>
                        <span className="text-gray-400 text-[12px] hidden sm:inline">
                          {row.name}
                        </span>
                      </div>
                    </td>
                    <td
                      className={cn(
                        'px-4 py-3 text-right tnum font-semibold',
                        signColor(row.strat.cagr),
                      )}
                    >
                      {fmtPct(row.strat.cagr)}
                    </td>
                    <td className="px-4 py-3 text-right tnum text-gray-700">
                      {fmtPct(row.strat.volatility)}
                    </td>
                    <td
                      className={cn(
                        'px-4 py-3 text-right tnum font-semibold',
                        signColor(row.strat.mdd),
                      )}
                    >
                      {fmtPct(row.strat.mdd)}
                    </td>
                    <td className="px-4 py-3 text-right tnum text-gray-700">
                      {fmtNum(row.strat.sharpe)}
                    </td>
                    <td className="px-4 py-3 text-right tnum text-gray-700">
                      {fmtNum(row.strat.calmar)}
                    </td>
                    <td className="px-4 py-3 text-right tnum text-gray-500">
                      {fmtInt(row.strat.trades)}
                    </td>
                    <td className="px-4 py-3 text-right border-l border-gray-100">
                      <DeltaBadge
                        value={row.comp.excessCagr}
                        format={(v) => fmtPct(v)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right tnum">
                      <span className={signColor(row.comp.volReduction)}>
                        {fmtPct(row.comp.volReduction)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tnum">
                      <span className={signColor(row.comp.mddReduction)}>
                        {fmtPct(row.comp.mddReduction)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <p className="text-[12px] text-gray-400">
          * 행 클릭 시 아래 종목별 상세 분석에 반영됩니다.
        </p>
      </div>

      {/* ── Block 2: Per-ticker detail (full history) ── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <h3 className="text-[17px] font-bold text-gray-900">종목별 상세 분석</h3>
          <span className="text-[13px] text-gray-500">전체 데이터 기간 기준</span>
        </div>

        <TickerPicker value={sym} onChange={setSym} />

        <p className="text-[13px] text-gray-500">
          분석 기간:{' '}
          <span className="font-semibold text-gray-700">{fmtDate(a.start)}</span>
          {' '}~{' '}
          <span className="font-semibold text-gray-700">{fmtDate(a.end)}</span>
        </p>

        <Card className="p-5">
          <div className="text-[13px] font-semibold text-gray-600 mb-3">
            자산 곡선 비교
          </div>
          <EquityChart series={equitySeries} labels={equityLabels} height={300} />
        </Card>

        <MetricGrid
          m={baseRow.result.metrics}
          keys={[
            'cagr',
            'volatility',
            'mdd',
            'sharpe',
            'calmar',
            'maxDrawdownDays',
            'trades',
            'finalValue',
          ]}
          cols={4}
        />

        <Card className="p-5">
          <div className="text-[13px] font-semibold text-gray-600 mb-3">
            낙폭 (드로다운)
          </div>
          <DrawdownChart result={baseRow.result} />
        </Card>
      </div>

      {/* ── Block 3: Finding callout ── */}
      <div className="rounded-tossLg border border-toss-blue/20 bg-toss-blueLight p-6">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-toss-blue flex items-center justify-center shrink-0 mt-0.5">
            <span className="text-white text-[13px] font-bold leading-none">i</span>
          </div>
          <div>
            <div className="font-bold text-gray-900 text-[15px] mb-2">
              Part 1 핵심 발견 — 위험은 줄지만 수익도 일부 줄어드는 트레이드오프
            </div>
            <p className="text-gray-700 text-[14px] leading-relaxed">
              50:50 리밸런싱(밴드 10%)은{' '}
              <strong>매수후보유 대비 변동성과 MDD를 약 절반 수준으로 억제합니다.</strong>{' '}
              하락하면 자동 매수, 상승하면 자동 매도하는 구조가 큰 변동성 스파이크를 잘라내기
              때문입니다. 그러나 강세장에서는 현금 50%를 항상 유지하는 구조 때문에 주식
              100% 보유보다 CAGR이 낮아집니다.
            </p>
            <p className="text-gray-500 text-[13px] mt-2">
              → STEP 2에서는 밴드 파라미터와 리밸런싱 방식을 바꿔가며 이 트레이드오프를
              어떻게 개선할 수 있는지 탐색합니다.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
