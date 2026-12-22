/**
 * Đọc file SVG của KanjiVG thành các nét (dãy điểm trong khung 109 × 109). Chỉ hỗ trợ các lệnh
 * đường mà KanjiVG dùng: M, L, C, S (cả dạng tương đối).
 */
import { resample, type Point, type Stroke } from '../domain/handwriting.ts';

/** Số điểm lưu cho mỗi nét: đủ mượt để vẽ lại, đủ gọn để gửi cho trình duyệt. */
const STORED_POINTS = 24;
const CURVE_STEPS = 24;

const bezier = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
};

export function parsePath(d: string): Stroke {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  const points: Stroke = [];
  let command = '';
  let i = 0;
  let current: Point = [0, 0];
  let lastControl: Point | null = null;

  const next = () => Number(tokens[i++]);
  const point = (relative: boolean): Point => {
    const x = next();
    const y = next();
    return relative ? [current[0] + x, current[1] + y] : [x, y];
  };

  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) command = tokens[i++]!;
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case 'M':
      case 'L':
        current = point(relative);
        points.push(current);
        lastControl = null;
        break;
      case 'C':
      case 'S': {
        const c1: Point =
          command.toUpperCase() === 'C'
            ? point(relative)
            : lastControl
              ? [2 * current[0] - lastControl[0], 2 * current[1] - lastControl[1]]
              : current;
        const c2 = point(relative);
        const end = point(relative);
        for (let step = 1; step <= CURVE_STEPS; step += 1) {
          const t = step / CURVE_STEPS;
          points.push([
            bezier(current[0], c1[0], c2[0], end[0], t),
            bezier(current[1], c1[1], c2[1], end[1], t),
          ]);
        }
        current = end;
        lastControl = c2;
        break;
      }
      default:
        throw new Error(`Lệnh đường SVG chưa hỗ trợ: "${command}"`);
    }
  }
  return points;
}

/** Các nét theo đúng thứ tự viết (thứ tự các thẻ <path> trong file). */
export function parseKanjiVg(svg: string): Stroke[] {
  const round = (n: number) => Math.round(n * 10) / 10;
  const strokes = [...svg.matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map((m) =>
    resample(parsePath(m[1]!), STORED_POINTS).map(([x, y]): Point => [round(x), round(y)]),
  );
  if (strokes.length === 0) throw new Error('File KanjiVG không có nét nào');
  return strokes;
}
