import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { CANVAS_SIZE, MIN_STROKE_LENGTH, resample, strokeLength, type Point, type Stroke } from '@/utils/handwriting';
import { cn } from '@/utils/cn';
import { strokePath } from './StrokeOrder';

/** Số điểm giữ lại cho mỗi nét trước khi chấm và gửi lên server. */
const KEPT_POINTS = 32;
const HALF = CANVAS_SIZE / 2;

interface WritingCanvasProps {
  strokes: Stroke[];
  onStroke: (stroke: Stroke) => void;
  disabled?: boolean;
  /** Vị trí (từ 0) các nét tô đỏ vì không khớp chữ mẫu */
  wrong?: number[];
  /** Lớp vẽ dưới nét người học: gợi ý, chữ mẫu mờ */
  underlay?: ReactNode;
  /** Lớp vẽ trên nét người học: nét cần nhắc */
  overlay?: ReactNode;
}

/**
 * Ô vẽ vuông có đường kẻ chia bốn (BR-198). Vẽ bằng ngón tay, bút hoặc chuột; khi vẽ trang không
 * cuộn (touch-none). Cú chạm quá ngắn không được tính là nét (BR-199).
 */
export function WritingCanvas({ strokes, onStroke, disabled, wrong = [], underlay, overlay }: WritingCanvasProps) {
  const pointerId = useRef<number | null>(null);
  const points = useRef<Stroke>([]);
  const [drawing, setDrawing] = useState<Stroke>([]);

  const toPoint = (event: PointerEvent<SVGSVGElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = CANVAS_SIZE / (box.width || CANVAS_SIZE);
    return [(event.clientX - box.left) * scale, (event.clientY - box.top) * scale];
  };

  const start = (event: PointerEvent<SVGSVGElement>) => {
    // Chỉ nhận một ngón tại một thời điểm; chuột phải không vẽ.
    if (disabled || pointerId.current !== null || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointerId.current = event.pointerId;
    points.current = [toPoint(event)];
    setDrawing(points.current);
  };

  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerId !== pointerId.current) return;
    points.current = [...points.current, toPoint(event)];
    setDrawing(points.current);
  };

  const end = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerId !== pointerId.current) return;
    pointerId.current = null;
    const stroke = points.current;
    points.current = [];
    setDrawing([]);
    if (strokeLength(stroke) < MIN_STROKE_LENGTH) return;
    onStroke(
      resample(stroke, KEPT_POINTS).map(([x, y]): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]),
    );
  };

  return (
    <svg
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      role="img"
      aria-label={`Ô viết chữ, đã viết ${strokes.length} nét`}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      className={cn(
        'aspect-square w-full touch-none select-none border border-rule-strong bg-surface text-ink',
        !disabled && 'cursor-crosshair',
      )}
    >
      <path
        d={`M${HALF} 0V${CANVAS_SIZE}M0 ${HALF}H${CANVAS_SIZE}`}
        className="stroke-rule"
        strokeWidth={0.6}
        strokeDasharray="3 3"
      />
      {underlay}
      <g fill="none" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
        {strokes.map((stroke, i) => (
          <path key={i} d={strokePath(stroke)} className={wrong.includes(i) ? 'stroke-son' : 'stroke-ink'} />
        ))}
        {drawing.length > 0 && <path d={strokePath(drawing)} className="stroke-ink" />}
      </g>
      {overlay}
    </svg>
  );
}
