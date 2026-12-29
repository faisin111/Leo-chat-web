import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { qk } from '@/shared/api/query-keys';
import { showApiError } from '@/shared/api/api-error';
import { useSession } from '@/features/auth';
import { usersApi } from './users-api';

export function useBlockedUsers() {
  const accessToken = useSession((s) => s.accessToken);

  return useQuery({
    queryKey: qk.users.blocks,
    queryFn: usersApi.getBlockedUsers,
    enabled: Boolean(accessToken),
    staleTime: 30_000,
  });
}

export function useBlockUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => usersApi.blockUser(userId),
    onSuccess: (res, userId) => {
      queryClient.setQueryData<string[]>(qk.users.blocks, (old = []) =>
        old.includes(userId) ? old : [userId, ...old],
      );
      toast.success(res.message || 'User blocked');
    },
    onError: (err) => showApiError(err, 'Unable to block user'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.users.blocks });
    },
  });
}

export function useUnblockUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => usersApi.unblockUser(userId),
    onSuccess: (res, userId) => {
      queryClient.setQueryData<string[]>(qk.users.blocks, (old = []) =>
        old.filter((id) => id !== userId),
      );
      toast.success(res.message || 'User unblocked');
    },
    onError: (err) => showApiError(err, 'Unable to unblock user'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.users.blocks });
    },
  });
}
