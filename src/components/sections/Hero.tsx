import { MANIFEST } from '../../data/prices';
import { Card, Chip } from '../ui';

function StepCard({ n, title, desc, tone }: { n: string; title: string; desc: string; tone: string }) {
  return (
    <div className="flex-1 min-w-[200px]">
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-[15px] mb-3"
        style={{ background: tone }}
      >
        {n}
      </div>
      <div className="font-bold text-gray-900 text-[16px] mb-1">{title}</div>
      <div className="text-gray-500 text-[14px] leading-relaxed">{desc}</div>
    </div>
  );
}

export function Hero() {
  const earliest = MANIFEST.tickers.reduce((a, t) => (t.start < a ? t.start : a), '9999-99-99');
  return (
    <section className="pt-10 sm:pt-16 pb-4">
      <div className="animate-fadeUp">
        <Chip tone="blue" className="mb-5">
          투자 전략 백테스트 · Toss Design
        </Chip>
        <h1 className="text-[34px] sm:text-[46px] font-bold text-gray-900 leading-[1.18] tracking-tight">
          현금 절반, 주식 절반.
          <br />
          <span className="text-toss-blue">흔들릴 때마다 다시 50:50.</span>
        </h1>
        <p className="mt-5 text-[16px] sm:text-[18px] text-gray-600 leading-relaxed max-w-[640px]">
          목표 주식비중을 50%로 정해두고, 가격이 일정 수준 움직일 때마다{' '}
          <b className="text-gray-800">하락하면 사고 상승하면 팔아</b> 비중을 50:50으로 되돌리는
          리밸런싱 전략. 실제 Yahoo Finance 일봉 종가로 엄격하게 검증했습니다.
        </p>
      </div>

      <Card className="mt-8 p-6 sm:p-8 animate-fadeUp">
        <div className="flex flex-col sm:flex-row gap-6 sm:gap-4">
          <StepCard n="1" title="기준 비중 50%" desc="시작 자본의 절반으로 주식을 사고 절반은 현금으로 둡니다." tone="#3182F6" />
          <StepCard n="2" title="하락하면 매수" desc="가격이 기준만큼 떨어지면 주식 비중이 줄어듭니다. 싼값에 더 사서 50%로." tone="#00C896" />
          <StepCard n="3" title="상승하면 매도" desc="가격이 기준만큼 오르면 비중이 늘어납니다. 비싼값에 덜어내 50%로." tone="#F04452" />
        </div>
      </Card>

      <div className="mt-5 flex flex-wrap gap-2.5 text-[13px] animate-fadeUp">
        <Chip tone="gray">검증 종목 {MANIFEST.tickers.length}개 · ETF 2 + 개별주 7</Chip>
        <Chip tone="gray">데이터 {earliest.slice(0, 4)} ~ {MANIFEST.generatedAt.slice(0, 4)}</Chip>
        <Chip tone="gray">분할조정 종가 + 배당 현금입금</Chip>
        <Chip tone="gray">거래비용·무위험수익 반영</Chip>
      </div>
    </section>
  );
}
