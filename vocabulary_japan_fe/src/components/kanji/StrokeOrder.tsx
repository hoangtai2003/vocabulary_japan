import { CANVAS_SIZE, type Stroke } from '@/utils/handwriting';

export const strokePath = (stroke: Stroke) =>
  stroke.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');

/** Thời gian vẽ một nét trong phần xem cách viết. */
const STROKE_MS = 500;

/**
 * Chữ mẫu vẽ lần lượt từng nét, ghi số ở điểm bắt đầu (FR-078). Thiết bị bật giảm chuyển động thì
 * hiện cả chữ cùng lúc (class stroke-draw trong index.css).
 */
export function StrokeOrder({ strokes, character }: { strokes: Stroke[]; character: string }) {
  return (
    <svg
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      role="img"
      aria-label={`Cách viết chữ ${character}, ${strokes.length} nét`}
      className="mx-auto aspect-square w-full max-w-72 border border-rule-strong bg-surface text-ink"
    >
      {strokes.map((stroke, i) => (
        <path
          key={i}
          d={strokePath(stroke)}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-draw"
          style={{ animationDelay: `${i * STROKE_MS}ms`, animationDuration: `${STROKE_MS}ms` }}
        />
      ))}
      {strokes.map((stroke, i) => (
        <text
          key={i}
          x={(stroke[0]?.[0] ?? 0) - 3}
          y={(stroke[0]?.[1] ?? 0) - 2}
          aria-hidden="true"
          className="fill-son-ink text-[7px] font-semibold tabular-nums"
        >
          {i + 1}
        </text>
      ))}
    </svg>
  );
}
