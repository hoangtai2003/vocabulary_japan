import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminUsersApi } from '@/api/adminUsersApi';
import { queryKeys } from '@/api/queryKeys';
import type { AdminUsersQuery, GroupInput, UserStatus } from '@/types/adminUsers';
import type { UserRole } from '@/types/user';

/** GET /admin/users, giữ trang cũ trong lúc tải trang mới. */
export function useAdminUsers(params: AdminUsersQuery) {
  return useQuery({
    queryKey: queryKeys.admin.users.list(params),
    queryFn: ({ signal }) => adminUsersApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUser(userId: string) {
  return useQuery({
    queryKey: queryKeys.admin.users.detail(userId),
    queryFn: ({ signal }) => adminUsersApi.detail(userId, signal),
  });
}

/** Nhật ký của một người, hoặc nhật ký chung của các nhóm khi userId là null. */
export function useAudit(userId: string | null, page: number) {
  return useQuery({
    queryKey: userId === null ? queryKeys.admin.groups.audit(page) : queryKeys.admin.users.audit(userId, page),
    queryFn: ({ signal }) =>
      userId === null ? adminUsersApi.groupAudit(page, signal) : adminUsersApi.audit(userId, page, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePermissionGroups() {
  return useQuery({
    queryKey: queryKeys.admin.groups.list,
    queryFn: ({ signal }) => adminUsersApi.groups(signal),
  });
}

/**
 * Người dùng và nhóm liên quan chặt với nhau (số thành viên, tên nhóm, nhật ký), nên sau mỗi thay
 * đổi thì làm mới cả hai. Lỗi cũng làm mới: người hoặc nhóm có thể vừa bị admin khác đổi.
 */
function useRefreshUsersAndGroups() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.admin.users.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.admin.groups.all });
  };
}

export function useMoveUsers() {
  return useMutation({ mutationFn: adminUsersApi.move, onSettled: useRefreshUsersAndGroups() });
}

export function useSetUserStatus(userId: string) {
  return useMutation({
    mutationFn: (body: { status: UserStatus; reason?: string }) => adminUsersApi.setStatus(userId, body),
    onSettled: useRefreshUsersAndGroups(),
  });
}

export function useSetUserRole(userId: string) {
  return useMutation({
    mutationFn: (body: { role: UserRole; confirm_email?: string }) => adminUsersApi.setRole(userId, body),
    onSettled: useRefreshUsersAndGroups(),
  });
}

/** Thêm nhóm (id null) hoặc sửa nhóm. */
export function useSaveGroup() {
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: GroupInput }) =>
      id === null ? adminUsersApi.createGroup(input) : adminUsersApi.updateGroup(id, input),
    onSettled: useRefreshUsersAndGroups(),
  });
}

export function useSetDefaultGroup() {
  return useMutation({ mutationFn: adminUsersApi.setDefaultGroup, onSettled: useRefreshUsersAndGroups() });
}

export function useDeleteGroup() {
  return useMutation({
    mutationFn: ({ id, moveTo }: { id: string; moveTo: string | null }) => adminUsersApi.deleteGroup(id, moveTo),
    onSettled: useRefreshUsersAndGroups(),
  });
}
