/** 토스 스타일 숫자 포매팅 유틸 */

export function fmtPct(x: number, dp = 1, sign = false): string {
  if (!Number.isFinite(x)) return '–';
  const v = x * 100;
  const s = v.toFixed(dp);
  return (sign && v > 0 ? '+' : '') + s + '%';
}

export function fmtNum(x: number, dp = 2): string {
  if (!Number.isFinite(x)) return '–';
  return x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

export function fmtMoney(x: number, dp = 0): string {
  if (!Number.isFinite(x)) return '–';
  return '$' + x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

export function fmtMoneyShort(x: number): string {
  if (!Number.isFinite(x)) return '–';
  const abs = Math.abs(x);
  if (abs >= 1e9) return '$' + (x / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return '$' + (x / 1e6).toFixed(2) + 'M';
  if (abs >= 1e3) return '$' + (x / 1e3).toFixed(1) + 'K';
  return '$' + x.toFixed(0);
}

export function fmtMultiple(x: number, dp = 2): string {
  if (!Number.isFinite(x)) return '–';
  return x.toFixed(dp) + '×';
}

export function fmtInt(x: number): string {
  if (!Number.isFinite(x)) return '–';
  return Math.round(x).toLocaleString('en-US');
}

/** YYYY-MM-DD → YYYY.MM.DD */
export function fmtDate(d: string): string {
  return d ? d.replace(/-/g, '.') : '';
}

/** 값의 부호에 따른 색상 클래스 (토스: 상승 빨강/하락 파랑 — 한국 관습) */
export function signColor(x: number, scheme: 'krStock' | 'goodBad' = 'goodBad'): string {
  if (Math.abs(x) < 1e-12) return 'text-gray-500';
  if (scheme === 'krStock') return x > 0 ? 'text-toss-red' : 'text-toss-blue';
  return x > 0 ? 'text-toss-green' : 'text-toss-red';
}
