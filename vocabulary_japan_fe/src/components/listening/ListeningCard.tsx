import { Check, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { SpeakButton } from '@/components/audio/SpeakButton';
import { Button } from '@/components/ui/Button';
import { useAnswerListening } from '@/hooks/queries/useListening';
import { useHotkeys, type HotkeyMap } from '@/hooks/useHotkeys';
import { playAudio, REPLAY_KEY, SLOW_RATE, stopAudio, useAudioStore } from '@/stores/audioStore';
import type { ListeningQuestion, ListeningResult } from '@/types/listening';
import { cn } from '@/utils/cn';
import { primaryMeaning } from '@/utils/quiz';
import { DictationForm } from './DictationForm';

interface ListeningCardProps {
  question: ListeningQuestion;
  /** Câu quay lại vì lần trước sai */
  requeued: boolean;
  /** null: bỏ qua vì không tải được âm thanh, không chấm */
  onNext: (result: ListeningResult | null) => void;
}

/**
 * Một câu nghe (FR-089): tự phát một lần, trả lời, rồi hiện từ, cách đọc, nghĩa. Trước khi trả lời
 * không có chữ nào của từ trong trang (BR-249), nên nhãn nút loa cũng không nêu từ.
 */
export function ListeningCard({ question, requeued, onNext }: ListeningCardProps) {
  const { audio_url: url, kind, options } = question;
  const answer = useAnswerListening();
  const [chosen, setChosen] = useState<string | null>(null);
  const audioFailed = useAudioStore((s) => s.url === url && s.status === 'error');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const result = answer.data;

  useEffect(() => {
    playAudio(url);
    return stopAudio;
  }, [url]);

  useEffect(() => {
    if (kind === 'meaning') headingRef.current?.focus({ preventScroll: true });
  }, [kind]);
  useEffect(() => {
    if (result) nextRef.current?.focus();
  }, [result]);

  const submit = (text: string, usedHint = false) => {
    if (answer.isPending || result) return;
    setChosen(text);
    answer.mutate({ word_id: question.word_id, kind, answer: text, used_hint: usedHint });
  };
  const resend = () => {
    if (answer.variables) answer.mutate(answer.variables);
  };

  // Request lỗi giữa chừng lúc rớt mạng: có mạng lại thì tự gửi lại (FR-090 E1).
  const { isError } = answer;
  const resendRef = useRef(resend);
  useEffect(() => {
    resendRef.current = resend;
  });
  useEffect(() => {
    if (!isError) return;
    const onOnline = () => resendRef.current();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [isError]);

  const keys: HotkeyMap = {};
  for (const key of REPLAY_KEY) keys[key] = () => playAudio(url);
  if (result) keys.Enter = () => onNext(result);
  else if (chosen === null) options?.forEach((option, i) => (keys[String(i + 1)] = () => submit(option)));
  useHotkeys(keys);

  // Bấm nút loa không lấy mất con trỏ của ô đang gõ (và không đóng bàn phím điện thoại).
  const keepFocus = (event: MouseEvent) => event.preventDefault();
  const correctText = result && primaryMeaning(result.word);
  const Icon = audioFailed ? VolumeX : Volume2;

  return (
    <div className="flex flex-col gap-5">
      <div className="genko-cell flex min-h-44 flex-col items-center justify-center gap-4 rounded-[var(--radius-card)] px-4 py-6 text-center">
        <h2 ref={headingRef} tabIndex={-1} className="relative font-sans text-base font-semibold outline-none">
          {kind === 'meaning' ? 'Nghe rồi chọn nghĩa' : 'Nghe rồi gõ cách đọc'}
          {question.is_new && <span className="font-normal text-ink-muted"> · từ mới</span>}
        </h2>
        <div className="relative flex flex-wrap items-center justify-center gap-2">
          <Button variant="secondary" size="lg" onMouseDown={keepFocus} onClick={() => playAudio(url)} aria-keyshortcuts="R">
            <Icon aria-hidden="true" className="size-5" />
            Nghe lại
            <kbd aria-hidden="true" className="hidden font-sans text-xs font-normal text-ink-muted md:inline">
              {kind === 'dictation' && !result ? '↑' : 'R'}
            </kbd>
          </Button>
          <Button variant="secondary" size="lg" onMouseDown={keepFocus} onClick={() => playAudio(url, SLOW_RATE)}>
            Chậm
          </Button>
        </div>
        {audioFailed && !result && (
          <div role="alert" className="relative flex flex-wrap items-center justify-center gap-2 text-sm font-medium">
            <span>Chưa tải được âm thanh. Bấm Nghe lại để thử lại.</span>
            <Button variant="ghost" size="sm" onClick={() => onNext(null)}>
              Để câu này lần sau
            </Button>
          </div>
        )}
      </div>

      {requeued && !result && (
        <p className="text-center text-sm text-ink-muted">Câu này quay lại vì lần trước chưa đúng.</p>
      )}

      {kind === 'meaning' ? (
        <ul className="grid gap-2" aria-label="Đáp án">
          {options?.map((option, i) => {
            const state = !result ? 'idle' : option === correctText ? 'correct' : option === chosen ? 'wrong' : 'dimmed';
            const waiting = !result && chosen !== null;
            return (
              <li key={option}>
                <button
                  type="button"
                  aria-disabled={chosen !== null || undefined}
                  aria-keyshortcuts={String(i + 1)}
                  onClick={() => chosen === null && submit(option)}
                  className={cn(
                    'flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-control)] border px-3 py-2 text-left transition-colors',
                    chosen !== null && 'cursor-default',
                    state === 'idle' && 'border-rule-strong bg-surface',
                    state === 'idle' && chosen === null && 'hover:border-ink',
                    waiting && (option === chosen ? 'border-ink' : 'text-ink-muted'),
                    state === 'correct' && 'border-moss bg-moss-wash',
                    state === 'wrong' && 'border-son bg-son-wash',
                    state === 'dimmed' && 'border-rule bg-surface text-ink-muted',
                  )}
                >
                  <kbd
                    aria-hidden="true"
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center border font-sans text-sm',
                      state === 'correct'
                        ? 'border-moss bg-moss text-paper'
                        : state === 'wrong'
                          ? 'border-son bg-son text-on-son'
                          : 'border-rule',
                    )}
                  >
                    {i + 1}
                  </kbd>
                  <span className="flex-1">{option}</span>
                  {state === 'correct' && (
                    <>
                      <Check aria-hidden="true" className="size-5 text-moss-ink" />
                      <span className="sr-only">, đáp án đúng</span>
                    </>
                  )}
                  {state === 'wrong' && (
                    <>
                      <X aria-hidden="true" className="size-5 text-son-ink" />
                      <span className="sr-only">, bạn chọn, chưa đúng</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        !result && (
          <DictationForm
            wordId={question.word_id}
            onReplay={() => playAudio(url)}
            onSubmit={submit}
            busy={answer.isPending || answer.isError}
          />
        )
      )}

      {answer.isPaused && (
        <p role="status" className="text-center text-sm font-medium">
          Đang mất mạng. Câu trả lời sẽ được gửi khi có mạng lại.
        </p>
      )}
      {answer.isError && (
        <div role="alert" className="flex flex-wrap items-center justify-center gap-3 text-sm font-medium">
          <span>Chưa gửi được câu trả lời.</span>
          <Button variant="secondary" size="sm" onClick={resend}>
            Gửi lại
          </Button>
        </div>
      )}

      {result && (
        <>
          <div role="status" className="flex flex-col gap-1 border-y border-rule py-3">
            <p className={cn('font-semibold', result.is_correct ? 'text-moss-ink' : 'text-son-ink')}>
              {result.is_correct ? 'Đúng rồi!' : 'Chưa đúng.'}
              {result.quality === 3 && <span className="font-normal text-ink-muted"> Ghi mức Khó vì có dùng gợi ý.</span>}
            </p>
            {kind === 'dictation' && !result.is_correct && chosen && (
              <p className="text-sm text-ink-muted">
                Bạn gõ:{' '}
                <span lang="ja" className="font-jp">
                  {chosen}
                </span>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3">
              <span lang="ja" className="font-brush text-[28px] font-semibold">
                {result.word.kanji ?? result.word.kana}
              </span>
              {result.word.kanji && (
                <span lang="ja" className="font-jp text-lg">
                  {result.word.kana}
                </span>
              )}
              <SpeakButton url={url} word={result.word.kanji ?? result.word.kana} hotkey="R" />
            </div>
            <p>{result.word.meanings_vi.join('; ')}</p>
          </div>
          <Button ref={nextRef} size="lg" block onClick={() => onNext(result)}>
            Tiếp
            <kbd aria-hidden="true" className="font-sans text-xs font-normal opacity-80">
              Enter
            </kbd>
          </Button>
        </>
      )}
    </div>
  );
}
