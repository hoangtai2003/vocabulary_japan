import { z } from 'zod';
import { JLPT_LEVELS, WORD_TYPES, type WordInput } from '@/types/word';

const KANA_RE = /^[぀-ゟ゠-ヿ〜～・\s]+$/u;
const ROMAJI_RE = /^[a-z][a-z\s'-]*$/;

const requiredText = (label: string, max: number) =>
  z
    .string({ error: `Nhập ${label}` })
    .trim()
    .min(1, `Nhập ${label}`)
    .max(max, `${label[0]?.toUpperCase()}${label.slice(1)} tối đa ${max} ký tự`);

const optionalText = (label: string, max: number) =>
  z
    .string({ error: `Nhập ${label}` })
    .trim()
    .max(max, `${label[0]?.toUpperCase()}${label.slice(1)} tối đa ${max} ký tự`);

/** Bốn trường câu ví dụ và nhãn dùng trong thông báo "Nhập …". */
const EXAMPLE_FIELDS = [
  ['example_jp', 'câu ví dụ'],
  ['example_kana', 'câu ví dụ bằng kana'],
  ['example_romaji', 'câu ví dụ bằng romaji'],
  ['example_vi', 'nghĩa câu ví dụ'],
] as const;

/**
 * Câu ví dụ là tùy chọn (API_CONTRACT.md phụ lục C): để trống cả bốn trường hoặc nhập đủ cả bốn.
 * Đã nhập một trường thì mỗi trường còn trống báo lỗi riêng.
 */
const examplesAllOrNone = (
  value: Record<(typeof EXAMPLE_FIELDS)[number][0], string>,
  ctx: z.RefinementCtx,
) => {
  const filled = EXAMPLE_FIELDS.filter(([key]) => value[key] !== '');
  if (filled.length === 0 || filled.length === EXAMPLE_FIELDS.length) return;
  for (const [key, label] of EXAMPLE_FIELDS) {
    if (value[key] === '') ctx.addIssue({ code: 'custom', path: [key], message: `Nhập ${label}` });
  }
};

/**
 * Schema của một từ khi tạo/sửa (Word không có id). Dùng chung cho form ở trang Quản trị,
 * cho handler giả lập trong test và cho kiểm tra dữ liệu từ.
 */
const wordFieldsSchema = z.object({
  kanji: z
    .string()
    .trim()
    .max(20, 'Kanji tối đa 20 ký tự')
    .nullable()
    .transform((value) => (value ? value : null)),
  kana: requiredText('cách đọc', 40).regex(KANA_RE, 'Cách đọc chỉ gồm hiragana hoặc katakana'),
  romaji: requiredText('romaji', 60)
    .transform((value) => value.toLowerCase())
    .pipe(z.string().regex(ROMAJI_RE, 'Romaji chỉ gồm chữ cái Latin không dấu')),
  meanings_vi: z
    .array(
      z.string().trim().min(1, 'Nghĩa không được để trống').max(100, 'Mỗi nghĩa tối đa 100 ký tự'),
      {
        error: 'Nhập ít nhất một nghĩa',
      },
    )
    .min(1, 'Nhập ít nhất một nghĩa')
    .max(10, 'Tối đa 10 nghĩa'),
  type: z.enum(WORD_TYPES, { error: 'Loại từ không hợp lệ' }),
  level: z.enum(JLPT_LEVELS, { error: 'Cấp độ không hợp lệ' }),
  topic_id: requiredText('chủ đề', 40),
  example_jp: optionalText('câu ví dụ', 200),
  example_kana: optionalText('câu ví dụ bằng kana', 200),
  example_romaji: optionalText('câu ví dụ bằng romaji', 300),
  example_vi: optionalText('nghĩa câu ví dụ', 300),
});
export const wordInputSchema = wordFieldsSchema.superRefine(examplesAllOrNone);

/**
 * Form thêm/sửa từ ở trang Quản trị. Khác wordInputSchema duy nhất ở cách nhập nghĩa: một ô
 * nhiều dòng, mỗi dòng một nghĩa (dòng trống bị bỏ), rồi kiểm tra bằng đúng luật meanings_vi
 * của wordInputSchema. Đầu ra vẫn là WordInput.
 */
export const wordFormSchema = wordFieldsSchema
  .extend({
  meanings_vi: z
    .string()
    .transform((value) =>
      value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .pipe(wordFieldsSchema.shape.meanings_vi),
  })
  .superRefine(examplesAllOrNone);

export type WordFormValues = z.input<typeof wordFormSchema>;

// Bảo đảm schema luôn khớp kiểu WordInput: nếu kiểu Word đổi mà schema chưa đổi, typecheck báo lỗi.
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _schemaMatchesWordInput: Exact<z.output<typeof wordInputSchema>, WordInput> = true;
void _schemaMatchesWordInput;
const _formMatchesWordInput: Exact<z.output<typeof wordFormSchema>, WordInput> = true;
void _formMatchesWordInput;
