import { z } from 'zod';
import { FEATURES } from '../../utils/features.ts';
import { paginationSchema } from '../../utils/pagination.ts';

/** Bộ lọc tùy chọn: chuỗi rỗng coi như không lọc. */
const optionalFilter = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

/** GET /admin/users. sort/order sai thì dùng mặc định (ngày tham gia, mới nhất trước). */
export const userListQuerySchema = paginationSchema.extend({
  q: z
    .string()
    .trim()
    .max(100, 'Từ khóa tối đa 100 ký tự')
    .optional()
    .transform((v) => (v ? v : undefined)),
  role: optionalFilter(z.enum(['user', 'admin'], { error: 'Vai trò không hợp lệ' })),
  status: optionalFilter(z.enum(['active', 'locked'], { error: 'Trạng thái không hợp lệ' })),
  group_id: optionalFilter(z.string().max(64, 'Nhóm không hợp lệ')),
  sort: z.preprocess((v) => (v === 'last_studied_at' ? v : 'created_at'), z.enum(['created_at', 'last_studied_at'])),
  order: z.preprocess((v) => (v === 'asc' ? 'asc' : 'desc'), z.enum(['asc', 'desc'])),
});
export type UserListQuery = z.infer<typeof userListQuerySchema>;

/** PUT /admin/users/group */
export const moveUsersSchema = z.object({
  user_ids: z
    .array(z.string().max(64), { error: 'Chọn ít nhất một người' })
    .min(1, 'Chọn ít nhất một người')
    .max(100, 'Mỗi lần chuyển tối đa 100 người')
    .transform((ids) => [...new Set(ids)]),
  group_id: z.string({ error: 'Chọn nhóm' }).min(1, 'Chọn nhóm').max(64),
});

/** PUT /admin/users/:id/status */
export const statusSchema = z.object({
  status: z.enum(['active', 'locked'], { error: 'Trạng thái không hợp lệ' }),
  reason: z.string().trim().max(200, 'Lý do tối đa 200 ký tự').optional().default(''),
});

/** PUT /admin/users/:id/role */
export const roleSchema = z.object({
  role: z.enum(['user', 'admin'], { error: 'Vai trò không hợp lệ' }),
  confirm_email: z.string().trim().toLowerCase().max(254).optional().default(''),
});

/** POST /admin/groups, PUT /admin/groups/:id */
export const groupInputSchema = z.object({
  name: z
    .string({ error: 'Nhập tên nhóm' })
    .transform((v) => v.normalize('NFC').replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(2, 'Tên nhóm cần ít nhất 2 ký tự').max(40, 'Tên nhóm tối đa 40 ký tự')),
  description: z.string().trim().max(200, 'Mô tả tối đa 200 ký tự').optional().default(''),
  features: z
    .array(z.enum(FEATURES, { error: 'Tính năng không hợp lệ' }), { error: 'Chọn tính năng của nhóm' })
    .transform((list) => FEATURES.filter((f) => list.includes(f))),
});
export type GroupInput = z.infer<typeof groupInputSchema>;

/** DELETE /admin/groups/:id */
export const deleteGroupSchema = z.object({ move_to_group_id: z.string().max(64).nullish() });
