import { describe, it, expect, vi, beforeEach } from 'vitest';
import { http } from '@/shared/api/http-client';
import { usersApi } from './users-api';

describe('usersApi privacy & blocking', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches and updates privacy settings', async () => {
    const getSpy = vi.spyOn(http, 'get').mockResolvedValueOnce({
      data: {
        lastSeenVisibility: 'EVERYONE',
        onlineStatusVisibility: 'CONTACTS',
        readReceiptsEnabled: true,
        callPermission: 'EVERYONE',
        updatedAt: '2026-12-29T10:00:00Z',
      },
    });
    const patchSpy = vi.spyOn(http, 'patch').mockResolvedValueOnce({
      data: {
        lastSeenVisibility: 'NOBODY',
        onlineStatusVisibility: 'CONTACTS',
        readReceiptsEnabled: false,
        callPermission: 'CONTACTS',
        updatedAt: '2026-12-29T10:05:00Z',
      },
    });

    const current = await usersApi.getPrivacySettings();
    const updated = await usersApi.updatePrivacySettings({
      lastSeenVisibility: 'NOBODY',
      readReceiptsEnabled: false,
      callPermission: 'CONTACTS',
    });

    expect(getSpy).toHaveBeenCalledWith('/users/me/privacy');
    expect(current.onlineStatusVisibility).toBe('CONTACTS');
    expect(patchSpy).toHaveBeenCalledWith('/users/me/privacy', {
      lastSeenVisibility: 'NOBODY',
      readReceiptsEnabled: false,
      callPermission: 'CONTACTS',
    });
    expect(updated.readReceiptsEnabled).toBe(false);
  });

  it('lists, blocks, and unblocks users', async () => {
    const getSpy = vi.spyOn(http, 'get').mockResolvedValueOnce({ data: ['u-1', 'u-2'] });
    const postSpy = vi
      .spyOn(http, 'post')
      .mockResolvedValueOnce({ data: { message: 'User blocked successfully' } });
    const deleteSpy = vi
      .spyOn(http, 'delete')
      .mockResolvedValueOnce({ data: { message: 'User unblocked successfully' } });

    const list = await usersApi.getBlockedUsers();
    const blocked = await usersApi.blockUser('u-3');
    const unblocked = await usersApi.unblockUser('u-1');

    expect(getSpy).toHaveBeenCalledWith('/users/blocked');
    expect(list).toEqual(['u-1', 'u-2']);
    expect(postSpy).toHaveBeenCalledWith('/users/u-3/block');
    expect(blocked.message).toBe('User blocked successfully');
    expect(deleteSpy).toHaveBeenCalledWith('/users/u-1/block');
    expect(unblocked.message).toBe('User unblocked successfully');
  });
});
