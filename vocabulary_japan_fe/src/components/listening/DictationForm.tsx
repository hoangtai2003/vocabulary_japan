import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useListeningHint } from '@/hooks/queries/useListening';
import { hasLatin, hasVietnameseMarks, romajiToHiragana } from '@/utils/romaji';

interface DictationFormProps {
  wordId: string;
  onReplay: () => void;
  onSubmit: (answer: string, usedHint: boolean) => void;
  busy: boolean;
}

/**
 * Ô nghe chép: gõ romaji tự thành hiragana, hoặc dùng bàn phím tiếng Nhật. Chỉ gửi kana lên server;
 * chữ Latin còn sót thì nhắc sửa, không chấm nhầm thành Quên.
 */
export function DictationForm({ wordId, onReplay, onSubmit, busy }: DictationFormProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const hint = useListeningHint();
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);
  // Đổi chữ làm con trỏ nhảy về cuối; đặt lại đúng chỗ đang sửa.
  useLayoutEffect(() => {
    if (caret.current === null) return;
    inputRef.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const { value: raw, selectionStart } = event.target;
    setError(undefined);
    // Bộ gõ tiếng Nhật đang soạn chữ: để nguyên, sửa vào là hỏng phần đang soạn.
    if ((event.nativeEvent as InputEvent).isComposing) {
      setValue(raw);
      return;
    }
    const position = selectionStart ?? raw.length;
    const before = romajiToHiragana(raw.slice(0, position));
    caret.current = before.length;
    setValue(before + raw.slice(position));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const answer = romajiToHiragana(value.trim(), true);
    if (!answer) {
      setError('Gõ cách đọc bạn nghe được, hoặc bấm Xem đáp án.');
    } else if (hasVietnameseMarks(answer)) {
      setError('Tắt bộ gõ tiếng Việt (Unikey, Telex) rồi gõ lại.');
    } else if (hasLatin(answer)) {
      setValue(answer);
      setError('Còn chữ chưa đổi được sang hiragana. Kiểm tra lại cách gõ.');
    } else {
      onSubmit(answer, hint.isSuccess);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <Input
        ref={inputRef}
        label="Cách đọc"
        lang="ja"
        value={value}
        onChange={change}
        onKeyDown={(event) => {
          // Trong ô nhập, R là chữ cái, nên nghe lại bằng phím ↑.
          if (event.key !== 'ArrowUp' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onReplay();
        }}
        error={error}
        hint="Gõ romaji sẽ tự thành hiragana. Âm kéo dài ー gõ dấu -, づ gõ du, ぢ gõ di, ん gõ n hoặc n'."
        readOnly={busy}
        maxLength={60}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="font-jp text-lg"
      />
      <p role="status" className="min-h-5 text-sm">
        {hint.data && (
          <>
            Gợi ý: {hint.data.length} ký tự, bắt đầu bằng{' '}
            <span lang="ja" className="font-jp font-semibold">
              {hint.data.first}
            </span>
          </>
        )}
        {hint.isError && 'Chưa lấy được gợi ý. Thử lại nhé.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          loading={hint.isPending}
          disabled={busy || hint.isSuccess}
          onClick={() => {
            hint.mutate(wordId);
            inputRef.current?.focus();
          }}
        >
          Gợi ý
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => onSubmit('', false)}>
          Xem đáp án
        </Button>
        <Button type="submit" disabled={busy} className="flex-1">
          Kiểm tra
        </Button>
      </div>
      <p className="text-xs text-ink-muted">Dùng Gợi ý thì ghi mức Khó. Xem đáp án thì ghi mức Quên.</p>
    </form>
  );
}
