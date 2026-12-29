import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { qk } from '@/shared/api/query-keys';
import { showApiError } from '@/shared/api/api-error';
import { useSession } from '@/features/auth';
import { usersApi, type PrivacySettings, type UpdatePrivacySettingsRequest } from './users-api';

export function usePrivacySettings() {
  const accessToken = useSession((s) => s.accessToken);

  return useQuery({
    queryKey: qk.users.privacy,
    queryFn: usersApi.getPrivacySettings,
    enabled: Boolean(accessToken),
    staleTime: 60_000,
  });
}

export function useUpdatePrivacySettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdatePrivacySettingsRequest) => usersApi.updatePrivacySettings(data),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: qk.users.privacy });
      const prev = queryClient.getQueryData<PrivacySettings>(qk.users.privacy);
      if (prev) {
        queryClient.setQueryData<PrivacySettings>(qk.users.privacy, {
          ...prev,
          ...patch,
          updatedAt: new Date().toISOString(),
        });
      }
      return { prev };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.users.privacy, updated);
      toast.success('Privacy settings updated');
    },
    onError: (err, _patch, context) => {
      if (context?.prev) {
        queryClient.setQueryData(qk.users.privacy, context.prev);
      }
      showApiError(err, 'Failed to update privacy settings');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.users.privacy });
    },
  });
}
