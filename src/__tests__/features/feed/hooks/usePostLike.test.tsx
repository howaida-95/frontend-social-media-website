import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/context/AuthProvider';
import type { AuthContextValue } from '@/features/auth/types/auth.types';
import { mockUser } from '@/__tests__/fixtures/auth';
import { feedService } from '@/features/feed/api/feed.service';
import { feedQueryKey } from '@/features/feed/hooks/useFeed';
import { usePostLike } from '@/features/feed/hooks/usePostLike';
import type { FeedPost, FeedResponse } from '@/features/feed/types/feed.types';

vi.mock('@/features/feed/api/feed.service', () => ({
  feedService: {
    likePost: vi.fn(),
    unlikePost: vi.fn(),
  },
}));

const authValue: AuthContextValue = {
  user: mockUser,
  isAuthenticated: true,
  isLoading: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  startGoogleLogin: vi.fn(),
  clearSession: vi.fn(),
};

const post: FeedPost = {
  id: 21,
  content: 'Feed post',
  createdAt: '2026-01-01T00:00:00.000Z',
  user: {
    id: mockUser.id,
    username: mockUser.username,
    firstName: mockUser.firstName,
    lastName: mockUser.lastName,
    avatar: null,
  },
  postImages: [],
  likeCount: 2,
  commentCount: 0,
  likedByMe: false,
};

const createWrapper = (client: QueryClient) =>
  ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );

const seedFeed = (client: QueryClient) => {
  const data: InfiniteData<FeedResponse> = {
    pages: [
      {
        data: [post],
        pagination: { nextCursor: null, hasMore: false },
      },
    ],
    pageParams: [null],
  };
  client.setQueryData(feedQueryKey(mockUser.id), data);
};

describe('usePostLike', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates the cached post optimistically and keeps the result after success', async () => {
    vi.mocked(feedService.likePost).mockResolvedValue({
      id: 1,
      userId: mockUser.id,
      postId: post.id,
      createdAt: post.createdAt,
      updatedAt: post.createdAt,
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    seedFeed(client);
    const { result } = renderHook(() => usePostLike(), {
      wrapper: createWrapper(client),
    });

    act(() => result.current.toggleLike(post));

    await waitFor(() => {
      const cachedPost = client.getQueryData<InfiniteData<FeedResponse>>(
        feedQueryKey(mockUser.id),
      )?.pages[0].data[0];
      expect(cachedPost).toMatchObject({ likedByMe: true, likeCount: 3 });
      expect(feedService.likePost).toHaveBeenCalledWith(post.id);
    });
  });

  it('restores the original like state when the request fails', async () => {
    vi.mocked(feedService.likePost).mockRejectedValue(new Error('Request failed'));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    seedFeed(client);
    const { result } = renderHook(() => usePostLike(), {
      wrapper: createWrapper(client),
    });

    act(() => result.current.toggleLike(post));

    await waitFor(() => {
      const cachedPost = client.getQueryData<InfiniteData<FeedResponse>>(
        feedQueryKey(mockUser.id),
      )?.pages[0].data[0];
      expect(cachedPost).toMatchObject({ likedByMe: false, likeCount: 2 });
      expect(result.current.error?.message).toBe('Request failed');
    });
  });
});
