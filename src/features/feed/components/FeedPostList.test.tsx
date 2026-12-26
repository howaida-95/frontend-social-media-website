import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FeedPostList from '@/features/feed/components/FeedPostList';
import { makePost } from '../test-utils';

// FeedPostCard is big and needs routing/auth/etc. These tests are about the LIST
// (footer messages, retry button), so we swap the card for a tiny stand-in.
vi.mock('@/features/feed/components/FeedPostCard', () => ({
  default: ({ post }: { post: { id: number } }) => (
    <div data-testid="post-card">post {post.id}</div>
  ),
}));

/**
 * The list finds its scroll container with `.closest('main')`,
 * so we render it inside a <main> like the real app layout does.
 */
function renderList(
  overrides: Partial<React.ComponentProps<typeof FeedPostList>> = {},
) {
  const props = {
    posts: [makePost({ id: 1 }), makePost({ id: 2 })],
    hasMore: false,
    isLoadingMore: false,
    loadMoreError: false,
    onLoadMore: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  render(
    <main>
      <FeedPostList {...props} />
    </main>,
  );
  return props;
}

describe('FeedPostList', () => {
  describe('end of feed message', () => {
    it('shows "You\'re all caught up." when there is nothing more to load', () => {
      renderList({ hasMore: false });

      expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    });

    it('hides it while more posts are available', () => {
      renderList({ hasMore: true });

      expect(screen.queryByText(/all caught up/i)).not.toBeInTheDocument();
    });

    it('hides it when loading more failed (the error message takes over)', () => {
      renderList({ hasMore: false, loadMoreError: true });

      expect(screen.queryByText(/all caught up/i)).not.toBeInTheDocument();
    });
  });

  describe('load-more error', () => {
    it('shows an alert with a retry button', () => {
      renderList({ hasMore: true, loadMoreError: true });

      expect(screen.getByRole('alert')).toHaveTextContent(
        /couldn.t load more posts/i,
      );
      expect(screen.getByRole('button', { name: /try again/i })).toBeEnabled();
    });

    it('calls onLoadMore when "Try again" is clicked', async () => {
      const props = renderList({ hasMore: true, loadMoreError: true });

      await userEvent.click(screen.getByRole('button', { name: /try again/i }));

      expect(props.onLoadMore).toHaveBeenCalledTimes(1);
    });

    it('disables "Try again" while a retry is already loading', () => {
      renderList({ hasMore: true, loadMoreError: true, isLoadingMore: true });

      expect(screen.getByRole('button', { name: /try again/i })).toBeDisabled();
    });

    it('does not show an alert when there is no error', () => {
      renderList({ loadMoreError: false });

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('empty list', () => {
    it('renders without crashing and without any post cards', () => {
      renderList({ posts: [], hasMore: false });

      expect(screen.queryAllByTestId('post-card')).toHaveLength(0);
      expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    });
  });
});
