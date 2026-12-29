import type { ReactNode } from 'react';
import { Eye, PhoneCall, CheckCheck, Lock, Radio, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import {
  usePrivacySettings,
  useUpdatePrivacySettings,
  type PrivacyVisibility,
} from '@/features/users';
import { Skeleton } from '@/shared/ui/skeleton';

const VISIBILITY_OPTIONS: Array<{ value: PrivacyVisibility; label: string; hint: string }> = [
  { value: 'EVERYONE', label: 'Everyone', hint: 'Visible to all users' },
  { value: 'CONTACTS', label: 'Contacts', hint: 'Visible to your contacts only' },
  { value: 'NOBODY', label: 'Nobody', hint: 'Hidden from everyone' },
];

export const PrivacyPage = () => {
  const { data: settings, isLoading, isError, refetch } = usePrivacySettings();
  const updatePrivacy = useUpdatePrivacySettings();

  const updatedLabel = (() => {
    if (!settings?.updatedAt) return null;
    try {
      const date = new Date(settings.updatedAt);
      if (Number.isNaN(date.getTime())) return null;
      return `Updated ${formatDistanceToNow(date, { addSuffix: true })}`;
    } catch {
      return null;
    }
  })();

  return (
    <div className="max-w-3xl w-full mx-auto p-4 sm:p-6 md:p-8 overflow-y-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary mb-2.5">
            <Lock className="w-3.5 h-3.5" />
            <span>Account Privacy</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Privacy Controls
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Control who can see your activity, read receipts, and reach you via calls.
          </p>
        </div>

        {updatedLabel && (
          <span className="text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full self-start sm:self-auto">
            {updatedLabel}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-card rounded-2xl border border-border p-5 space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-64" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : isError || !settings ? (
        <div className="bg-card rounded-2xl border border-border p-6 text-center space-y-3">
          <p className="text-sm font-medium text-destructive">Could not load privacy settings.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <VisibilityCard
            icon={<Eye className="w-5 h-5" />}
            title="Last Seen Visibility"
            description="Choose who can see when you were last active."
            value={settings.lastSeenVisibility}
            disabled={updatePrivacy.isPending}
            onChange={(lastSeenVisibility) => updatePrivacy.mutate({ lastSeenVisibility })}
          />

          <VisibilityCard
            icon={<Radio className="w-5 h-5" />}
            title="Online Status Visibility"
            description="Choose who sees your real-time online indicator dot."
            value={settings.onlineStatusVisibility}
            disabled={updatePrivacy.isPending}
            onChange={(onlineStatusVisibility) => updatePrivacy.mutate({ onlineStatusVisibility })}
          />

          <VisibilityCard
            icon={<PhoneCall className="w-5 h-5" />}
            title="Who Can Call Me"
            description="Restrict incoming voice and video calls on LeoChat."
            value={settings.callPermission}
            disabled={updatePrivacy.isPending}
            onChange={(callPermission) => updatePrivacy.mutate({ callPermission })}
          />

          {/* Read Receipts Switch Card */}
          <section className="bg-card rounded-2xl border border-border p-5 sm:p-6 shadow-xs flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <CheckCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">Read Receipts</h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  When turned off, others will not receive read confirmations when you view their
                  messages.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.readReceiptsEnabled}
              aria-label="Toggle read receipts"
              disabled={updatePrivacy.isPending}
              onClick={() =>
                updatePrivacy.mutate({ readReceiptsEnabled: !settings.readReceiptsEnabled })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                settings.readReceiptsEnabled ? 'bg-primary' : 'bg-muted-foreground/30'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ${
                  settings.readReceiptsEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </section>

          {updatePrivacy.isPending && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              <span>Saving privacy preference…</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface VisibilityCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  value: PrivacyVisibility;
  disabled?: boolean;
  onChange: (next: PrivacyVisibility) => void;
}

function VisibilityCard({
  icon,
  title,
  description,
  value,
  disabled,
  onChange,
}: VisibilityCardProps) {
  return (
    <section className="bg-card rounded-2xl border border-border p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{description}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {VISIBILITY_OPTIONS.map((option) => {
          const isSelected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => {
                if (!isSelected) onChange(option.value);
              }}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/30 shadow-xs'
                  : 'border-border/80 bg-background/50 text-muted-foreground hover:bg-muted/60 hover:text-foreground'
              }`}
            >
              <div className="text-xs font-semibold text-foreground">{option.label}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{option.hint}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
