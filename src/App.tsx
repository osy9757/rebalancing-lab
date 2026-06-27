import { useEffect, useState } from 'react';
import { Hero } from './components/sections/Hero';
import { Overview } from './components/sections/Overview';
import { Variants } from './components/sections/Variants';
import { MetricsDash } from './components/sections/MetricsDash';
import { Lab } from './components/sections/Lab';
import { Report } from './components/sections/Report';
import { MANIFEST } from './data/prices';
import { cn } from './components/ui';

const NAV = [
  { id: 'overview', label: 'STEP 1 · 기본' },
  { id: 'variants', label: 'STEP 2 · 변형' },
  { id: 'metrics', label: 'STEP 3 · 지표' },
  { id: 'lab', label: 'TEST LAB' },
  { id: 'report', label: '투자 리포트' },
];

function TopNav() {
  const [active, setActive] = useState('overview');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    NAV.forEach((n) => {
      const el = document.getElementById(n.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <header
      className={cn(
        'sticky top-0 z-30 transition-all duration-200',
        scrolled ? 'bg-white/85 backdrop-blur-md border-b border-gray-100' : 'bg-transparent',
      )}
    >
      <div className="max-w-page mx-auto px-5 sm:px-6 h-14 flex items-center justify-between gap-3">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-2 font-bold text-gray-900">
          <span className="w-6 h-6 rounded-lg bg-toss-blue flex items-center justify-center text-white text-[13px]">5</span>
          <span className="text-[15px] tracking-tight">50:50 Lab</span>
        </button>
        <nav className="flex items-center gap-0.5 overflow-x-auto">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors',
                active === n.id ? 'text-toss-blue bg-toss-blueLight' : 'text-gray-500 hover:text-gray-800',
              )}
            >
              {n.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-gray-100 bg-white">
      <div className="max-w-page mx-auto px-5 sm:px-6 py-10 text-[13px] text-gray-500 leading-relaxed space-y-4">
        <div className="font-bold text-gray-700 text-[14px]">방법론 & 정확도 노트</div>
        <ul className="space-y-1.5 list-disc pl-5">
          <li>데이터: Yahoo Finance 일봉. 매매가는 <b>분할조정 종가(close)</b>를 사용해 액면분할로 인한 가짜 가격점프를 제거했습니다.</li>
          <li>배당: ex-dividend일에 <b>보유주수 × 주당배당</b>을 현금 계좌로 입금(기본). adjClose(배당 재투자)는 50:50 현금/주식 로직과 모순되므로 매매에 쓰지 않고, ‘매수후보유(총수익)’ 벤치마크 계산에만 사용했습니다.</li>
          <li>회계: 매 거래일 <code className="text-gray-600">total = 주식 + 현금</code> 항등식을 유지하며 거래는 명목금액 × 비용(bps)만큼만 자산을 감소시킵니다. 레버리지·공매도 없음(주식·현금 ≥ 0).</li>
          <li>리밸런싱은 종가 기준 하루 1회. CAGR은 실제 경과 연수(365.25), 변동성·샤프는 252거래일 연율화.</li>
          <li>엔진·지표는 손계산 시나리오와 실데이터 불변식으로 단위테스트했습니다(전 항목 통과).</li>
          <li className="text-toss-red/80">본 페이지는 교육·연구용 백테스트입니다. 과거 성과는 미래를 보장하지 않으며 투자 권유가 아닙니다.</li>
        </ul>
        <div className="pt-2 text-gray-400">
          데이터 기준일 {MANIFEST.generatedAt} · 검증 종목 {MANIFEST.tickers.length}개 · Yahoo Finance
        </div>
      </div>
    </footer>
  );
}

function Divider() {
  return <div className="my-14 sm:my-20 h-px bg-gray-100" />;
}

export default function App() {
  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="max-w-page mx-auto px-5 sm:px-6">
        <Hero />
        <Divider />
        <Overview />
        <Divider />
        <Variants />
        <Divider />
        <MetricsDash />
        <Divider />
        <Lab />
        <Divider />
        <Report />
      </main>
      <Footer />
    </div>
  );
}
