import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useFeed } from '@/features/feed/hooks/useFeed';
import { feedService } from '@/features/feed/api/feed.service';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  createTestQueryClient,
  createWrapper,
  deferred,
  makePage,
  makePost,
} from '../test-utils';

// EDGES: the network (feedService) and who is logged in (useAuth).
vi.mock('@/features/feed/api/feed.service', () => ({
  feedService: { getFeed: vi.fn() },
}));
vi.mock('@/features/auth/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const mockedGetFeed = vi.mocked(feedService.getFeed);
const mockedUseAuth = vi.mocked(useAuth);

function loggedInAs(id: number | null, isLoading = false) {
  mockedUseAuth.mockReturnValue({
    user: id === null ? null : { id },
    isLoading,
  } as ReturnType<typeof useAuth>);
}

function renderFeed() {
  const queryClient = createTestQueryClient();
  const utils = renderHook(() => useFeed(), {
    wrapper: createWrapper(queryClient),
  });
  return { queryClient, ...utils };
}

describe('useFeed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loggedInAs(1);
  });

  describe('when to fetch', () => {
    it('does not fetch while auth is still loading', () => {
      loggedInAs(null, true);

      renderFeed();

      expect(mockedGetFeed).not.toHaveBeenCalled();
    });

    it('does not fetch when nobody is logged in', () => {
      loggedInAs(null);

      renderFeed();

      expect(mockedGetFeed).not.toHaveBeenCalled();
    });

    it('fetches the first page with a null cursor once a user exists', async () => {
      mockedGetFeed.mockResolvedValue(makePage([makePost({ id: 1 })]));

      const { result } = renderFeed();

      await waitFor(() => expect(result.current.posts).toHaveLength(1));
      expect(mockedGetFeed).toHaveBeenCalledWith({ cursor: null });
    });
  });

  describe('posts', () => {
    it('starts empty', () => {
      mockedGetFeed.mockReturnValue(new Promise(() => {})); // never resolves

      const { result } = renderFeed();

      expect(result.current.posts).toEqual([]);
    });

    it('returns an empty list (not an error) when the server has no posts', async () => {
      mockedGetFeed.mockResolvedValue(makePage([]));

      const { result } = renderFeed();

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.posts).toEqual([]);
      expect(result.current.hasMore).toBe(false);
    });

    it('removes duplicate posts that appear on more than one page', async () => {
      mockedGetFeed
        .mockResolvedValueOnce(
          makePage([makePost({ id: 1 }), makePost({ id: 2 })], 'c1'),
        )
        // a new post pushed id 2 onto the second page again
        .mockResolvedValueOnce(
          makePage([makePost({ id: 2 }), makePost({ id: 3 })], null),
        );

      const { result } = renderFeed();
      await waitFor(() => expect(result.current.posts).toHaveLength(2));

      await act(() => result.current.loadMore());

      await waitFor(() => expect(result.current.posts).toHaveLength(3));
      expect(result.current.posts.map((p) => p.id)).toEqual([1, 2, 3]);
    });

    it('keeps the first copy of a duplicated post', async () => {
      mockedGetFeed
        .mockResolvedValueOnce(
          makePage([makePost({ id: 1, content: 'first' })], 'c1'),
        )
        .mockResolvedValueOnce(
          makePage([makePost({ id: 1, content: 'second' })], null),
        );

      const { result } = renderFeed();
      await waitFor(() => expect(result.current.posts).toHaveLength(1));
      await act(() => result.current.loadMore());

      await waitFor(() => expect(mockedGetFeed).toHaveBeenCalledTimes(2));
      expect(result.current.posts[0].content).toBe('first');
    });
  });

  describe('pagination', () => {
    it('loadMore requests the next page using nextCursor', async () => {
      mockedGetFeed
        .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 'cursor-2'))
        .mockResolvedValueOnce(makePage([makePost({ id: 2 })], null));

      const { result } = renderFeed();
      await waitFor(() => expect(result.current.hasMore).toBe(true));

      await act(() => result.current.loadMore());

      expect(mockedGetFeed).toHaveBeenLastCalledWith({ cursor: 'cursor-2' });
      await waitFor(() => expect(result.current.posts).toHaveLength(2));
      expect(result.current.hasMore).toBe(false);
    });

    it('treats hasMore:true with a null cursor as "no more pages"', async () => {
      mockedGetFeed.mockResolvedValue(
        makePage([makePost({ id: 1 })], null, true),
      );

      const { result } = renderFeed();

      await waitFor(() => expect(result.current.posts).toHaveLength(1));
      expect(result.current.hasMore).toBe(false);
    });

    it('treats hasMore:false with a cursor as "no more pages"', async () => {
      mockedGetFeed.mockResolvedValue(
        makePage([makePost({ id: 1 })], 'stale-cursor', false),
      );

      const { result } = renderFeed();

      await waitFor(() => expect(result.current.posts).toHaveLength(1));
      expect(result.current.hasMore).toBe(false);
    });

    it('loadMore does nothing when there is no next page', async () => {
      mockedGetFeed.mockResolvedValue(makePage([makePost({ id: 1 })], null));

      const { result } = renderFeed();
      await waitFor(() => expect(result.current.posts).toHaveLength(1));

      await act(() => result.current.loadMore());

      expect(mockedGetFeed).toHaveBeenCalledTimes(1);
    });

    it('fires only ONE request when loadMore is called several times at once', async () => {
      const secondPage = deferred<ReturnType<typeof makePage>>();
      mockedGetFeed
        .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 'c2'))
        .mockReturnValueOnce(secondPage.promise);

      const { result } = renderFeed();
      await waitFor(() => expect(result.current.hasMore).toBe(true));

      // simulate fast scrolling: three triggers before the first finishes
      let calls: Promise<void>[] = [];
      act(() => {
        calls = [
          result.current.loadMore(),
          result.current.loadMore(),
          result.current.loadMore(),
        ];
      });

      secondPage.resolve(makePage([makePost({ id: 2 })], null));
      await act(async () => {
        await Promise.all(calls);
      });

      // 1 for page one + exactly 1 for page two
      expect(mockedGetFeed).toHaveBeenCalledTimes(2);
    });

    it('releases the lock after a failed load so the user can retry', async () => {
      mockedGetFeed
        .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 'c2'))
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValueOnce(makePage([makePost({ id: 2 })], null));

      const { result } = renderFeed();
      await waitFor(() => expect(result.current.hasMore).toBe(true));

      await act(() => result.current.loadMore());
      await waitFor(() => expect(mockedGetFeed).toHaveBeenCalledTimes(2));

      await act(() => result.current.loadMore());

      await waitFor(() => expect(result.current.posts).toHaveLength(2));
    });
  });

  describe('errors', () => {
    it('exposes the error and does not retry automatically', async () => {
      mockedGetFeed.mockRejectedValue(new Error('500'));

      const { result } = renderFeed();

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(mockedGetFeed).toHaveBeenCalledTimes(1);
      expect(result.current.posts).toEqual([]);
    });
  });

  describe('per-user caching', () => {
    it('stores each user\'s feed under a different cache key', async () => {
      mockedGetFeed.mockResolvedValue(makePage([makePost({ id: 1 })]));
      const queryClient = createTestQueryClient();

      loggedInAs(1);
      const first = renderHook(() => useFeed(), {
        wrapper: createWrapper(queryClient),
      });
      await waitFor(() => expect(first.result.current.posts).toHaveLength(1));
      first.unmount();

      mockedGetFeed.mockResolvedValue(makePage([makePost({ id: 99 })]));
      loggedInAs(2);
      const second = renderHook(() => useFeed(), {
        wrapper: createWrapper(queryClient),
      });

      // user 2 must NOT start by seeing user 1's posts
      expect(second.result.current.posts).toEqual([]);
      await waitFor(() =>
        expect(second.result.current.posts.map((p) => p.id)).toEqual([99]),
      );
      expect(queryClient.getQueryData(['feed', 1])).toBeDefined();
      expect(queryClient.getQueryData(['feed', 2])).toBeDefined();
    });
  });
});
