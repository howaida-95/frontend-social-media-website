import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { InfiniteData } from '@tanstack/react-query';
import { usePostLike } from '@/features/feed/hooks/usePostLike';
import { feedQueryKey } from '@/features/feed/hooks/useFeed';
import { feedService } from '@/features/feed/api/feed.service';
import { useAuth } from '@/features/auth/hooks/useAuth';
import type { FeedPost, FeedResponse } from '@/features/feed/types/feed.types';
import {
  createTestQueryClient,
  createWrapper,
  deferred,
  makePage,
  makePost,
} from '../test-utils';

// EDGES: the network and who is logged in.
// NOT mocked: React Query's cache and the hook's own optimistic/rollback logic.
vi.mock('@/features/feed/api/feed.service', () => ({
  feedService: { likePost: vi.fn(), unlikePost: vi.fn() },
}));
vi.mock('@/features/auth/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const mockedLike = vi.mocked(feedService.likePost);
const mockedUnlike = vi.mocked(feedService.unlikePost);
const USER_ID = 1;
const KEY = feedQueryKey(USER_ID);

/** Put posts into the cache exactly the way useFeed would store them. */
function setup(posts: FeedPost[]) {
  vi.mocked(useAuth).mockReturnValue({
    user: { id: USER_ID },
    isLoading: false,
  } as ReturnType<typeof useAuth>);

  const queryClient = createTestQueryClient();
  queryClient.setQueryData<InfiniteData<FeedResponse>>(KEY, {
    pages: [makePage(posts)],
    pageParams: [null],
  });

  const hook = renderHook(() => usePostLike(), {
    wrapper: createWrapper(queryClient),
  });

  const getPost = (id: number) =>
    queryClient
      .getQueryData<InfiniteData<FeedResponse>>(KEY)
      ?.pages.flatMap((p) => p.data)
      .find((p) => p.id === id);

  return { queryClient, getPost, ...hook };
}

describe('usePostLike', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('which API gets called', () => {
    it('calls likePost when the post is not liked yet', async () => {
      mockedLike.mockResolvedValue({} as never);
      const post = makePost({ id: 5, likedByMe: false });
      const { result } = setup([post]);

      act(() => result.current.toggleLike(post));

      await waitFor(() => expect(mockedLike).toHaveBeenCalledWith(5));
      expect(mockedUnlike).not.toHaveBeenCalled();
    });

    it('calls unlikePost when the post is already liked', async () => {
      mockedUnlike.mockResolvedValue({ unliked: true });
      const post = makePost({ id: 5, likedByMe: true, likeCount: 3 });
      const { result } = setup([post]);

      act(() => result.current.toggleLike(post));

      await waitFor(() => expect(mockedUnlike).toHaveBeenCalledWith(5));
      expect(mockedLike).not.toHaveBeenCalled();
    });
  });

  describe('optimistic update', () => {
    it('updates the cache immediately, BEFORE the server answers', async () => {
      const request = deferred<never>();
      mockedLike.mockReturnValue(request.promise);
      const post = makePost({ id: 5, likedByMe: false, likeCount: 2 });
      const { result, getPost } = setup([post]);

      act(() => result.current.toggleLike(post));

      // server has NOT replied yet, but the UI data already changed
      await waitFor(() => expect(getPost(5)?.likedByMe).toBe(true));
      expect(getPost(5)?.likeCount).toBe(3);

      request.resolve({} as never);
      await waitFor(() => expect(result.current.isPending).toBe(false));
    });

    it('decrements the count when unliking', async () => {
      const request = deferred<{ unliked: boolean }>();
      mockedUnlike.mockReturnValue(request.promise);
      const post = makePost({ id: 5, likedByMe: true, likeCount: 4 });
      const { result, getPost } = setup([post]);

      act(() => result.current.toggleLike(post));

      await waitFor(() => expect(getPost(5)?.likedByMe).toBe(false));
      expect(getPost(5)?.likeCount).toBe(3);

      request.resolve({ unliked: true });
      await waitFor(() => expect(result.current.isPending).toBe(false));
    });

    it('never lets likeCount go below zero', async () => {
      const request = deferred<{ unliked: boolean }>();
      mockedUnlike.mockReturnValue(request.promise);
      // inconsistent data: liked by me, but the count says 0
      const post = makePost({ id: 5, likedByMe: true, likeCount: 0 });
      const { result, getPost } = setup([post]);

      act(() => result.current.toggleLike(post));

      await waitFor(() => expect(getPost(5)?.likedByMe).toBe(false));
      expect(getPost(5)?.likeCount).toBe(0);

      request.resolve({ unliked: true });
      await waitFor(() => expect(result.current.isPending).toBe(false));
    });

    it('only changes the targeted post', async () => {
      const request = deferred<never>();
      mockedLike.mockReturnValue(request.promise);
      const target = makePost({ id: 1, likeCount: 0 });
      const other = makePost({ id: 2, likeCount: 7, likedByMe: true });
      const { result, getPost } = setup([target, other]);

      act(() => result.current.toggleLike(target));

      await waitFor(() => expect(getPost(1)?.likedByMe).toBe(true));
      expect(getPost(2)).toEqual(other);

      request.resolve({} as never);
      await waitFor(() => expect(result.current.isPending).toBe(false));
    });
  });

  describe('when the server fails', () => {
    it('rolls a failed LIKE back to the original values', async () => {
      mockedLike.mockRejectedValue(new Error('500'));
      const post = makePost({ id: 5, likedByMe: false, likeCount: 2 });
      const { result, getPost } = setup([post]);

      act(() => result.current.toggleLike(post));

      await waitFor(() => expect(result.current.error).toBeTruthy());
      expect(getPost(5)?.likedByMe).toBe(false);
      expect(getPost(5)?.likeCount).toBe(2);
    });

    it('rolls a failed UNLIKE back to the original values', async () => {
      mockedUnlike.mockRejectedValue(new Error('500'));
      const post = makePost({ id: 5, likedByMe: true, likeCount: 4 });
      const { result, getPost } = setup([post]);

      act(() => result.current.toggleLike(post));

      await waitFor(() => expect(result.current.error).toBeTruthy());
      expect(getPost(5)?.likedByMe).toBe(true);
      expect(getPost(5)?.likeCount).toBe(4);
    });

    it('exposes the error message', async () => {
      mockedLike.mockRejectedValue(new Error('Server exploded'));
      const post = makePost({ id: 5 });
      const { result } = setup([post]);

      act(() => result.current.toggleLike(post));

      await waitFor(() =>
        expect(result.current.error?.message).toBe('Server exploded'),
      );
    });
  });

  describe('double clicks', () => {
    it('ignores a second click while the first request is still pending', async () => {
      const request = deferred<never>();
      mockedLike.mockReturnValue(request.promise);
      const post = makePost({ id: 5 });
      const { result } = setup([post]);

      act(() => result.current.toggleLike(post));
      await waitFor(() => expect(result.current.isPending).toBe(true));

      // second click. The request starts asynchronously (after onMutate),
      // so give it a moment to start before checking it did NOT happen.
      await act(async () => {
        result.current.toggleLike(post);
        await new Promise((resolve) => setTimeout(resolve, 20));
      });

      expect(mockedLike).toHaveBeenCalledTimes(1);

      request.resolve({} as never);
      await waitFor(() => expect(result.current.isPending).toBe(false));
    });

    it('allows a new click once the previous request has finished', async () => {
      mockedLike.mockResolvedValue({} as never);
      mockedUnlike.mockResolvedValue({ unliked: true });
      const post = makePost({ id: 5, likedByMe: false });
      const { result } = setup([post]);

      act(() => result.current.toggleLike(post));
      await waitFor(() => expect(mockedLike).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(result.current.isPending).toBe(false));

      act(() => result.current.toggleLike({ ...post, likedByMe: true }));

      await waitFor(() => expect(mockedUnlike).toHaveBeenCalledTimes(1));
    });
  });

  describe('edge cases', () => {
    it('does not crash when the feed is not in the cache', async () => {
      vi.mocked(useAuth).mockReturnValue({
        user: { id: USER_ID },
        isLoading: false,
      } as ReturnType<typeof useAuth>);
      mockedLike.mockResolvedValue({} as never);
      const queryClient = createTestQueryClient(); // empty cache
      const { result } = renderHook(() => usePostLike(), {
        wrapper: createWrapper(queryClient),
      });

      act(() => result.current.toggleLike(makePost({ id: 5 })));

      await waitFor(() => expect(mockedLike).toHaveBeenCalledWith(5));
      expect(queryClient.getQueryData(KEY)).toBeUndefined();
    });
  });
});
