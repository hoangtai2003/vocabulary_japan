import type {
  AdminUser,
  AdminUserDetail,
  AdminUsersQuery,
  AuditEntry,
  GroupInput,
  MoveUsersResponse,
  PermissionGroup,
  UserStatus,
} from '@/types/adminUsers';
import type { Paginated } from '@/types/api';
import type { UserRole } from '@/types/user';
import { apiClient } from './client';

const id = encodeURIComponent;

export const AUDIT_PAGE_SIZE = 20;

/** Quản trị người dùng và nhóm quyền (API_CONTRACT.md phụ lục L). */
export const adminUsersApi = {
  list: (query: AdminUsersQuery, signal?: AbortSignal) =>
    apiClient.get<Paginated<AdminUser>>('/admin/users', { ...query }, signal),

  detail: (userId: string, signal?: AbortSignal) =>
    apiClient.get<AdminUserDetail>(`/admin/users/${id(userId)}`, undefined, signal),

  audit: (userId: string, page: number, signal?: AbortSignal) =>
    apiClient.get<Paginated<AuditEntry>>(
      `/admin/users/${id(userId)}/audit`,
      { page, page_size: AUDIT_PAGE_SIZE },
      signal,
    ),

  move: (body: { user_ids: string[]; group_id: string }) =>
    apiClient.put<MoveUsersResponse>('/admin/users/group', body),

  setStatus: (userId: string, body: { status: UserStatus; reason?: string }) =>
    apiClient.put<AdminUserDetail>(`/admin/users/${id(userId)}/status`, body),

  setRole: (userId: string, body: { role: UserRole; confirm_email?: string }) =>
    apiClient.put<AdminUserDetail>(`/admin/users/${id(userId)}/role`, body),

  groups: (signal?: AbortSignal) => apiClient.get<PermissionGroup[]>('/admin/groups', undefined, signal),

  groupAudit: (page: number, signal?: AbortSignal) =>
    apiClient.get<Paginated<AuditEntry>>('/admin/groups/audit', { page, page_size: AUDIT_PAGE_SIZE }, signal),

  createGroup: (body: GroupInput) => apiClient.post<PermissionGroup>('/admin/groups', body),

  updateGroup: (groupId: string, body: GroupInput) =>
    apiClient.put<PermissionGroup>(`/admin/groups/${id(groupId)}`, body),

  setDefaultGroup: (groupId: string) => apiClient.put<PermissionGroup>(`/admin/groups/${id(groupId)}/default`),

  deleteGroup: (groupId: string, moveTo: string | null) =>
    apiClient.delete<void>(`/admin/groups/${id(groupId)}`, { move_to_group_id: moveTo }),
};
