import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/__tests__/mocks/server';
import { TEST_API_BASE_URL } from '@/__tests__/constants';
import { createTestQueryClient, createWrapper } from '@/features/feed/test-utils';
import ConnectionsScreen from '@/features/connections/components/ConnectionsScreen';

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 1 }, isLoading: false }),
}));

describe('Connections page', () => {
  let hasPendingRequest: boolean;

  beforeEach(() => {
    hasPendingRequest = true;
    server.use(
      http.get(`${TEST_API_BASE_URL}/connections/summary`, () =>
        HttpResponse.json({
          success: true,
          data: {
            followers: 2,
            following: 2,
            pending: Number(hasPendingRequest),
            connections: 1,
          },
        }),
      ),
      http.get(`${TEST_API_BASE_URL}/connections`, ({ request }) => {
        const type = new URL(request.url).searchParams.get('type');
        const data =
          type === 'pending' && hasPendingRequest
            ? [
                {
                  id: 2,
                  firstName: 'Alexa',
                  lastName: 'James',
                  username: 'alexa_james',
                  avatar: null,
                  bio: 'Dreamer and learner',
                  location: 'New York, NY',
                  isPrivate: false,
                  followerCount: 2,
                  followStatus: 'none',
                  followsYou: false,
                  isConnected: false,
                },
              ]
            : [];
        return HttpResponse.json({
          success: true,
          data,
          pagination: {
            total: data.length,
            hasMore: false,
            nextOffset: null,
          },
        });
      }),
      http.post(
        `${TEST_API_BASE_URL}/connections/requests/2/accept`,
        () => {
          hasPendingRequest = false;
          return HttpResponse.json({ success: true });
        },
      ),
    );
  });

  it('accepts a pending follow request and updates the empty state', async () => {
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter>
        <ConnectionsScreen />
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    fireEvent.click(await screen.findByRole('tab', { name: /Pending/ }));
    expect(await screen.findByText('Alexa James')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: "Accept Alexa James's follow request" }),
    );
    expect(await screen.findByText('No pending requests')).toBeInTheDocument();
  });
});
