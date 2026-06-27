# 50:50 리밸런싱 전략 검증 Lab

> 현금 절반·주식 절반을 유지하며 가격이 일정 수준 움직일 때마다 **하락하면 매수 / 상승하면 매도**해 비중을 50:50으로 되돌리는 **변동성 하베스팅 리밸런싱** 전략을, 실제 Yahoo Finance 일봉 종가로 엄격하게 백테스트하고 **토스 디자인**으로 시각화한 인터랙티브 웹 + 멀티-LLM 투자위원회 리포트.

![hero](docs/hero.png)

`Vite · React 18 · TypeScript · Vitest(43 tests) · Tailwind(Toss tokens) · Recharts`

---

## 목차

1. [무엇을 검증하는가](#1-무엇을-검증하는가)
2. [빠른 시작](#2-빠른-시작)
3. [주요 기능](#3-주요-기능)
4. [정확도 원칙](#4-정확도-원칙-금융-백테스트의-핵심)
5. [백테스트 엔진](#5-백테스트-엔진)
6. [전략 카탈로그](#6-전략-카탈로그)
7. [성과 지표](#7-성과-지표)
8. [핵심 분석 결과](#8-핵심-분석-결과)
9. [학술 문헌](#9-학술-문헌-검증된-인용)
10. [프로젝트 구조](#10-프로젝트-구조)
11. [데이터·리포트 파이프라인](#11-데이터리포트-파이프라인-재현)
12. [테스트(TDD)](#12-테스트tdd)
13. [면책·라이선스](#13-면책--라이선스)

---

## 1. 무엇을 검증하는가

**전략:** 목표 주식비중을 50%로 정해두고, 가격이 일정 밴드(기본 ±10%)만큼 움직일 때마다 50:50으로 리밸런싱한다.
- 가격이 떨어지면 주식 비중이 줄어드니 **싼값에 더 사서** 50%로.
- 가격이 오르면 비중이 늘어나니 **비싼값에 덜어내** 50%로.

본질은 Shannon's Demon 류의 **리밸런싱 보너스(≈σ²/2) 수확**이다. 이 레포는 단순히 "이 전략 좋아?"가 아니라,

1. 로직 그대로 백테스트하고 (Part 1)
2. 허용오차·지지선·정기·CPPI 등 **변형 전략**을 같은 종목에 적용하며 (Part 2)
3. MDD·Sharpe·Calmar·Ulcer 등 **전문 지표**로 평가하고 (Part 3)
4. **어떤 종목에 적합한가**를 멀티-LLM 투자위원회로 선별하며 (투자 리포트)
5. **수학적으로 약점을 검증**하고 더 나은 방법론을 학술 문헌으로 보강한다 (METHODOLOGY)

까지 — "금융 특성에 따라 정확도를 엄격하게" 따져 완성하는 것을 목표로 한다.

## 2. 빠른 시작

```bash
npm install
npm run dev        # 개발 서버 http://localhost:5173
npm run build      # 타입체크 + 프로덕션 빌드 → dist/
npm run preview    # 빌드 결과 미리보기
npm test           # 단위/속성 테스트 (Vitest, 43개)
```

데이터·분석을 처음부터 재생성하려면 → [§11 파이프라인](#11-데이터리포트-파이프라인-재현).

## 3. 주요 기능

웹페이지는 5개 섹션으로 구성된다 (토스 디자인: Pretendard 폰트, Toss Blue `#3182F6`, 둥근 카드, 큰 볼드 숫자).

| 섹션 | 내용 |
|---|---|
| **STEP 1 · 기본** | 로직 그대로(밴드 10%) 9개 종목 교차 백테스트 + 종목별 상세 자산곡선·낙폭 |
| **STEP 2 · 변형** | 16개 전략 비교 테이블·정렬, "밴드↔거래횟수" 산점도, 자산곡선 오버레이 |
| **STEP 3 · 지표** | 전체 지표 대시보드 + 낙폭/비중 차트 + 벤치마크 평가 + 지표 해설 |
| **TEST LAB** | **종목·기간·밴드·허용오차·SMA·거래비용·현금수익·배당**을 실시간 조절 → 즉시 재계산, 멀티전략 오버레이 비교. CPPI·추세필터 포함 |
| **투자 리포트** | 36개 후보의 적합성 순위 + 멀티-LLM 투자위원회 판정(CORE/SATELLITE/TACTICAL/NEUTRAL/AVOID) + reasoning trail |

![lab](docs/lab.png)

엔진은 데이터를 번들해 **브라우저에서 라이브 실행**하므로, Lab에서 무엇을 바꾸든 즉시 반영된다(별도 서버 불필요, 정적 배포 가능).

## 4. 정확도 원칙 (금융 백테스트의 핵심)

이 프로젝트가 가장 공들인 부분. 흔한 백테스트 오류를 의도적으로 차단했다.

- **매매가 = 분할조정 종가(`close`)** — Yahoo `close`는 액면분할에 조정되어 있어(검증 완료) 4:1 분할 같은 가짜 −75% 점프가 없다. "종가" 명세에 부합.
- **배당 = ex-dividend일에 현금 입금** (보유주수 × 주당배당). `adjClose`(배당 재투자)는 50:50 현금/주식 로직과 모순되므로 매매에 쓰지 않고, '매수후보유(총수익)' 벤치마크 계산에만 사용.
- **회계 항등식**: 매 거래일 `total = 주식 + 현금`을 유지하며, 거래는 명목금액 × 비용(bps)만큼만 자산을 감소시킨다. **레버리지·공매도 없음**(주식·현금 ≥ 0). 매수는 현금 한도로 캡해 `target=1`에서도 현금이 음수가 되지 않는다.
- **연율화 규약**: CAGR은 실제 경과 연수(365.25), 변동성·Sharpe는 252거래일 기준.
- **거래비용·현금 무위험수익**을 파라미터로 반영(기본 5bps / 0%).
- 모든 회계·지표는 **손계산 시나리오 + 실데이터 불변식 + 속성테스트**로 검증한다([§12](#12-테스트tdd)).

## 5. 백테스트 엔진

`src/lib/backtest/engine.ts` — O(n) 시뮬레이션. 매 거래일:

```
1) 현금 무위험수익 누적   2) 배당 현금입금   3) 현재 비중 계산
4) 전략에 목표비중 질의   5) 리밸런싱(비용 차감, 매수 현금캡)
```

전략은 "목표 주식비중을 반환하거나(리밸런싱) null(보유)"하는 순수 함수(`StepFn`)로 모델링되어, 새 전략 추가가 한 곳(`makeStrategy`)에 격리된다. 엔진·전략·지표·분석 레이어는 모두 순수 TypeScript라 **테스트·precompute·브라우저에서 동일 코드**가 돈다.

## 6. 전략 카탈로그

| 전략 | 키 | 로직 |
|---|---|---|
| 가격밴드 (기본) | `threshold` | 가격이 기준가 대비 ±band% 움직이면 50:50 복원 |
| 허용오차 (no-trade band) | `weightBand` | 주식비중이 ±tolerance%p 벗어나면 목표/경계로 복원 |
| 지지선 타이밍 (추세필터) | `trendFiltered` | 매수신호 시 가격이 SMA 아래(지지선 이탈)면 매수 보류(방어) 또는 추가매수(공격) |
| 정기 | `periodic` | 월간/분기/연간 첫 거래일에 50:50 |
| **CPPI** | `cppi` | 위험노출 = 승수 × (자산 − 바닥). 하락 시 디리스킹(볼록 페이오프) — Black-Jones(1987) |
| 매수후보유 | `buyHold` | 100% 주식, 가격수익/총수익 벤치마크 |
| 50:50 고정 | `static` | 0일차 50:50 후 무리밸런싱 (하베스팅 효과 분리용 벤치마크) |

## 7. 성과 지표

`src/lib/backtest/metrics.ts` — 전부 단위테스트됨.

- **수익**: 총수익률, CAGR, 최종자산
- **위험**: 연율 변동성, **MDD**(최대낙폭)+전고점/저점일, 최장 수중기간, Ulcer Index
- **위험조정**: Sharpe, Sortino, **Calmar**(CAGR/|MDD|), Martin
- **거래**: 거래횟수, 누적 회전율, 총 거래비용, 평균 주식비중
- **벤치마크 대비**: 초과 CAGR, 변동성 감소율, MDD 감소율

## 8. 핵심 분석 결과

### 8.1 50:50의 본질 — 위험은 절반, 수익은 양보

50:50 리밸런싱은 매수후보유 대비 **변동성과 MDD를 약 절반으로** 줄인다(현금 50% 효과). 그러나 강세장에서는 현금 비중 탓에 수익(CAGR)이 낮아진다 — 명백한 위험/수익 트레이드오프.

### 8.2 어떤 종목에 적합한가 (투자 리포트)

`vibe-investing` 방법론(멀티-LLM 투자위원회 + 스트레스테스트)으로 36개 후보를 분류. **핵심 측정치는 리밸런싱 프리미엄**(threshold − static 50:50 CAGR) — 평균 주식노출이 같은 두 전략의 차이라 *순수 하베스팅 효과*만 분리한다.

- **양(+)의 프리미엄은 15/36 종목뿐.** `corr(프리미엄, 변동성) = −0.38` — **고변동성이 곧 적합이 아니다.** 적합성을 가르는 건 *추세 없이 되돌아오는 평균회귀*다.
- **에너지가 본진**(+1.9%p), 반도체·빅테크 secular 추세주가 최악(NVDA **−24.6%p**, AMD −17.7%p) — "시클리컬 = 평균회귀"는 함정(2015~ 반도체는 추세였다).
- 위원회 최종: **🟢 CORE** KWEB·XLE(분산 ETF) · **🔵 SATELLITE** OXY·FCX·F·C·CVX·XOM(고프리미엄이나 생존편향) · **🟡 TACTICAL** 8종 · **⚪ NEUTRAL** 7종 · **🔴 AVOID** 13종(세속 추세주).
- 위원회가 인용한 모든 수치가 실데이터와 정확히 일치(환각 없음). → 전체: [`REPORT.md`](REPORT.md)

![report](docs/report.png)

### 8.3 계단식 하락의 수학 (METHODOLOGY)

"계단식으로 우하향하면 현금이 0이 되고 이상해지지 않나?"라는 직관을 정밀 검증:

- **현금은 0이 되지 않는다.** 엄격한 50:50에서 현금은 항상 줄어든 총자산의 50%. 총자산은 스텝당 정확히 **(1 − d/2)배**로 감소(폐형식 = 엔진 일치).
- **그러나 직관의 본질은 옳다.** 가격이 1%까지 단조 하락 시: 리밸런싱 **$1,078** ≪ 50:50 정적 **$5,050**(현금을 안 건드린 쪽이 5배 낫다). 떨어지는 칼날 매수에 누적 $9,461을 쏟아부은 결과.
- **동전의 양면**: 가격이 제자리로 *왕복*하면 리밸런싱만 **+15.8%**(Shannon's Demon 펌프). 이 전략은 **평균회귀에 베팅**한다 — Perold-Sharpe의 오목·역추세 손익.

→ 전체 도출: [`METHODOLOGY.md`](METHODOLOGY.md)

### 8.4 CPPI·추세필터를 우량주에 (2000~, 닷컴·GFC·2020·2022 포함)

| 전략 (우량주 10종 평균) | 연평균(CAGR) | MDD | 샤프 | 칼마 | 평균 주식 |
|---|--:|--:|--:|--:|--:|
| 매수후보유 | 10.3% | −58.5% | 0.51 | 0.18 | 100% |
| **CPPI(m2, 바닥75%)** | **6.9%** | −34.6% | 0.50 | **0.20** | 61% |
| 50:50 리밸런싱 | 5.9% | −34.3% | 0.50 | 0.18 | 50% |
| CPPI(m2, 바닥50%) | 5.7% | −48.9% | 0.38 | 0.13 | 72% |
| 추세필터(SMA200 방어) | 5.5% | −32.9% | 0.49 | 0.17 | 49% |

- **추세필터는 우량주에선 거의 차이 없음**(50:50과 사실상 동일).
- **CPPI는 파라미터가 전부**: 100%에서 출발(바닥50%)하면 깊은 폭락에서 **현금에 갇혀(cash-lock)** AAPL이 **−2.7%**(애플 대상승 통째로 놓침). 50%에서 출발(바닥75%)하면 **50:50을 이긴다**(6.9% vs 5.9%), 추세주에서 특히(AAPL 15.1% vs 13.8%, 낙폭도 더 적음). CPPI는 볼록(추세추종)이라 50:50이 포기한 추세 수익을 회수한다.

분석 스크립트: `scripts/blueChipCompare.ts`, `scripts/staircaseAnalysis.ts`.

## 9. 학술 문헌 (검증된 인용)

더 나은 방법론을 5개 클러스터로 조사하고 인용을 적대적으로 검증(10/10 실재 확인). 핵심:

- **페이오프 기하학** — Perold & Sharpe (1988) *Dynamic Strategies for Asset Allocation*, FAJ. 50:50(constant-mix)은 오목·역추세, CPPI는 볼록·추세추종. 어떤 전략도 모든 환경을 지배하지 못함.
- **CPPI / TIPP** — Black & Jones (1987); Estep & Kritzman (1988).
- **변동성 수확** — Booth & Fama (1992); Willenbrock (2011); Hallerbach (2014, 리밸런싱 수익 = 변동성+분산+**드리프트(−)** 분해); Chambers & Zdanowicz (2014).
- **거래비용·no-trade 밴드** — Constantinides (1986); Davis & Norman (1990); Kritzman-Myrgren-Page (2009); Vanguard (2010).
- **추세 오버레이** — Faber (2007); Moskowitz-Ooi-Pedersen (2012); Hurst-Ooi-Pedersen (2017).
- **대안** — Moreira-Muir (2017); Harvey et al. (2018); Asness et al. (2012); Leung & Li (2015, OU 최적밴드).

→ 전체 정리·관련성·트레이드오프: [`METHODOLOGY.md`](METHODOLOGY.md)

## 10. 프로젝트 구조

```
src/
  lib/
    types.ts                 # 데이터·전략·결과 타입
    format.ts                # 토스 스타일 숫자 포매팅
    analysis.ts              # 전략 세트 + 벤치마크 비교
    backtest/
      engine.ts              # O(n) 시뮬레이션 (핵심)
      strategies.ts          # threshold/weightBand/trendFiltered/periodic/cppi/...
      metrics.ts             # CAGR·MDD·Sharpe·Sortino·Calmar·Ulcer·...
      *.test.ts              # 43개 단위/속성 테스트
  data/
    series/*.json            # 번들 가격 시계열(9종, 앱 구동용)
    report-data.json         # 36종 적합성 분석 결과
    committee.json           # 멀티-LLM 투자위원회 판정
    report.ts, prices.ts     # 로더
  components/
    ui.tsx, charts.tsx, shared.tsx   # 토스 디자인 시스템 + Recharts
    sections/                # Hero·Overview·Variants·MetricsDash·Lab·Report
  hooks/useAnalysis.ts
scripts/
  fetchData.mjs / fetchUniverse.mjs  # Yahoo 데이터 수집
  universeAnalysis.ts                # 적합성 분석 → report-data.json
  buildReport.mjs                    # REPORT.md 생성
  staircaseAnalysis.ts / blueChipCompare.ts  # 수학·CPPI 분석
data/universe/*.json         # 36종 원천 데이터(스크립트용)
REPORT.md  METHODOLOGY.md  SPEC.md  # 산출 문서
```

## 11. 데이터·리포트 파이프라인 (재현)

```bash
# 1) 앱 구동용 9종 데이터
npm run fetch-data

# 2) 적합성 분석용 36종 유니버스
npm run fetch-universe
npx vite-node scripts/universeAnalysis.ts   # → src/data/report-data.json

# 3) (투자위원회 판정 committee.json 은 멀티-LLM 워크플로우 산출물)

# 4) REPORT.md 생성
npm run build-report

# 5) 수학·CPPI 분석 재현
npx vite-node scripts/staircaseAnalysis.ts
npx vite-node scripts/blueChipCompare.ts
```

> Yahoo Finance는 데이터센터 IP에 429를 잘 던지므로 `yahoo-finance2`(쿠키+crumb 자동 처리)를 사용하며, 스크립트는 재시도·레이트리밋 회피를 내장한다.

## 12. 테스트(TDD)

```bash
npm test          # 43개 (engine 19 · metrics 14 · strategies 3 · analysis 7)
```

- **손계산 검증**: 예) 밴드 10%, `[100,100,110]` → `value=[10000,10000,10500]`, `shares=47.7273`, 거래 2회.
- **실데이터 불변식**: value 유한·양수, weight∈[0,1], drawdown≤0, 현금·주식 ≥ 0.
- **속성테스트**: 거래비용↑→최종자산↓, 50:50은 매수후보유보다 변동성↓, CPPI는 하락 시 디리스킹.
- 멀티-에이전트 정확도 감사로 6건 결함을 잡아 수정(부호 인지 배지·무레버리지 불변식·낙폭 기간 계산 등).

## 13. 면책 · 라이선스

**면책:** 본 프로젝트는 교육·연구용 백테스트입니다. 과거 성과는 미래를 보장하지 않으며 **투자 권유가 아닙니다.** 모든 프리미엄은 단일레짐·생존자 표본에서 계산됐으며 한계를 `REPORT.md` §7, `METHODOLOGY.md`에 명시했습니다.

**데이터:** Yahoo Finance (개인 연구용). **License:** MIT.
