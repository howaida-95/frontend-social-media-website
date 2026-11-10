import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedPost } from '@/features/feed/types/feed.types';
import FeedPostList from '@/features/feed/components/FeedPostList';

let intersectionCallback: IntersectionObserverCallback | undefined;
const observe = vi.fn();
const disconnect = vi.fn();

vi.mock('@/features/feed/components/FeedPostCard', () => ({
  default: ({ post }: { post: FeedPost }) => <article>{post.content}</article>,
}));

const post: FeedPost = {
  id: 1,
  content: 'Feed post',
  createdAt: '2026-01-01T00:00:00.000Z',
  user: {
    id: 1,
    username: 'johndoe',
    firstName: 'John',
    lastName: 'Doe',
    avatar: null,
  },
  postImages: [],
  likeCount: 0,
  commentCount: 0,
  likedByMe: false,
};

describe('FeedPostList', () => {
  beforeEach(() => {
    intersectionCallback = undefined;
    observe.mockClear();
    disconnect.mockClear();

    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          intersectionCallback = callback;
        }

        observe = observe;
        disconnect = disconnect;
        unobserve = vi.fn();
        takeRecords = vi.fn(() => []);
        root = null;
        rootMargin = '300px 0px';
        thresholds = [0];
      },
    );
  });

  it('loads the next page when the observer sentinel enters the viewport', () => {
    const onLoadMore = vi.fn().mockResolvedValue(undefined);
    render(
      <FeedPostList
        posts={[post]}
        hasMore
        isLoadingMore={false}
        loadMoreError={false}
        onLoadMore={onLoadMore}
      />,
    );

    expect(observe).toHaveBeenCalledOnce();
    act(() => {
      intersectionCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    expect(onLoadMore).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: /load more/i })).toBeNull();
  });

  it('renders only the visible posts and overscan for long feeds', () => {
    const posts = Array.from({ length: 100 }, (_, index) => ({
      ...post,
      id: index + 1,
      content: `Feed post ${index + 1}`,
    }));

    render(
      <FeedPostList
        posts={posts}
        hasMore={false}
        isLoadingMore={false}
        loadMoreError={false}
        onLoadMore={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByText('Feed post 1')).toBeInTheDocument();
    expect(screen.getAllByRole('article').length).toBeLessThan(posts.length);
  });

  it('keeps a manual retry when loading another page fails', () => {
    const onLoadMore = vi.fn().mockResolvedValue(undefined);
    render(
      <FeedPostList
        posts={[post]}
        hasMore
        isLoadingMore={false}
        loadMoreError
        onLoadMore={onLoadMore}
      />,
    );

    expect(observe).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onLoadMore).toHaveBeenCalledOnce();
  });
});
