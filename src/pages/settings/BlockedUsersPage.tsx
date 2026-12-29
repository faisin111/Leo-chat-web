import { Loader2, ShieldOff, UserCheck } from 'lucide-react';
import { useBlockedUsers, useUnblockUser, useUserById } from '@/features/users';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';

export const BlockedUsersPage = () => {
  const { data: blockedIds = [], isLoading, isError, refetch } = useBlockedUsers();
  const unblockUser = useUnblockUser();

  return (
    <div className="max-w-3xl w-full mx-auto p-4 sm:p-6 md:p-8 overflow-y-auto space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mb-2">
          Blocked Users
        </h1>
        <p className="text-sm text-muted-foreground">
          Blocked users cannot call you or interact with you until unblocked.
        </p>
      </div>

      <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="divide-y divide-border">
            {[0, 1].map((i) => (
              <div key={i} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Skeleton className="w-10 h-10 rounded-xl" />
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-8 w-20 rounded-xl" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="p-6 flex items-center justify-between gap-4">
            <p className="text-sm text-destructive">Could not load blocked users.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="rounded-xl">
              Retry
            </Button>
          </div>
        ) : blockedIds.length === 0 ? (
          <div className="p-10 flex flex-col items-center text-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground mb-1">
              <ShieldOff className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">You haven&apos;t blocked anyone</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Users you block from a direct conversation will appear here so you can unblock them
              anytime.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {blockedIds.map((userId) => (
              <BlockedUserRow
                key={userId}
                userId={userId}
                isUnblocking={unblockUser.isPending && unblockUser.variables === userId}
                onUnblock={() => unblockUser.mutate(userId)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

function BlockedUserRow({
  userId,
  isUnblocking,
  onUnblock,
}: {
  userId: string;
  isUnblocking: boolean;
  onUnblock: () => void;
}) {
  const { data: user, isLoading } = useUserById(userId);
  const name = user?.displayName || user?.username || `User ${userId.slice(0, 8)}`;
  const initials = name.slice(0, 2).toUpperCase();

  return (
    <div className="p-4 flex items-center justify-between gap-4">
      <div className="flex items-center space-x-3.5 min-w-0">
        <Avatar
          src={user?.profilePictureUrl}
          alt={name}
          fallback={initials}
          className="w-10 h-10 rounded-xl shrink-0"
        />
        <div className="min-w-0">
          {isLoading ? (
            <Skeleton className="h-3.5 w-32 mb-1" />
          ) : (
            <h3 className="font-semibold text-sm text-foreground truncate">{name}</h3>
          )}
          <p className="text-xs text-muted-foreground truncate">
            {user?.username ? `@${user.username}` : userId}
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isUnblocking}
        onClick={onUnblock}
        className="rounded-xl shrink-0 text-xs cursor-pointer"
      >
        {isUnblocking ? (
          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
        ) : (
          <UserCheck className="w-3.5 h-3.5 mr-1.5 text-emerald-500" />
        )}
        Unblock
      </Button>
    </div>
  );
}
