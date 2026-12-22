import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useReviewKanji } from '@/hooks/queries/useKanji';
import type { KanjiCard } from '@/types/kanji';
import { gradeWriting, writingQuality, type Stroke, type WritingGrade } from '@/utils/handwriting';
import { StrokeOrder, strokePath } from './StrokeOrder';
import { WritingCanvas } from './WritingCanvas';

export type PromptKind = 'han_viet' | 'meaning';

/** Che chữ cần viết trong từ ví dụ, kể cả dấu lặp 々 đi ngay sau. */
export function maskWord(word: string, character: string): string {
  return word.split(`${character}々`).join('＿＿').split(character).join('＿');
}

/** Câu nêu kết quả chấm (đặc tả FR-077). */
function resultMessage(grade: WritingGrade, written: number, card: KanjiCard): string {
  if (grade.result === 'correct') return `Đúng chữ ${card.character}`;
  if (grade.result === 'noted') {
    const notes = grade.reversed.map((n) => `nét thứ ${n} bạn viết ngược chiều`);
    if (grade.misordered !== null) notes.push(`nét thứ ${grade.misordered} bạn viết sai thứ tự`);
    return `Đúng chữ ${card.character}, nhưng ${notes.join(', ')}`;
  }
  const short = Math.max(0, card.strokes.length - written);
  const over = Math.max(0, written - card.strokes.length);
  const mismatched = Math.max(0, grade.missing.length - short);
  const problems = [
    short > 0 && `thiếu ${short} nét`,
    over > 0 && `thừa ${over} nét`,
    mismatched > 0 && `${mismatched} nét không khớp`,
  ].filter(Boolean);
  return `Chưa đúng: ${problems.join(', ')}`;
}

interface WritingCardProps {
  card: KanjiCard;
  prompt: PromptKind;
  /** Gọi khi bấm Chữ tiếp, sau khi kết quả đã lưu */
  onNext: (quality: number) => void;
}

/** Một chữ: đề, ô vẽ, gợi ý, xem cách viết, kiểm tra và kết quả (FR-076 đến FR-078). */
export function WritingCard({ card, prompt, onNext }: WritingCardProps) {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [hintAt, setHintAt] = useState<number | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [dialog, setDialog] = useState<'confirm' | 'demo' | null>(null);
  const [grade, setGrade] = useState<WritingGrade | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const review = useReviewKanji();

  const save = () =>
    review.mutate({ character: card.character, body: { strokes, hint_used: hintUsed, revealed } });

  const check = () => {
    if (strokes.length === 0) {
      setNotice('Viết chữ vào ô trước');
      return;
    }
    setNotice(null);
    setHintAt(null);
    // Chấm ngay trên trình duyệt; server chấm lại bằng cùng hàm khi lưu.
    setGrade(gradeWriting(strokes, card.strokes));
    save();
  };

  const showHint = () => {
    if (strokes.length >= card.strokes.length) {
      setNotice(`Chữ này có ${card.strokes.length} nét, bạn đã viết đủ số nét.`);
      return;
    }
    setNotice(null);
    setHintUsed(true);
    setHintAt(strokes.length);
  };

  const hint = hintAt === strokes.length ? card.strokes[hintAt] : undefined;
  const flagged = grade ? [...grade.reversed, ...(grade.misordered !== null ? [grade.misordered] : [])] : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[var(--radius-card)] border border-rule bg-surface px-4 py-3 text-center">
        <p className="text-sm text-ink-muted">{prompt === 'han_viet' ? 'Âm Hán Việt' : 'Nghĩa'}</p>
        <p className="font-display text-[28px]">{prompt === 'han_viet' ? card.han_viet : card.meaning_vi}</p>
        <p className="text-sm tabular-nums text-ink-muted">{card.strokes.length} nét</p>
        <p lang="ja" className="mt-1 font-jp text-lg">
          {maskWord(card.example_word, card.character)} · {card.example_reading}
        </p>
      </div>

      <div className="mx-auto w-full max-w-[360px]">
        <WritingCanvas
          strokes={strokes}
          onStroke={(stroke) => {
            setNotice(null);
            setStrokes((all) => [...all, stroke]);
          }}
          disabled={grade !== null}
          wrong={grade?.extra}
          underlay={
            <>
              {grade?.result === 'wrong' && (
                <g fill="none" strokeWidth={4} strokeLinecap="round" className="stroke-ink/20">
                  {card.strokes.map((s, i) => (
                    <path key={i} d={strokePath(s)} />
                  ))}
                </g>
              )}
              {hint && (
                <g>
                  <path d={strokePath(hint)} fill="none" strokeWidth={4} strokeLinecap="round" className="stroke-ink/25" />
                  <circle cx={hint[0]?.[0]} cy={hint[0]?.[1]} r={3} className="fill-son" />
                </g>
              )}
            </>
          }
          overlay={
            grade?.result === 'noted' &&
            flagged.map((n) => {
              const model = card.strokes[n - 1];
              if (!model) return null;
              return (
                <g key={n}>
                  <path d={strokePath(model)} fill="none" strokeWidth={2} strokeDasharray="4 3" className="stroke-son" />
                  <text x={(model[0]?.[0] ?? 0) - 3} y={(model[0]?.[1] ?? 0) - 2} className="fill-son-ink text-[8px] font-semibold">
                    {n}
                  </text>
                </g>
              );
            })
          }
        />
      </div>

      {notice && (
        <p role="alert" className="text-center text-sm font-medium text-son-ink">
          {notice}
        </p>
      )}

      {grade === null ? (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={strokes.length === 0}
              onClick={() => setStrokes((all) => all.slice(0, -1))}
            >
              Bỏ nét cuối
            </Button>
            <Button variant="secondary" size="sm" disabled={strokes.length === 0} onClick={() => setStrokes([])}>
              Viết lại
            </Button>
            <Button variant="secondary" size="sm" onClick={showHint}>
              Gợi ý
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDialog(revealed ? 'demo' : 'confirm')}>
              Xem cách viết
            </Button>
          </div>
          <Button size="lg" block onClick={check}>
            Kiểm tra
          </Button>
        </>
      ) : (
        <>
          <div role="status" className="text-center">
            <p className={grade.result === 'wrong' ? 'text-lg font-semibold text-son-ink' : 'text-lg font-semibold text-moss-ink'}>
              {resultMessage(grade, strokes.length, card)}
            </p>
            <p className="text-sm text-ink-muted">
              {writingQuality(grade.result, hintUsed, revealed) === 1
                ? 'Chữ này sẽ quay lại để bạn viết thêm.'
                : hintUsed
                  ? 'Ghi mức Khó vì bạn có dùng gợi ý.'
                  : 'Ghi mức Được.'}
            </p>
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-y border-rule py-3 text-sm">
            <dt className="text-ink-muted">Chữ</dt>
            <dd>
              <span lang="ja" className="font-jp text-lg">
                {card.character}
              </span>{' '}
              · {card.han_viet} · {card.meaning_vi}
            </dd>
            <dt className="text-ink-muted">Ví dụ</dt>
            <dd>
              <span lang="ja" className="font-jp">
                {card.example_word}（{card.example_reading}）
              </span>{' '}
              {card.example_meaning}
            </dd>
            {card.onyomi && (
              <>
                <dt className="text-ink-muted">Âm on</dt>
                <dd lang="ja">{card.onyomi}</dd>
              </>
            )}
            {card.kunyomi && (
              <>
                <dt className="text-ink-muted">Âm kun</dt>
                <dd lang="ja">{card.kunyomi}</dd>
              </>
            )}
          </dl>

          {review.isError && (
            <div role="alert" className="flex flex-wrap items-center justify-center gap-3 text-sm font-medium">
              <span>Chưa lưu được kết quả</span>
              <Button variant="secondary" size="sm" onClick={save}>
                Thử lại
              </Button>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="secondary" onClick={() => setDialog('demo')}>
              Xem cách viết
            </Button>
            <Button
              loading={review.isPending}
              disabled={!review.isSuccess}
              onClick={() => review.data && onNext(review.data.grade.quality)}
            >
              Chữ tiếp
            </Button>
          </div>
        </>
      )}

      <Modal
        open={dialog === 'confirm'}
        onClose={() => setDialog(null)}
        title="Xem cách viết?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Để tôi tự viết
            </Button>
            <Button
              onClick={() => {
                setRevealed(true);
                setDialog('demo');
              }}
            >
              Xem
            </Button>
          </>
        }
      >
        <p>Nếu xem trước khi kiểm tra, chữ này được ghi mức Quên.</p>
      </Modal>
      <Modal open={dialog === 'demo'} onClose={() => setDialog(null)} title="Cách viết" size="sm">
        <StrokeOrder strokes={card.strokes} character={card.character} />
      </Modal>
    </div>
  );
}
