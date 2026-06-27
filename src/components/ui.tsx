import type { ReactNode, CSSProperties } from 'react';

export function cn(...xs: (string | false | null | undefined)[]): string {
  return xs.filter(Boolean).join(' ');
}

// ── Card ────────────────────────────────────────────────────────────────
export function Card({
  children,
  className,
  hover,
  style,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={style}
      className={cn(
        'bg-white rounded-tossLg border border-gray-100 shadow-toss',
        hover && 'transition-shadow duration-200 hover:shadow-tossHover',
        className,
      )}
    >
      {children}
    </div>
  );
}

// ── Section header ──────────────────────────────────────────────────────
export function SectionHeader({
  eyebrow,
  title,
  desc,
  id,
}: {
  eyebrow?: string;
  title: ReactNode;
  desc?: ReactNode;
  id?: string;
}) {
  return (
    <div id={id} className="mb-6 scroll-mt-24">
      {eyebrow && (
        <div className="text-toss-blue font-bold text-sm mb-2 tracking-tight">{eyebrow}</div>
      )}
      <h2 className="text-[26px] sm:text-[30px] font-bold text-gray-900 leading-tight tracking-tight">
        {title}
      </h2>
      {desc && <p className="mt-2.5 text-gray-600 text-[15px] leading-relaxed">{desc}</p>}
    </div>
  );
}

// ── Chip / Tag ──────────────────────────────────────────────────────────
type Tone = 'blue' | 'gray' | 'red' | 'green' | 'amber';
const toneMap: Record<Tone, string> = {
  blue: 'bg-toss-blueLight text-toss-blue',
  gray: 'bg-gray-100 text-gray-600',
  red: 'bg-toss-redLight text-toss-red',
  green: 'bg-[#E7F9F3] text-toss-green',
  amber: 'bg-[#FFF6E0] text-[#C99A00]',
};
export function Chip({ children, tone = 'gray', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={cn('toss-chip', toneMap[tone], className)}>{children}</span>;
}

// ── Stat (큰 숫자) ──────────────────────────────────────────────────────
export function Stat({
  label,
  value,
  sub,
  valueClass,
  tooltip,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  valueClass?: string;
  tooltip?: string;
}) {
  return (
    <div title={tooltip}>
      <div className="text-gray-500 text-[13px] font-medium mb-1">{label}</div>
      <div className={cn('text-[22px] font-bold tracking-tight tnum text-gray-900', valueClass)}>{value}</div>
      {sub != null && <div className="text-[12px] text-gray-400 mt-0.5 tnum">{sub}</div>}
    </div>
  );
}

// ── Button ──────────────────────────────────────────────────────────────
export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  className?: string;
  disabled?: boolean;
}) {
  const variants = {
    primary: 'bg-toss-blue text-white hover:bg-toss-blueHover',
    secondary: 'bg-gray-100 text-gray-800 hover:bg-gray-200',
    ghost: 'bg-transparent text-gray-600 hover:bg-gray-100',
  };
  const sizes = { sm: 'h-9 px-3.5 text-[13px]', md: 'h-11 px-5 text-[15px]' };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn('toss-btn', variants[variant], sizes[size], disabled && 'opacity-40 cursor-not-allowed', className)}
    >
      {children}
    </button>
  );
}

// ── Segmented control (탭) ──────────────────────────────────────────────
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <div className={cn('inline-flex bg-gray-100 rounded-xl p-1 gap-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-lg font-semibold transition-all duration-150',
            size === 'sm' ? 'px-3 py-1.5 text-[13px]' : 'px-4 py-2 text-[14px]',
            value === o.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── Slider ──────────────────────────────────────────────────────────────
export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  suffix,
}: {
  label?: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  suffix?: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      {label != null && (
        <div className="flex items-center justify-between mb-2">
          <span className="text-[13px] font-medium text-gray-600">{label}</span>
          <span className="text-[14px] font-bold text-toss-blue tnum">
            {format ? format(value) : value}
            {suffix}
          </span>
        </div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer outline-none
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-[18px] [&::-webkit-slider-thumb]:w-[18px]
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(0,0,0,0.25)]
          [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-toss-blue [&::-webkit-slider-thumb]:cursor-pointer"
        style={{ background: `linear-gradient(to right, #3182F6 ${pct}%, #E5E8EB ${pct}%)` }}
      />
    </div>
  );
}

// ── Select ──────────────────────────────────────────────────────────────
export function Select<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={cn(
        'h-11 px-3.5 rounded-xl bg-gray-100 text-gray-800 font-semibold text-[14px] outline-none cursor-pointer',
        'focus:ring-2 focus:ring-toss-blue/30 border border-transparent focus:border-toss-blue/40',
        className,
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {typeof o.label === 'string' ? o.label : o.value}
        </option>
      ))}
    </select>
  );
}

// ── Toggle ──────────────────────────────────────────────────────────────
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: ReactNode;
}) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none">
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={cn(
          'relative w-[44px] h-[26px] rounded-full transition-colors duration-200',
          checked ? 'bg-toss-blue' : 'bg-gray-300',
        )}
      >
        <span
          className={cn(
            'absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200',
            checked && 'translate-x-[18px]',
          )}
        />
      </button>
      {label != null && <span className="text-[14px] font-medium text-gray-700">{label}</span>}
    </label>
  );
}

// ── Delta badge (부호 값) ───────────────────────────────────────────────
export function DeltaBadge({ value, format }: { value: number; format: (v: number) => string }) {
  const pos = value > 1e-9;
  const neg = value < -1e-9;
  return (
    <span
      className={cn(
        'toss-chip tnum',
        pos && 'bg-[#E7F9F3] text-toss-green',
        neg && 'bg-toss-redLight text-toss-red',
        !pos && !neg && 'bg-gray-100 text-gray-500',
      )}
    >
      {pos ? '▲' : neg ? '▼' : ''} {format(Math.abs(value))}
    </span>
  );
}

// ── Tooltip (간단) ──────────────────────────────────────────────────────
export function InfoDot({ tip }: { tip: string }) {
  return (
    <span
      title={tip}
      className="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full bg-gray-200 text-gray-500 text-[10px] font-bold cursor-help ml-1 align-middle"
    >
      ?
    </span>
  );
}
