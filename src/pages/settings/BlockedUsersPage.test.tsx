import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BlockedUsersPage } from './BlockedUsersPage';
import { usersApi } from '@/features/users';
import { useSession } from '@/features/auth';

describe('BlockedUsersPage', () => {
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

  it('lists blocked users and allows unblocking directly', async () => {
    vi.spyOn(usersApi, 'getBlockedUsers').mockResolvedValue(['user-blocked-1']);
    vi.spyOn(usersApi, 'getUserById').mockResolvedValue({
      id: 'user-blocked-1',
      username: 'spammer',
      displayName: 'Spam User',
    });
    const unblockSpy = vi
      .spyOn(usersApi, 'unblockUser')
      .mockResolvedValue({ message: 'User unblocked successfully' });

    render(
      <QueryClientProvider client={queryClient}>
        <BlockedUsersPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Spam User')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Unblock/i }));
    await waitFor(() => expect(unblockSpy).toHaveBeenCalledWith('user-blocked-1'));
  });
});
