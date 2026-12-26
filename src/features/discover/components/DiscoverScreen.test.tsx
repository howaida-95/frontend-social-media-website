import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/__tests__/mocks/server';
import { TEST_API_BASE_URL } from '@/__tests__/constants';
import { createTestQueryClient, createWrapper } from '@/features/feed/test-utils';
import DiscoverScreen from '@/features/discover/components/DiscoverScreen';

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 1 }, isLoading: false }),
}));

describe('Discover page', () => {
  let followStatus: 'none' | 'accepted' | 'pending';
  let isPrivate: boolean;

  beforeEach(() => {
    followStatus = 'none';
    isPrivate = false;
    server.use(
      http.get(`${TEST_API_BASE_URL}/discover`, () =>
        HttpResponse.json({
          success: true,
          data: [
            {
              id: 2,
              firstName: 'Richard',
              lastName: 'Hendricks',
              username: 'richard',
              avatar: null,
              bio: 'Dreamer and learner',
              location: 'New York, NY',
              isPrivate,
              followerCount: 2,
              followStatus,
              followsYou: false,
              isConnected: false,
            },
          ],
          pagination: { total: 1, hasMore: false, nextOffset: null },
        }),
      ),
      http.post(`${TEST_API_BASE_URL}/connections/2/follow`, () => {
        followStatus = isPrivate ? 'pending' : 'accepted';
        return HttpResponse.json({
          success: true,
          data: { status: followStatus },
        });
      }),
      http.delete(`${TEST_API_BASE_URL}/connections/2/follow`, () => {
        followStatus = 'none';
        return HttpResponse.json({ success: true });
      }),
    );
  });

  it('shows discover profiles and follows a public account', async () => {
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter>
        <DiscoverScreen />
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(await screen.findByText('Richard Hendricks')).toBeInTheDocument();
    expect(screen.getByText('New York, NY')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Follow' }));
    expect(
      await screen.findByRole('button', { name: 'Following' }),
    ).toBeInTheDocument();
  });

  it('creates and cancels a follow request for a private account', async () => {
    isPrivate = true;
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter>
        <DiscoverScreen />
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(await screen.findByText('Private account')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Follow' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Requested' }));
    expect(await screen.findByRole('button', { name: 'Follow' })).toBeInTheDocument();
  });
});
