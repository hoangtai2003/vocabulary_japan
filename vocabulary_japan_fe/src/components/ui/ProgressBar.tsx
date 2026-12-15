import { cn } from '@/utils/cn';

export interface ProgressBarProps {
  value: number;
  max: number;
  /** Nhãn cho trình đọc màn hình, ví dụ "Tiến độ hôm nay". */
  label: string;
  /** Text đọc thay giá trị số, ví dụ "3 trên 10 từ". */
  valueText?: string;
  className?: string;
}

/** Quá số ô này thì chuyển sang thanh mảnh, vì ô sẽ quá nhỏ trên điện thoại. */
const MAX_CELLS = 30;
/** Số ô tối đa trên một hàng ở điện thoại (dưới md). */
const CELLS_PER_ROW_MOBILE = 10;

/**
 * Tiến độ dạng hàng ô genkō: mỗi ô là một đơn vị (một từ), ô đã xong được tô son.
 * Khi max > 30 thì dùng thanh mảnh 4px, không bo tròn.
 */
export function ProgressBar({ value, max, label, valueText, className }: ProgressBarProps) {
  const safeMax = Math.max(0, max);
  const clamped = Math.min(Math.max(0, value), safeMax);
  const aria = {
    role: 'progressbar' as const,
    'aria-label': label,
    'aria-valuemin': 0,
    'aria-valuemax': safeMax,
    'aria-valuenow': clamped,
    'aria-valuetext': valueText ?? `${clamped} trên ${safeMax}`,
  };

  if (safeMax > MAX_CELLS || safeMax === 0) {
    const percent = safeMax === 0 ? 0 : (clamped / safeMax) * 100;
    return (
      <div {...aria} className={cn('h-1 w-full bg-rule', className)}>
        <div
          className="h-full bg-son transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    );
  }

  // Trên điện thoại, quá 10 ô thì xuống dòng thành hàng 10 ô, để ô không teo nhỏ (20 ô ở 360px
  // chỉ còn ~12px). Từ md trở lên vẫn là một hàng.
  const wraps = safeMax > CELLS_PER_ROW_MOBILE;

  return (
    <div {...aria} className={cn('flex w-full gap-1', wraps && 'flex-wrap md:flex-nowrap', className)}>
      {Array.from({ length: safeMax }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          // Viền rule-strong: ô trống là đồ họa mang thông tin nên cần tương phản ≥ 3:1 (WCAG 1.4.11).
          className={cn(
            'relative aspect-square min-w-0 max-w-8 border border-rule-strong bg-surface md:max-w-12',
            wraps ? 'basis-[calc((100%-2.25rem)/10)] md:flex-1 md:basis-0' : 'flex-1',
          )}
        >
          {i < clamped && <span className="absolute inset-[3px] animate-cell-fill bg-son" />}
        </span>
      ))}
    </div>
  );
}
