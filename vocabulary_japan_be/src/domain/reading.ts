/** Ký hiệu trong cách đọc không phát âm được: 〜さん, ・ và khoảng trắng. */
const SILENT = /[〜～~・\s]/gu;
const HAS_KANA = /[ぁ-ゖァ-ヺ]/u;

/** Cách đọc đưa vào VOICEVOX (BR-236); null khi không còn kana nào để đọc. */
export function speechText(kana: string): string | null {
  const text = kana.replace(SILENT, '');
  return HAS_KANA.test(text) ? text : null;
}

/**
 * Chuẩn hóa để chấm nghe chép (BR-248): katakana → hiragana, bỏ khoảng trắng và ký hiệu không phát
 * âm. Dấu ー giữ nguyên, nên phải gõ đúng như cách đọc gốc.
 */
export function normalizeReading(value: string): string {
  return value
    .normalize('NFKC')
    .replace(SILENT, '')
    .replace(/[ァ-ヶ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}
