'use client';

import { useT } from '@/lib/app-data';
import { Check, Home, type LucideIcon, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { APP_NAME } from '@/lib/config';

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={`${APP_NAME} home`}>
      <span className="flex items-center justify-center rounded-[10px] bg-teal text-white" style={{ width: size, height: size }}>
        <Home size={size * 0.58} strokeWidth={2} aria-hidden />
      </span>
      <span className="font-display text-[19px] font-bold">{APP_NAME}</span>
    </Link>
  );
}

type PillTone = 'grey' | 'teal' | 'saffron' | 'saffronTint' | 'green' | 'dark' | 'white' | 'danger';
const PILL: Record<PillTone, string> = {
  grey: 'bg-fill text-ink-2',
  teal: 'bg-teal-tint text-teal-dark',
  saffron: 'bg-saffron text-midnight',
  saffronTint: 'bg-saffron-tint text-saffron-text',
  green: 'bg-ok-tint text-ok-text',
  dark: 'bg-midnight text-white',
  white: 'bg-white text-teal-dark',
  danger: 'bg-danger-tint text-danger',
};

export function Pill({ children, tone = 'grey', icon: Icon, className }: { children: React.ReactNode; tone?: PillTone; icon?: LucideIcon; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', PILL[tone], className)}>
      {Icon && <Icon size={14} strokeWidth={2.2} aria-hidden />}
      {children}
    </span>
  );
}

/** Icon in a tinted circle with a soft ring (dialogs, empty states). */
export function IconBadge({ icon: Icon, tone = 'teal', size = 72 }: { icon: LucideIcon; tone?: 'teal' | 'saffron' | 'danger' | 'grey'; size?: number }) {
  const t = {
    teal: ['bg-teal-tint', 'bg-teal text-white', '#f4faf8'],
    saffron: ['bg-saffron-tint', 'bg-saffron text-midnight', '#fffbeb'],
    danger: ['bg-danger-tint', 'bg-danger text-white', '#fef2f2'],
    grey: ['bg-ground', 'bg-fill text-muted', '#ffffff'],
  }[tone];
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-full', t[0])} style={{ width: size, height: size, boxShadow: `0 0 0 8px ${t[2]}` }}>
      <span className={cx('flex items-center justify-center rounded-full', t[1])} style={{ width: size * 0.66, height: size * 0.66 }}>
        <Icon size={size * 0.32} strokeWidth={2} aria-hidden />
      </span>
    </span>
  );
}

export function Segmented<T extends string | null>({ options, value, onChange, label }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-xl bg-fill p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, l]) => (
        <button
          key={String(v)}
          type="button"
          role="radio"
          aria-checked={v === value}
          onClick={() => onChange(v)}
          className={cx('min-h-10 rounded-[9px] text-sm font-semibold transition', v === value ? 'bg-white text-midnight shadow-[0_1px_3px_rgba(17,24,39,0.12)]' : 'text-muted hover:text-midnight')}
        >
          {t(l)}
        </button>
      ))}
    </div>
  );
}

export function Chip({ children, selected, onClick, dark }: { children: React.ReactNode; selected: boolean; onClick: () => void; dark?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'min-h-10 rounded-full border px-4 text-sm font-semibold transition',
        selected ? (dark ? 'border-midnight bg-midnight text-white' : 'border-teal bg-teal text-white') : 'border-line-2 bg-white text-midnight hover:border-faint',
      )}
    >
      {children}
    </button>
  );
}

export function Radio({ on }: { on: boolean }) {
  return <span aria-hidden className={cx('size-5 shrink-0 rounded-full transition-all', on ? 'border-[6px] border-teal' : 'border-2 border-faint')} />;
}

/** Big selectable card with a radio dot. */
export function OptionTile({ title, subtitle, selected, onClick, leading, action }: { title: React.ReactNode; subtitle?: React.ReactNode; selected: boolean; onClick: () => void; leading?: React.ReactNode; action?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={action ? undefined : selected}
      onClick={onClick}
      className={cx(
        'flex min-h-16 w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition',
        selected ? 'border-2 border-teal bg-teal-tint' : 'border border-line-2 bg-white hover:border-faint',
      )}
    >
      {leading}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold text-midnight">{title}</span>
        {subtitle && <span className="text-[13px] text-muted">{subtitle}</span>}
      </span>
      {action ? <span aria-hidden className="text-faint">›</span> : <Radio on={selected} />}
    </button>
  );
}

export function CheckTile({ label, sub, selected, onClick }: { label: string; sub?: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx('flex min-h-12 items-center gap-2 rounded-[14px] px-3 text-left transition', selected ? 'border-2 border-teal bg-teal-tint' : 'border border-line-2 bg-white hover:border-faint')}
    >
      <span aria-hidden className={cx('flex size-[18px] shrink-0 items-center justify-center rounded-md', selected ? 'bg-teal' : 'border-[1.5px] border-faint bg-white')}>
        {selected && <Check size={12} strokeWidth={3.5} className="text-white" />}
      </span>
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{label}</span>
        {sub && <span className={cx('text-[11px]', selected ? 'text-teal-dark' : 'text-muted')}>{sub}</span>}
      </span>
    </button>
  );
}

export function Switch({ label, hint, checked, onChange, last }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cx('flex min-h-[60px] w-full items-center justify-between gap-4 text-left', !last && 'border-b border-hair')}
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </span>
      <span aria-hidden className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-teal' : 'bg-line-2')}>
        <span className={cx('absolute top-[3px] size-[22px] rounded-full bg-white shadow transition-all', checked ? 'left-[23px]' : 'left-[3px]')} />
      </span>
    </button>
  );
}

export function StepBar({ step, total = 4 }: { step: number; total?: number }) {
  return (
    <div aria-hidden className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx('h-1 rounded-full transition-colors', i < step ? 'bg-teal' : 'bg-line')} />
      ))}
    </div>
  );
}

export function InfoBox({ children, icon: Icon, warning }: { children: React.ReactNode; icon: LucideIcon; warning?: boolean }) {
  return (
    <div className={cx('flex items-start gap-3 rounded-[14px] p-3.5 text-[13px] leading-relaxed', warning ? 'bg-saffron-tint text-saffron-deep' : 'bg-teal-tint text-teal-deep')}>
      <Icon size={19} className={cx('mt-px shrink-0', warning ? 'text-saffron-text' : 'text-teal')} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ icon, message, action }: { icon: LucideIcon; message: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-5 px-6 py-14 text-center">
      <IconBadge icon={icon} tone="grey" size={76} />
      <p className="max-w-sm text-[15px] leading-relaxed text-muted">{message}</p>
      {action}
    </div>
  );
}

export function Spinner() {
  const t = useT();
  return (
    <div className="flex justify-center py-12" role="status" aria-label={t('Loading')}>
      <span className="size-7 animate-spin rounded-full border-[3px] border-teal-tint border-t-teal" />
    </div>
  );
}

/** Photo placeholder until real photos exist. */
export function PhotoPlaceholder({ seed = 0, className }: { seed?: number; className?: string }) {
  const tones = [
    ['bg-teal-tint', 'text-teal-line'],
    ['bg-saffron-tint', 'text-saffron-line'],
    ['bg-hair', 'text-[#c4cad3]'],
  ][Math.abs(seed) % 3];
  return (
    <div className={cx('flex items-center justify-center', tones[0], className)}>
      <svg width="40%" viewBox="0 0 120 80" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={tones[1]} aria-hidden>
        <path d="M10 74h100M22 74V34l26-18 26 18v40M74 74V44h26v30M38 74V54h20v20M34 40h8M54 40h8M82 54h10M82 64h10" />
      </svg>
    </div>
  );
}

/**
 * Dialog over a dark, blurred page. On phones it is a sheet from the bottom; on wider screens a centred card.
 * `variant="center"` keeps it centred everywhere (success, log out).
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  children,
  variant = 'sheet',
  wide,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
  variant?: 'sheet' | 'center';
  wide?: boolean;
}) {
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={cx('fixed inset-0 z-50 flex animate-fade-in justify-center', variant === 'sheet' ? 'items-end sm:items-center' : 'items-center px-5')}>
      <button aria-label={t('Close')} tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-midnight/55 backdrop-blur-[6px]" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cx(
          'relative max-h-[92vh] w-full overflow-y-auto rounded-[28px] bg-white shadow-[0_24px_60px_rgba(17,24,39,0.35)] outline-none',
          wide ? 'sm:max-w-lg' : 'sm:max-w-md',
          variant === 'sheet' ? 'm-2 animate-sheet-up sm:m-0 sm:animate-pop-in' : 'animate-pop-in',
        )}
      >
        {variant === 'sheet' && <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line-2 sm:hidden" />}
        <button onClick={onClose} aria-label={t('Close')} className="absolute top-3 right-3 hidden size-11 items-center justify-center rounded-full bg-fill text-midnight hover:bg-line sm:flex">
          <X size={20} />
        </button>
        {children}
      </div>
    </div>
  );
}
