import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedPost } from '@/features/feed/types/feed.types';
import FeedPostCard from '@/features/feed/components/FeedPostCard';

const toggleLike = vi.fn();
const mockUser = { id: 11 };

vi.mock('@/features/feed/hooks/usePostLike', () => ({
  usePostLike: () => ({
    isPending: false,
    error: null,
    toggleLike,
  }),
}));

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock('@/features/feed/api/feed.service', () => ({
  feedService: {
    updatePost: vi.fn(),
    deletePost: vi.fn(),
  },
}));

import { feedService } from '@/features/feed/api/feed.service';

const post: FeedPost = {
  id: 8,
  content: 'Hello, feed!\nA second line with #community',
  createdAt: '2026-01-01T00:00:00.000Z',
  user: {
    id: 11,
    username: 'johndoe',
    firstName: 'John',
    lastName: 'Warren',
    avatar: null,
  },
  postImages: [
    {
      id: 4,
      position: 0,
      upload: {
        id: 5,
        url: 'https://example.test/photo.jpg',
        width: 1200,
        height: 800,
        format: 'jpg',
      },
    },
  ],
  likeCount: 2,
  commentCount: 3,
  likedByMe: false,
};

const renderPost = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(<FeedPostCard post={post} />, { wrapper });
};

describe('FeedPostCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.id = 11;
  });

  it('renders the author, plain-text content, image, and action counts', () => {
    renderPost();

    expect(screen.getByText('John Warren')).toBeInTheDocument();
    expect(screen.getByText('@johndoe')).toBeInTheDocument();
    expect(screen.getByText(/Hello, feed!/)).toHaveTextContent(
      'Hello, feed! A second line with #community',
    );
    expect(screen.getByRole('img', { name: 'Photo shared by John Warren' })).toHaveAttribute(
      'src',
      'https://example.test/photo.jpg',
    );
    expect(screen.getByRole('button', { name: /2 likes/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'View 3 comments' }),
    ).toBeEnabled();
  });

  it('starts a like action and exposes the current pressed state', () => {
    renderPost();

    const likeButton = screen.getByRole('button', { name: /Like post/ });
    expect(likeButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(likeButton);
    expect(toggleLike).toHaveBeenCalledWith(post);
  });

  it('updates the post content', async () => {
    vi.mocked(feedService.updatePost).mockResolvedValue(undefined);
    renderPost();

    fireEvent.click(screen.getByRole('button', { name: 'Post options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit post' }));
    const textarea = screen.getByRole('textbox', { name: 'Edit post text' });
    fireEvent.change(textarea, { target: { value: 'Updated text' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(feedService.updatePost).toHaveBeenCalledWith(post.id, 'Updated text');
    });
    expect(await screen.findByText('Updated text')).toBeInTheDocument();
  });

  it('asks for confirmation before deleting a post', async () => {
    vi.mocked(feedService.deletePost).mockResolvedValue(undefined);
    renderPost();

    fireEvent.click(screen.getByRole('button', { name: 'Post options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete post' }));
    const confirmation = screen.getByRole('alertdialog', {
      name: 'Delete this post?',
    });
    expect(confirmation).toBeInTheDocument();
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(feedService.deletePost).toHaveBeenCalledWith(post.id);
    });
    await waitFor(() => {
      expect(screen.queryByText(/Hello, feed!/)).not.toBeInTheDocument();
    });
  });

  it('hides post management controls for another user’s post', () => {
    mockUser.id = 99;
    renderPost();

    expect(screen.queryByRole('button', { name: 'Post options' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit post' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete post' })).not.toBeInTheDocument();
  });
});
