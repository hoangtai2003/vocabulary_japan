/** Đổi romaji (Hepburn và kiểu gõ IME) sang hiragana ngay khi gõ, cho ô nghe chép. */

const VOWELS = ['a', 'i', 'u', 'e', 'o'];

/** Mỗi dòng: phụ âm và 5 âm a i u e o; dấu "." là không có. */
const ROWS: [string, string][] = [
  ['', 'あ い う え お'],
  ['k', 'か き く け こ'],
  ['s', 'さ し す せ そ'],
  ['t', 'た ち つ て と'],
  ['n', 'な に ぬ ね の'],
  ['h', 'は ひ ふ へ ほ'],
  ['m', 'ま み む め も'],
  ['y', 'や . ゆ いぇ よ'],
  ['r', 'ら り る れ ろ'],
  ['w', 'わ うぃ . うぇ を'],
  ['g', 'が ぎ ぐ げ ご'],
  ['z', 'ざ じ ず ぜ ぞ'],
  ['d', 'だ ぢ づ で ど'],
  ['b', 'ば び ぶ べ ぼ'],
  ['p', 'ぱ ぴ ぷ ぺ ぽ'],
  ['f', 'ふぁ ふぃ ふ ふぇ ふぉ'],
  ['v', 'ゔぁ ゔぃ ゔ ゔぇ ゔぉ'],
  ['j', 'じゃ じ じゅ じぇ じょ'],
  ['sh', 'しゃ し しゅ しぇ しょ'],
  ['ch', 'ちゃ ち ちゅ ちぇ ちょ'],
  ['ts', 'つぁ つぃ つ つぇ つぉ'],
  ['th', '. てぃ . . .'],
  ['dh', '. でぃ . . .'],
  ['x', 'ぁ ぃ ぅ ぇ ぉ'],
  ['l', 'ぁ ぃ ぅ ぇ ぉ'],
  ['xy', 'ゃ . ゅ . ょ'],
  ['ly', 'ゃ . ゅ . ょ'],
];

/** Âm ghép với ゃ ゅ ょ: kya, sya… */
const YOON: [string, string][] = [
  ['ky', 'き'], ['sy', 'し'], ['ty', 'ち'], ['cy', 'ち'], ['ny', 'に'], ['hy', 'ひ'], ['my', 'み'], ['ry', 'り'],
  ['gy', 'ぎ'], ['zy', 'じ'], ['jy', 'じ'], ['dy', 'ぢ'], ['by', 'び'], ['py', 'ぴ'],
];

const TABLE = new Map<string, string>([['xtu', 'っ'], ['ltu', 'っ'], ['xtsu', 'っ'], ["n'", 'ん'], ['-', 'ー']]);
for (const [consonant, row] of ROWS) {
  row.split(' ').forEach((kana, i) => {
    if (kana !== '.') TABLE.set(consonant + VOWELS[i], kana);
  });
}
for (const [consonant, kana] of YOON) {
  ['ゃ', 'ぃ', 'ゅ', 'ぇ', 'ょ'].forEach((small, i) => TABLE.set(consonant + VOWELS[i], kana + small));
}
const MAX_KEY = 4;

/**
 * Đổi phần romaji đã đủ âm; phần đang gõ dở ("k", "sh", "n" ở cuối) giữ nguyên. `final` = true khi
 * nộp bài: "n" cuối thành ん ("hon" và "honn" đều là ほん).
 */
export function romajiToHiragana(input: string, final = false): string {
  const text = input.normalize('NFKC').toLowerCase();
  let out = '';
  let i = 0;
  while (i < text.length) {
    let matched = false;
    for (let size = Math.min(MAX_KEY, text.length - i); size > 0; size -= 1) {
      const kana = TABLE.get(text.slice(i, i + size));
      if (kana) {
        out += kana;
        i += size;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const char = text[i] ?? '';
    const next = text[i + 1] ?? '';
    if (char === 'n' && /[^aiueoy']/.test(next)) out += 'ん';
    // Phụ âm đôi (kk, tt) và "tch" thành っ.
    else if (/[a-z]/.test(char) && char !== 'n' && (next === char || (char === 't' && text.startsWith('ch', i + 1)))) out += 'っ';
    else out += char;
    i += 1;
  }
  return final ? out.replace(/んn$/, 'ん').replace(/n$/, 'ん') : out;
}

/** Còn chữ Latin chưa đổi được: gõ dở, hoặc bộ gõ tiếng Việt đã thêm dấu. */
export const hasLatin = (text: string) => /\p{Script=Latin}/u.test(text);
/** Chữ Latin có dấu (é, ô, đ): dấu hiệu bộ gõ tiếng Việt đang bật. */
export const hasVietnameseMarks = (text: string) => /[^\p{ASCII}]/u.test(text.replace(/[^\p{Script=Latin}]/gu, ''));
