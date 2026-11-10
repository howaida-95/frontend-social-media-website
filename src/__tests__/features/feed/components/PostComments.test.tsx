import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { feedService } from '@/features/feed/api/feed.service';
import type { FeedComment } from '@/features/feed/types/feed.types';
import PostComments from '@/features/feed/components/PostComments';

vi.mock('@/features/feed/api/feed.service', () => ({
  feedService: {
    getComments: vi.fn(),
    addComment: vi.fn(),
    updateComment: vi.fn(),
    deleteComment: vi.fn(),
  },
}));

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 7 } }),
}));

const comment: FeedComment = {
  id: 2,
  userId: 7,
  postId: 42,
  content: 'Nice update!',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  user: {
    id: 7,
    username: 'janedoe',
    firstName: 'Jane',
    lastName: 'Doe',
    avatar: null,
  },
};

const renderComments = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(<PostComments postId={42} />, { wrapper });
};

describe('PostComments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads existing comments', async () => {
    vi.mocked(feedService.getComments).mockResolvedValue([comment]);
    renderComments();

    expect(await screen.findByText('Nice update!', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
  });

  it('renders comments when the associated user is missing', async () => {
    vi.mocked(feedService.getComments).mockResolvedValue([
      { ...comment, user: undefined },
    ]);
    renderComments();

    expect(await screen.findByText('Nice update!', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Unknown user')).toBeInTheDocument();
  });

  it('validates input and posts a comment', async () => {
    const user = userEvent.setup();
    vi.mocked(feedService.getComments)
      .mockResolvedValueOnce([])
      .mockResolvedValue([comment]);
    vi.mocked(feedService.addComment).mockResolvedValue(comment);
    renderComments();

    const input = await screen.findByRole('textbox', { name: 'Write a comment' });
    const submit = screen.getByRole('button', { name: 'Comment' });
    expect(submit).toBeDisabled();

    await user.type(input, '  Nice update!  ');
    expect(submit).toBeEnabled();
    await user.click(submit);

    await waitFor(() => {
      expect(feedService.addComment).toHaveBeenCalledWith(42, 'Nice update!');
    });
    expect(
      await screen.findByText('Nice update!', { selector: 'p' }),
    ).toBeInTheDocument();
  });

  it('shows a comment immediately while the request is pending', async () => {
    const user = userEvent.setup();
    let resolveAdd!: (createdComment: FeedComment) => void;
    vi.mocked(feedService.getComments).mockResolvedValue([]);
    vi.mocked(feedService.addComment).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve;
        }),
    );
    renderComments();

    await user.type(
      await screen.findByRole('textbox', { name: 'Write a comment' }),
      'Nice update!',
    );
    await user.click(screen.getByRole('button', { name: 'Comment' }));

    expect(
      await screen.findByText('Nice update!', { selector: 'p' }),
    ).toBeInTheDocument();
    expect(feedService.addComment).toHaveBeenCalledWith(42, 'Nice update!');

    resolveAdd(comment);
    await waitFor(() => {
      expect(screen.getByText('Nice update!', { selector: 'p' })).toBeInTheDocument();
    });
  });

  it('reports a failed comment request and preserves the draft', async () => {
    const user = userEvent.setup();
    vi.mocked(feedService.getComments).mockResolvedValue([]);
    vi.mocked(feedService.addComment).mockRejectedValue(new Error('Unavailable'));
    renderComments();

    const input = await screen.findByRole('textbox', { name: 'Write a comment' });
    await user.type(input, 'Keep this draft');
    await user.click(screen.getByRole('button', { name: 'Comment' }));

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Comment couldn’t be posted.');
    expect(input).toHaveValue('Keep this draft');
    await waitFor(() => {
      expect(
        screen.queryByText('Keep this draft', { selector: 'p' }),
      ).not.toBeInTheDocument();
    });
  });

  it('updates an owned comment', async () => {
    const user = userEvent.setup();
    vi.mocked(feedService.getComments)
      .mockResolvedValueOnce([comment])
      .mockResolvedValue([{ ...comment, content: 'Edited comment' }]);
    vi.mocked(feedService.updateComment).mockResolvedValue(undefined);
    renderComments();

    await screen.findByText('Nice update!');
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const input = screen.getByRole('textbox', { name: 'Edit comment' });
    await user.clear(input);
    await user.type(input, 'Edited comment');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(feedService.updateComment).toHaveBeenCalledWith(
        comment.postId,
        comment.id,
        'Edited comment',
      );
    });
    expect(await screen.findByText('Edited comment')).toBeInTheDocument();
  });

  it('requires confirmation before deleting an owned comment', async () => {
    const user = userEvent.setup();
    vi.mocked(feedService.getComments)
      .mockResolvedValueOnce([comment])
      .mockResolvedValue([]);
    vi.mocked(feedService.deleteComment).mockResolvedValue(undefined);
    renderComments();

    await screen.findByText('Nice update!');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Delete this comment?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(feedService.deleteComment).toHaveBeenCalledWith(
        comment.postId,
        comment.id,
      );
    });
    await waitFor(() => {
      expect(screen.queryByText('Nice update!')).not.toBeInTheDocument();
    });
  });
});
