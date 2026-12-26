import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FeedPostActions from '@/features/feed/components/FeedPostActions';

/**
 * This is a "presentational" component: props in, UI out.
 * Nothing to mock except the callbacks, which we replace with vi.fn()
 * so we can check they were called.
 */
function renderActions(
  overrides: Partial<React.ComponentProps<typeof FeedPostActions>> = {},
) {
  const props = {
    postId: 42,
    liked: false,
    likeCount: 0,
    commentCount: 0,
    isLikePending: false,
    commentsOpen: false,
    onLike: vi.fn(),
    onToggleComments: vi.fn(),
    onShare: vi.fn(),
    ...overrides,
  };
  render(<FeedPostActions {...props} />);
  return props;
}

describe('FeedPostActions', () => {
  describe('like button', () => {
    it('shows the like count', () => {
      renderActions({ likeCount: 12 });

      expect(screen.getByRole('button', { name: /like post/i })).toHaveTextContent('12');
    });

    it('is labelled "Like post" and not pressed when not liked', () => {
      renderActions({ liked: false });

      const button = screen.getByRole('button', { name: 'Like post' });
      expect(button).toHaveAttribute('aria-pressed', 'false');
    });

    it('is labelled "Unlike post" and pressed when liked', () => {
      renderActions({ liked: true, likeCount: 3 });

      const button = screen.getByRole('button', { name: 'Unlike post, 3 likes' });
      expect(button).toHaveAttribute('aria-pressed', 'true');
    });

    it('leaves the count out of the label when there are 0 likes', () => {
      renderActions({ likeCount: 0 });

      expect(screen.getByRole('button', { name: 'Like post' })).toBeInTheDocument();
    });

    it('calls onLike when clicked', async () => {
      const props = renderActions();

      await userEvent.click(screen.getByRole('button', { name: /like post/i }));

      expect(props.onLike).toHaveBeenCalledTimes(1);
    });

    it('is disabled while a like request is pending', async () => {
      const props = renderActions({ isLikePending: true });
      const button = screen.getByRole('button', { name: /like post/i });

      await userEvent.click(button);

      expect(button).toBeDisabled();
      expect(props.onLike).not.toHaveBeenCalled();
    });
  });

  describe('comments button', () => {
    it('shows the comment count and a "View" label when closed', () => {
      renderActions({ commentCount: 5, commentsOpen: false });

      const button = screen.getByRole('button', { name: 'View 5 comments' });
      expect(button).toHaveTextContent('5');
      expect(button).toHaveAttribute('aria-expanded', 'false');
    });

    it('uses a "Hide" label and aria-expanded when open', () => {
      renderActions({ commentCount: 5, commentsOpen: true });

      const button = screen.getByRole('button', { name: 'Hide 5 comments' });
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    it('points aria-controls at this post\'s comments region', () => {
      renderActions({ postId: 42 });

      expect(screen.getByRole('button', { name: /comments/i })).toHaveAttribute(
        'aria-controls',
        'post-comments-42',
      );
    });

    it('calls onToggleComments when clicked', async () => {
      const props = renderActions();

      await userEvent.click(screen.getByRole('button', { name: /comments/i }));

      expect(props.onToggleComments).toHaveBeenCalledTimes(1);
    });
  });

  describe('share button', () => {
    it('is labelled with the post id and calls onShare', async () => {
      const props = renderActions({ postId: 42 });

      await userEvent.click(screen.getByRole('button', { name: 'Share post 42' }));

      expect(props.onShare).toHaveBeenCalledTimes(1);
    });
  });

  it('does not trigger the other actions when one button is clicked', async () => {
    const props = renderActions();

    await userEvent.click(screen.getByRole('button', { name: /like post/i }));

    expect(props.onToggleComments).not.toHaveBeenCalled();
    expect(props.onShare).not.toHaveBeenCalled();
  });
});
