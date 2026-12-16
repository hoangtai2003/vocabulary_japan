import type { z } from 'zod';

/**
 * Thông báo lỗi zod bằng tiếng Việt cho các luật không tự ghi thông báo (zod mặc định trả tiếng
 * Anh: "Invalid input: expected string, received number"). Dùng theo từng lần parse:
 * `schema.safeParse(data, { error: viErrorMap })`; thông báo ghi sẵn trong schema vẫn được ưu tiên.
 * Tên trường cần sửa nằm ở `path` của lỗi, nơi gọi tự đưa ra cùng thông báo.
 */

const TYPE_NAMES: Record<string, string> = {
  string: 'chuỗi',
  number: 'số',
  int: 'số nguyên',
  bigint: 'số nguyên',
  boolean: 'true hoặc false',
  array: 'mảng',
  object: 'object',
  null: 'null',
  undefined: 'không có giá trị',
  date: 'ngày',
};

const typeName = (type: string) => TYPE_NAMES[type] ?? type;

function receivedType(input: unknown): string {
  if (input === null) return 'null';
  if (Array.isArray(input)) return 'array';
  if (typeof input === 'number' && Number.isNaN(input)) return 'NaN';
  return typeof input;
}

const UNIT: Record<string, string> = { string: 'ký tự', array: 'phần tử', set: 'phần tử' };

export const viErrorMap: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.input === undefined) return 'Thiếu trường bắt buộc';
      return `Phải là ${typeName(issue.expected)}, đang là ${typeName(receivedType(issue.input))}`;
    case 'too_small': {
      const min = Number(issue.minimum);
      const unit = UNIT[issue.origin];
      if (unit) {
        if (issue.origin === 'string' && min === 1) return 'Không được để trống';
        return issue.exact ? `Phải có đúng ${min} ${unit}` : `Phải có ít nhất ${min} ${unit}`;
      }
      return issue.inclusive === false ? `Phải lớn hơn ${min}` : `Phải từ ${min} trở lên`;
    }
    case 'too_big': {
      const max = Number(issue.maximum);
      const unit = UNIT[issue.origin];
      if (unit) return issue.exact ? `Phải có đúng ${max} ${unit}` : `Tối đa ${max} ${unit}`;
      return issue.inclusive === false ? `Phải nhỏ hơn ${max}` : `Tối đa là ${max}`;
    }
    case 'invalid_format':
      return issue.format === 'regex' ? 'Sai định dạng' : `Sai định dạng (${issue.format})`;
    case 'not_multiple_of':
      return `Phải là bội số của ${issue.divisor}`;
    case 'invalid_value':
      return issue.values.length === 1
        ? `Phải là ${JSON.stringify(issue.values[0])}`
        : `Phải là một trong các giá trị: ${issue.values.map((v) => JSON.stringify(v)).join(', ')}`;
    case 'unrecognized_keys':
      return `Có trường không thuộc định dạng: ${issue.keys.join(', ')}. Xóa hoặc sửa lại tên trường`;
    case 'invalid_union':
      return 'Giá trị không khớp với dạng nào được phép';
    case 'invalid_key':
      return 'Tên khóa không hợp lệ';
    case 'invalid_element':
      return 'Có phần tử không hợp lệ';
    default:
      return 'Giá trị không hợp lệ';
  }
};

/**
 * Lỗi cú pháp của JSON.parse (tiếng Anh, chỉ có vị trí ký tự) → câu tiếng Việt có dòng, cột để
 * người nhập tìm đúng chỗ trong file.
 */
export function describeJsonSyntaxError(content: string, error: SyntaxError): string {
  if (content.trim() === '') return 'File trống';
  const position = /position (\d+)/.exec(error.message);
  if (!position) {
    return /end of (JSON )?input/i.test(error.message)
      ? 'File bị cắt ngang: thiếu dấu ngoặc đóng hoặc dấu nháy ở cuối file'
      : 'Sai cú pháp JSON: kiểm tra dấu phẩy, dấu ngoặc và dấu nháy kép';
  }
  const offset = Number(position[1]);
  const before = content.slice(0, offset);
  const line = before.split('\n').length;
  const column = offset - before.lastIndexOf('\n');
  return `Sai cú pháp JSON ở dòng ${line}, cột ${column}: kiểm tra dấu phẩy, dấu ngoặc và dấu nháy kép quanh vị trí này`;
}
