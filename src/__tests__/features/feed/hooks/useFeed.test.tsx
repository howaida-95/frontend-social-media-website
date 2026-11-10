import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/context/AuthProvider';
import type { AuthContextValue } from '@/features/auth/types/auth.types';
import { mockUser } from '@/__tests__/fixtures/auth';
import { feedService } from '@/features/feed/api/feed.service';
import type { FeedPost, FeedResponse } from '@/features/feed/types/feed.types';
import { useFeed } from '@/features/feed/hooks/useFeed';

vi.mock('@/features/feed/api/feed.service', () => ({
  feedService: {
    getFeed: vi.fn(),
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

const makePost = (id: number): FeedPost => ({
  id,
  content: `Post ${id}`,
  createdAt: '2026-01-01T00:00:00.000Z',
  user: {
    id: mockUser.id,
    username: mockUser.username,
    firstName: mockUser.firstName,
    lastName: mockUser.lastName,
    avatar: null,
  },
  postImages: [],
  likeCount: 0,
  commentCount: 0,
  likedByMe: false,
});

const makePage = (
  posts: FeedPost[],
  nextCursor: string | null,
  hasMore: boolean,
): FeedResponse => ({
  data: posts,
  pagination: { nextCursor, hasMore },
});

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );
};

describe('useFeed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes the opaque cursor and appends later pages in backend order without duplicates', async () => {
    vi.mocked(feedService.getFeed)
      .mockResolvedValueOnce(makePage([makePost(1), makePost(2)], 'opaque-token', true))
      .mockResolvedValueOnce(
        makePage([makePost(2), makePost(3)], null, false),
      );

    const { result } = renderHook(() => useFeed(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.posts.map((post) => post.id)).toEqual([1, 2]);
    });

    await act(() => result.current.loadMore());

    await waitFor(() => {
      expect(result.current.posts.map((post) => post.id)).toEqual([1, 2, 3]);
    });
    expect(result.current.hasMore).toBe(false);
    expect(feedService.getFeed).toHaveBeenNthCalledWith(1, { cursor: null });
    expect(feedService.getFeed).toHaveBeenNthCalledWith(2, {
      cursor: 'opaque-token',
    });
  });

  it('prevents concurrent load-more requests and keeps existing posts after a page failure', async () => {
    let rejectNextPage: ((error: Error) => void) | undefined;
    vi.mocked(feedService.getFeed)
      .mockResolvedValueOnce(makePage([makePost(1)], 'next-cursor', true))
      .mockImplementationOnce(
        () =>
          new Promise<FeedResponse>((_resolve, reject) => {
            rejectNextPage = reject;
          }),
      )
      .mockResolvedValueOnce(makePage([makePost(2)], null, false));

    const { result } = renderHook(() => useFeed(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.posts.map((post) => post.id)).toEqual([1]);
    });

    await act(async () => {
      const firstRequest = result.current.loadMore();
      const duplicateRequest = result.current.loadMore();
      await Promise.resolve();
      expect(feedService.getFeed).toHaveBeenCalledTimes(2);
      rejectNextPage?.(new Error('Page unavailable'));
      await Promise.all([firstRequest, duplicateRequest]);
    });

    expect(result.current.posts.map((post) => post.id)).toEqual([1]);
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    await act(() => result.current.loadMore());

    await waitFor(() => {
      expect(result.current.posts.map((post) => post.id)).toEqual([1, 2]);
    });
  });
});
