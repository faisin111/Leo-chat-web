import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PrivacyPage } from './PrivacyPage';
import { usersApi } from '@/features/users';
import { useSession } from '@/features/auth';

describe('PrivacyPage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    useSession.setState({ accessToken: 'test-token' });
    vi.restoreAllMocks();
  });

  it('renders privacy controls and updates settings on selection', async () => {
    vi.spyOn(usersApi, 'getPrivacySettings').mockResolvedValue({
      lastSeenVisibility: 'EVERYONE',
      onlineStatusVisibility: 'EVERYONE',
      readReceiptsEnabled: true,
      callPermission: 'EVERYONE',
      updatedAt: '2026-12-29T10:00:00Z',
    });
    const updateSpy = vi.spyOn(usersApi, 'updatePrivacySettings').mockResolvedValue({
      lastSeenVisibility: 'EVERYONE',
      onlineStatusVisibility: 'EVERYONE',
      readReceiptsEnabled: false,
      callPermission: 'NOBODY',
      updatedAt: '2026-12-29T10:01:00Z',
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PrivacyPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Privacy Controls')).toBeInTheDocument();

    const toggle = await screen.findByRole('switch', { name: 'Toggle read receipts' });
    fireEvent.click(toggle);
    await waitFor(() => expect(updateSpy).toHaveBeenCalledWith({ readReceiptsEnabled: false }));

    const nobodyButtons = screen.getAllByRole('button', { name: /Nobody/i });
    fireEvent.click(nobodyButtons[2]!);
    await waitFor(() => expect(updateSpy).toHaveBeenCalledWith({ callPermission: 'NOBODY' }));
  });
});
