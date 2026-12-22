import { Router } from 'express';
import { currentUser } from '../../middleware/requireAuth.ts';
import { paginationSchema } from '../../utils/pagination.ts';
import { listGroupAudit, listUserAudit } from './audit.ts';
import { createGroup, deleteGroup, listGroups, setDefaultGroup, updateGroup } from './groups.ts';
import { deleteGroupSchema, groupInputSchema, moveUsersSchema, roleSchema, statusSchema, userListQuerySchema } from './schemas.ts';
import { assertUserExists, getUserDetail, listUsers, moveUsers, setUserRole, setUserStatus } from './users.ts';

/** Quản trị người dùng và nhóm quyền. Gắn trong adminRouter, sau requireAuth + requireAdmin. */
export const adminUsersRouter = Router();

const actor = (req: Express.Request) => currentUser(req).user;

adminUsersRouter.get('/admin/users', async (req, res) => {
  res.json(await listUsers(userListQuerySchema.parse(req.query)));
});

// Đứng trước /admin/users/:id.
adminUsersRouter.put('/admin/users/group', async (req, res) => {
  const { user_ids, group_id } = moveUsersSchema.parse(req.body);
  res.json(await moveUsers(actor(req), user_ids, group_id));
});

adminUsersRouter.get('/admin/users/:id', async (req, res) => {
  res.json(await getUserDetail(req.params.id));
});

adminUsersRouter.put('/admin/users/:id/status', async (req, res) => {
  const { status, reason } = statusSchema.parse(req.body);
  res.json(await setUserStatus(actor(req), req.params.id, status, reason));
});

adminUsersRouter.put('/admin/users/:id/role', async (req, res) => {
  const { role, confirm_email } = roleSchema.parse(req.body);
  await setUserRole(actor(req), req.params.id, role, confirm_email);
  res.json(await getUserDetail(req.params.id));
});

adminUsersRouter.get('/admin/users/:id/audit', async (req, res) => {
  await assertUserExists(req.params.id);
  res.json(await listUserAudit(req.params.id, paginationSchema.parse(req.query)));
});

adminUsersRouter.get('/admin/groups', async (_req, res) => {
  res.json(await listGroups());
});

adminUsersRouter.post('/admin/groups', async (req, res) => {
  res.status(201).json(await createGroup(actor(req), groupInputSchema.parse(req.body)));
});

adminUsersRouter.get('/admin/groups/audit', async (req, res) => {
  res.json(await listGroupAudit(paginationSchema.parse(req.query)));
});

adminUsersRouter.put('/admin/groups/:id', async (req, res) => {
  res.json(await updateGroup(actor(req), req.params.id, groupInputSchema.parse(req.body)));
});

adminUsersRouter.put('/admin/groups/:id/default', async (req, res) => {
  res.json(await setDefaultGroup(actor(req), req.params.id));
});

adminUsersRouter.delete('/admin/groups/:id', async (req, res) => {
  const { move_to_group_id } = deleteGroupSchema.parse(req.body ?? {});
  await deleteGroup(actor(req), req.params.id, move_to_group_id || null);
  res.status(204).end();
});
