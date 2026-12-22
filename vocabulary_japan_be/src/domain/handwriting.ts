/**
 * Chấm chữ Hán viết tay theo từng nét (đặc tả Luyện viết chữ Hán, mục 3.3). Hàm thuần, chép đôi:
 * backend src/domain/handwriting.ts ↔ frontend src/utils/handwriting.ts.
 *
 * Trình duyệt chấm để hiện kết quả ngay; server chấm lại bằng nét mẫu đã lưu trước khi ghi lịch ôn.
 * Không chấm độ đẹp hay độ dài nét (BR-201).
 */

export type Point = [number, number];
/** Một nét: dãy điểm theo thứ tự vẽ. */
export type Stroke = Point[];

export type WritingResult = 'correct' | 'noted' | 'wrong';

export interface WritingGrade {
  /** correct: đúng; noted: đúng hình nhưng sai thứ tự hoặc chiều; wrong: thiếu, thừa nét */
  result: WritingResult;
  /** Số thứ tự (từ 1, theo chữ mẫu) của các nét chưa viết hoặc viết không khớp */
  missing: number[];
  /** Vị trí (từ 0, theo nét người học viết) của các nét không khớp nét mẫu nào */
  extra: number[];
  /** Số thứ tự theo chữ mẫu của các nét viết ngược chiều */
  reversed: number[];
  /** Số thứ tự theo chữ mẫu của nét đầu tiên bị lệch thứ tự */
  misordered: number | null;
}

/** Cạnh khung toạ độ của KanjiVG; nét người học viết cũng quy về khung này. */
export const CANVAS_SIZE = 109;
/** Nét ngắn hơn mức này (như một cú chạm) không được tính (BR-199). */
export const MIN_STROKE_LENGTH = 3;
/** Số điểm cách đều lấy lại trên mỗi nét để so sánh. */
export const SAMPLE_POINTS = 17;
/** Độ lệch trung bình tối đa (đơn vị khung 109) để hai nét được coi là khớp. */
export const MATCH_THRESHOLD = 14;
/** Chiều đảo phải khớp hơn chiều xuôi ít nhất chừng này mới coi là viết ngược. */
const REVERSE_MARGIN = 1;

/** Đầu nét nhô qua nét khác từ mức này trở lên là "nhô rõ" (力), dưới mức kia là "không cắt" (刀). */
const CLEAR_OVERHANG = 15;
const NO_OVERHANG = 3;
/** Nét bị cắt phải còn dài ít nhất chừng này ở mỗi bên, để chỗ chạm ở góc không bị tính là cắt. */
const CROSSED_MARGIN = 10;

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function strokeLength(stroke: Stroke): number {
  let total = 0;
  for (let i = 1; i < stroke.length; i += 1) total += distance(stroke[i - 1]!, stroke[i]!);
  return total;
}

/** Lấy lại `count` điểm cách đều theo độ dài đường. */
export function resample(stroke: Stroke, count: number): Stroke {
  const first = stroke[0];
  if (!first) return [];
  const total = strokeLength(stroke);
  const result: Stroke = [];
  let segment = 1;
  let walked = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (total * i) / (count - 1);
    while (segment < stroke.length - 1 && walked + distance(stroke[segment - 1]!, stroke[segment]!) < target) {
      walked += distance(stroke[segment - 1]!, stroke[segment]!);
      segment += 1;
    }
    const from = stroke[segment - 1] ?? first;
    const to = stroke[segment] ?? from;
    const length = distance(from, to);
    const t = length === 0 ? 0 : Math.min(1, Math.max(0, (target - walked) / length));
    result.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
  }
  return result;
}

interface Box {
  cx: number;
  cy: number;
  size: number;
}

/** Khung bao của một nhóm nét: tâm và cạnh dài nhất. */
function boundingBox(strokes: Stroke[]): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const stroke of strokes) {
    for (const [x, y] of stroke) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, size: Math.max(maxX - minX, maxY - minY) };
}

/** Co giãn đều (cùng tỉ lệ hai chiều) và dời để khung `from` trùng khung `to`. */
function align(strokes: Stroke[], from: Box, to: Box): Stroke[] {
  const scale = from.size > 0 ? to.size / from.size : 1;
  return strokes.map((s) => s.map(([x, y]): Point => [to.cx + (x - from.cx) * scale, to.cy + (y - from.cy) * scale]));
}

function meanDistance(a: Stroke, b: Stroke): number {
  let total = 0;
  for (let i = 0; i < a.length; i += 1) total += distance(a[i]!, b[i]!);
  return total / a.length;
}

interface Pair {
  written: number;
  sample: number;
  cost: number;
  reversed: boolean;
}

/** Ghép cặp lệch ít nhất trước; cặp lệch quá ngưỡng thì không ghép. */
function match(written: Stroke[], sample: Stroke[]): Pair[] {
  const candidates: Pair[] = [];
  written.forEach((w, i) => {
    const backwards = [...w].reverse();
    sample.forEach((s, j) => {
      const forward = meanDistance(w, s);
      const reverse = meanDistance(backwards, s);
      const cost = Math.min(forward, reverse);
      if (cost <= MATCH_THRESHOLD) {
        candidates.push({ written: i, sample: j, cost, reversed: reverse + REVERSE_MARGIN < forward });
      }
    });
  });
  candidates.sort((a, b) => a.cost - b.cost);

  const usedWritten = new Set<number>();
  const usedSample = new Set<number>();
  return candidates.filter((pair) => {
    if (usedWritten.has(pair.written) || usedSample.has(pair.sample)) return false;
    usedWritten.add(pair.written);
    usedSample.add(pair.sample);
    return true;
  });
}

/** Tham số t trên đoạn p1–p2 tại chỗ cắt đoạn q1–q2, hoặc null nếu không cắt. */
function intersection(p1: Point, p2: Point, q1: Point, q2: Point): number | null {
  const rx = p2[0] - p1[0];
  const ry = p2[1] - p1[1];
  const sx = q2[0] - q1[0];
  const sy = q2[1] - q1[1];
  const cross = rx * sy - ry * sx;
  if (cross === 0) return null;
  const t = ((q1[0] - p1[0]) * sy - (q1[1] - p1[1]) * sx) / cross;
  const u = ((q1[0] - p1[0]) * ry - (q1[1] - p1[1]) * rx) / cross;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/**
 * Độ dài đoạn từ điểm đầu của `stroke` tới chỗ nó cắt `other` lần đầu; null nếu không cắt.
 * `margin`: bỏ qua chỗ cắt nằm gần hai đầu của `other`.
 */
function overhang(stroke: Stroke, other: Stroke, margin = 0): number | null {
  const otherLength = strokeLength(other);
  let walked = 0;
  for (let i = 1; i < stroke.length; i += 1) {
    const from = stroke[i - 1]!;
    const to = stroke[i]!;
    let along = 0;
    for (let k = 1; k < other.length; k += 1) {
      const t = intersection(from, to, other[k - 1]!, other[k]!);
      if (t !== null) {
        const at: Point = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
        const position = along + distance(other[k - 1]!, at);
        if (position >= margin && otherLength - position >= margin) return walked + distance(from, to) * t;
      }
      along += distance(other[k - 1]!, other[k]!);
    }
    walked += distance(from, to);
  }
  return null;
}

/** Đầu `model` nhô rõ qua `modelOther` (không quá nửa nét) mà ở chữ viết thì không hề nhô qua. */
function lacksOverhang(model: Stroke, modelOther: Stroke, mine: Stroke, theirs: Stroke): boolean {
  const expected = overhang(model, modelOther, CROSSED_MARGIN);
  if (expected === null || expected < CLEAR_OVERHANG || expected > strokeLength(model) / 2) return false;
  const actual = overhang(mine, theirs);
  return actual === null || actual <= NO_OVERHANG;
}

/**
 * Bỏ cặp ghép khi một đầu nét nhô rõ qua nét khác ở chữ mẫu mà chữ viết không hề cắt, hoặc ngược
 * lại: đó là chỗ phân biệt 力 với 刀 mà độ lệch trung bình không thấy được.
 */
function dropWrongCrossings(pairs: Pair[], written: Stroke[], sample: Stroke[]): Pair[] {
  // Nét người học viết, quay về đúng chiều của nét mẫu.
  const oriented = (p: Pair) => (p.reversed ? [...written[p.written]!].reverse() : written[p.written]!);
  const flip = (stroke: Stroke) => [...stroke].reverse();

  return pairs.filter((pair) => {
    const mine = oriented(pair);
    const model = sample[pair.sample]!;
    return !pairs.some((other) => {
      if (other === pair) return false;
      const theirs = oriented(other);
      const theirModel = sample[other.sample]!;
      // Xét cả hai đầu nét, và cả hai chiều: chữ mẫu nhô mà chữ viết không, hoặc ngược lại.
      return (
        lacksOverhang(model, theirModel, mine, theirs) ||
        lacksOverhang(flip(model), theirModel, flip(mine), theirs) ||
        lacksOverhang(mine, theirs, model, theirModel) ||
        lacksOverhang(flip(mine), theirs, flip(model), theirModel)
      );
    });
  });
}

/** Mọi cách bỏ đi `count` phần tử (count là 0, 1 hoặc 2). */
function leaveOut<T>(items: T[], count: number): T[][] {
  if (count === 0) return [items];
  return items.flatMap((_, i) =>
    leaveOut(items.slice(i + 1), count - 1).map((rest) => [...items.slice(0, i), ...rest]),
  );
}

/**
 * Các cách đặt chữ viết lên chữ mẫu. Luôn có cách khớp hai khung bao. Khi lệch 1–2 nét, thử thêm
 * khung bao sau khi bỏ bớt nét ở bên nhiều hơn: nhờ vậy thiếu một nét ngoài rìa không làm cả chữ
 * bị kéo giãn và báo sai mọi nét.
 */
function alignments(written: Stroke[], sample: Stroke[]): Stroke[][] {
  const writtenBox = boundingBox(written);
  const sampleBox = boundingBox(sample);
  const result = [align(written, writtenBox, sampleBox)];
  const diff = sample.length - written.length;
  const extra = Math.abs(diff);
  if (extra === 0 || extra > 2 || Math.min(written.length, sample.length) < 1) return result;

  const longer = diff > 0 ? sample : written;
  for (const subset of leaveOut(longer, extra)) {
    const box = boundingBox(subset);
    if (box.size === 0) continue;
    result.push(diff > 0 ? align(written, writtenBox, box) : align(written, box, sampleBox));
  }
  return result;
}

/** Bỏ các cú chạm, không tính là nét (BR-199). */
export function realStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.filter((s) => strokeLength(s) >= MIN_STROKE_LENGTH);
}

/** Chấm chữ viết `strokes` theo chữ mẫu `sample`. */
export function gradeWriting(strokes: Stroke[], sample: Stroke[]): WritingGrade {
  const written = realStrokes(strokes).map((s) => resample(s, SAMPLE_POINTS));
  const target = sample.map((s) => resample(s, SAMPLE_POINTS));

  let pairs: Pair[] = [];
  let placedBest: Stroke[] = [];
  let best = Infinity;
  if (written.length > 0) {
    for (const placed of alignments(written, target)) {
      const found = match(placed, target);
      const cost = found.reduce((sum, p) => sum + p.cost, 0);
      const better = found.length > pairs.length || (found.length === pairs.length && cost < best);
      if (better) {
        pairs = found;
        placedBest = placed;
        best = cost;
      }
    }
  }

  pairs = dropWrongCrossings(pairs, placedBest, target);

  const matchedSample = new Set(pairs.map((p) => p.sample));
  const matchedWritten = new Set(pairs.map((p) => p.written));
  const missing = target.flatMap((_, j) => (matchedSample.has(j) ? [] : [j + 1]));
  const extra = written.flatMap((_, i) => (matchedWritten.has(i) ? [] : [i]));
  const reversed = pairs.filter((p) => p.reversed).map((p) => p.sample + 1).sort((a, b) => a - b);

  // Đi theo thứ tự người học viết; chỗ đầu tiên khác thứ tự tăng dần cho biết nét đáng lẽ viết lúc đó.
  const order = [...pairs].sort((a, b) => a.written - b.written).map((p) => p.sample);
  const expected = [...order].sort((a, b) => a - b);
  const at = order.findIndex((sampleIndex, i) => sampleIndex !== expected[i]);
  const misordered = at === -1 ? null : expected[at]! + 1;

  const result: WritingResult =
    missing.length > 0 || extra.length > 0 ? 'wrong' : reversed.length > 0 || misordered !== null ? 'noted' : 'correct';
  return { result, missing, extra, reversed, misordered };
}

/** Mức nhớ ghi vào lịch ôn (đặc tả mục 3.4): Quên = 1, Khó = 3, Được = 4. */
export function writingQuality(result: WritingResult, hintUsed: boolean, revealed: boolean): 1 | 3 | 4 {
  if (revealed || result === 'wrong') return 1;
  return hintUsed ? 3 : 4;
}
