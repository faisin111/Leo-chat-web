import { Check, CheckCheck, Clock, Loader2, X } from 'lucide-react';
import { format } from 'date-fns';
import { useMessageDeliveryStatus, type MessageDeliveryStatus } from '@/features/chat';
import { useUserById } from '@/features/users';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';

interface MessageDeliveryModalProps {
  messageId: string | null;
  onClose: () => void;
}

function formatTs(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return format(d, 'MMM d, h:mm a');
  } catch {
    return '—';
  }
}

export function MessageDeliveryModal({ messageId, onClose }: MessageDeliveryModalProps) {
  const {
    data: deliveries = [],
    isLoading,
    isError,
    refetch,
  } = useMessageDeliveryStatus(messageId);

  if (!messageId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card text-card-foreground rounded-3xl max-w-md w-full border border-border shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h3 className="text-base font-bold text-foreground">Message Delivery</h3>
            <p className="text-xs text-muted-foreground">
              Per-recipient sent, delivered & read status
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="rounded-full h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-label="Close delivery modal"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-3">
          {isLoading ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 p-3 rounded-2xl border border-border"
                >
                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="text-center py-6 space-y-2">
              <p className="text-sm text-destructive">Unable to load delivery status.</p>
              <Button variant="outline" size="sm" onClick={() => refetch()} className="rounded-xl">
                Retry
              </Button>
            </div>
          ) : deliveries.length === 0 ? (
            <div className="text-center py-6 text-xs text-muted-foreground">
              No delivery receipts recorded for this message yet.
            </div>
          ) : (
            deliveries.map((entry) => <DeliveryRow key={entry.userId} entry={entry} />)
          )}
        </div>

        <div className="px-5 py-3 border-t border-border bg-muted/20 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="rounded-xl"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

function DeliveryRow({ entry }: { entry: MessageDeliveryStatus }) {
  const { data: user, isLoading } = useUserById(entry.userId);
  const name = user?.displayName || user?.username || `User ${entry.userId.slice(0, 8)}`;
  const initials = name.slice(0, 2).toUpperCase();

  const badge =
    entry.state === 'READ' ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/15 text-primary border border-primary/25">
        <CheckCheck className="w-3 h-3" />
        Read
      </span>
    ) : entry.state === 'DELIVERED' ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
        <CheckCheck className="w-3 h-3" />
        Delivered
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-muted-foreground border border-border">
        <Check className="w-3 h-3" />
        Sent
      </span>
    );

  return (
    <div className="p-3 rounded-2xl border border-border/80 bg-background/50 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar
            src={user?.profilePictureUrl}
            alt={name}
            fallback={isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : initials}
            className="w-9 h-9 text-xs font-bold shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground truncate">{name}</p>
            {user?.username && (
              <p className="text-[11px] text-muted-foreground truncate">@{user.username}</p>
            )}
          </div>
        </div>
        {badge}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50 text-[10px] text-muted-foreground">
        <div>
          <span className="block uppercase tracking-wider opacity-75">Sent</span>
          <span className="font-medium text-foreground">{formatTs(entry.sentAt)}</span>
        </div>
        <div>
          <span className="block uppercase tracking-wider opacity-75">Delivered</span>
          <span className="font-medium text-foreground">{formatTs(entry.deliveredAt)}</span>
        </div>
        <div>
          <span className="block uppercase tracking-wider opacity-75">Read</span>
          <span className="font-medium text-foreground flex items-center gap-1">
            {entry.readAt ? formatTs(entry.readAt) : <Clock className="w-2.5 h-2.5 opacity-60" />}
          </span>
        </div>
      </div>
    </div>
  );
}
