import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal, Pencil, Trash2, X } from 'lucide-react';
import { ROUTES } from '@/constants';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { feedService } from '@/features/feed/api/feed.service';
import type { FeedPost } from '@/features/feed/types/feed.types';
import FeedPostActions from '@/features/feed/components/FeedPostActions';
import PostComments from '@/features/feed/components/PostComments';
import { usePostLike } from '@/features/feed/hooks/usePostLike';

const relativeDate = (date: string) => {
  const timestamp = new Date(date).getTime();
  if (!Number.isFinite(timestamp)) {
    return 'Date unavailable';
  }

  const seconds = Math.round((timestamp - Date.now()) / 1000);
  if (Math.abs(seconds) < 60) {
    return 'Just now';
  }

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ];
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

  for (const [unit, unitSeconds] of units) {
    if (Math.abs(seconds) >= unitSeconds) {
      return formatter.format(Math.round(seconds / unitSeconds), unit);
    }
  }

  return 'Just now';
};

function FeedPostCard({ post }: { post: FeedPost }) {
  const [isEditing, setIsEditing] = useState(false);
  const [displayContent, setDisplayContent] = useState(post.content);
  const [editedContent, setEditedContent] = useState(post.content ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [shareFailed, setShareFailed] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const actionsButtonRef = useRef<HTMLButtonElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const { isPending: isLikePending, error: likeError, toggleLike } = usePostLike();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isOwner = user?.id === post.user.id;
  const updatePost = useMutation({
    mutationFn: (content: string) => feedService.updatePost(post.id, content),
    onSuccess: async (_result, content) => {
      setDisplayContent(content || null);
      const queryKey = ['feed', user?.id ?? null] as const;
      queryClient.setQueriesData<{ pages: Array<{ data: FeedPost[] }> }>(
        { queryKey },
        (feed) =>
          feed
            ? {
                ...feed,
                pages: feed.pages.map((page) => ({
                  ...page,
                  data: page.data.map((item) =>
                    item.id === post.id
                      ? { ...item, content: content || null }
                      : item,
                  ),
                })),
              }
            : feed,
      );
      setIsEditing(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ['profile-posts'] }),
      ]);
    },
  });
  const deletePost = useMutation({
    mutationFn: () => feedService.deletePost(post.id),
    onSuccess: async () => {
      queryClient.setQueriesData<{ pages: Array<{ data: FeedPost[] }> }>(
        { queryKey: ['feed'] },
        (feed) =>
          feed
            ? {
                ...feed,
                pages: feed.pages.map((page) => ({
                  ...page,
                  data: page.data.filter((item) => item.id !== post.id),
                })),
              }
            : feed,
      );
      setIsDeleted(true);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
        queryClient.invalidateQueries({ queryKey: ['profile-posts'] }),
        queryClient.invalidateQueries({ queryKey: ['profile', post.user.id] }),
        queryClient.invalidateQueries({
          queryKey: ['post-comments', post.id],
        }),
      ]);
    },
  });
  const fullName = `${post.user.firstName} ${post.user.lastName}`.trim();
  const displayName = fullName || post.user.username || 'Unknown user';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  const images = [...post.postImages].sort((a, b) => a.position - b.position);

  useEffect(() => {
    if (!actionsOpen) {
      return;
    }

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !actionsRef.current?.contains(event.target)
      ) {
        setActionsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActionsOpen(false);
        actionsButtonRef.current?.focus();
      }
    };

    actionsRef.current
      ?.querySelector<HTMLButtonElement>('[data-post-action]')
      ?.focus();
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [actionsOpen]);

  useEffect(() => {
    if (isEditing) {
      editTextareaRef.current?.focus();
    }
  }, [isEditing]);

  const submitPostEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (updatePost.isPending || editedContent.length > 5000) {
      return;
    }

    updatePost.mutate(editedContent.trim());
  };

  const cancelPostEdit = () => {
    setEditedContent(displayContent ?? '');
    setIsEditing(false);
    updatePost.reset();
  };

  const sharePost = async () => {
    setShareMessage('');
    setShareFailed(false);
    const url = new URL(window.location.href);
    url.hash = `post-${post.id}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `Post by ${displayName}`,
          text: post.content ?? undefined,
          url: url.toString(),
        });
        setShareMessage('Post shared.');
        return;
      }

      if (!navigator.clipboard) {
        throw new Error('Sharing is not supported in this browser.');
      }

      await navigator.clipboard.writeText(url.toString());
      setShareMessage('Post link copied.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      setShareFailed(true);
      setShareMessage(
        error instanceof Error ? error.message : 'Unable to share this post.',
      );
    }
  };

  if (isDeleted) {
    return null;
  }

  return (
    <article
      id={`post-${post.id}`}
      className="rounded-lg border border-(--color-border) bg-(--color-surface) p-4 shadow-card sm:p-5"
    >
      <header className="mb-3 flex items-center gap-3">
        <Link
          to={ROUTES.PROFILE_SINGLE.replace(
            ':id',
            encodeURIComponent(String(post.user.id)),
          )}
          className="flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          aria-label={`View ${displayName}'s profile`}
        >
          {post.user.avatar ? (
            <img
              src={post.user.avatar}
              alt=""
              className="h-10 w-10 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--color-neutral-100) text-sm font-semibold text-(--color-neutral-600)"
            >
              {initials}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-(--color-content)">
              {displayName}
            </span>
            <span className="block truncate text-xs text-(--color-content-muted)">
              @{post.user.username || 'user'}
            </span>
          </span>
        </Link>
        <time
          dateTime={post.createdAt}
          className="ml-auto shrink-0 text-xs text-(--color-content-muted)"
        >
          {relativeDate(post.createdAt)}
        </time>
        {isOwner ? (
          <div className="relative shrink-0" ref={actionsRef}>
            <button
              type="button"
              ref={actionsButtonRef}
              onClick={() => setActionsOpen((open) => !open)}
              aria-label="Post options"
              aria-expanded={actionsOpen}
              aria-controls={`post-actions-${post.id}`}
              className="flex h-9 w-9 items-center justify-center rounded-full text-(--color-content-muted) transition-colors hover:bg-(--color-surface-muted) hover:text-(--color-content) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
            >
              <MoreHorizontal aria-hidden="true" className="h-5 w-5" />
            </button>
            {actionsOpen ? (
              <div
                role="group"
                aria-label="Post actions"
                id={`post-actions-${post.id}`}
                className="absolute right-0 top-full z-20 mt-1 w-52 rounded-lg border border-(--color-border) bg-(--color-surface) p-1.5 shadow-dropdown"
              >
                <button
                  type="button"
                  data-post-action
                  disabled={updatePost.isPending || deletePost.isPending}
                  title="Edit your post"
                  onClick={() => {
                    setEditedContent(displayContent ?? '');
                    setIsEditing(true);
                    setConfirmDelete(false);
                    setActionsOpen(false);
                    updatePost.reset();
                    deletePost.reset();
                  }}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm text-(--color-content) transition-colors hover:bg-(--color-surface-muted) focus-visible:outline-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                >
                  <Pencil aria-hidden="true" className="h-4 w-4" />
                  Edit post
                </button>
                <button
                  type="button"
                  data-post-action
                  disabled={deletePost.isPending}
                  title="Delete your post"
                  onClick={() => {
                    setConfirmDelete(true);
                    setIsEditing(false);
                    setActionsOpen(false);
                    deletePost.reset();
                  }}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm text-(--color-accent-rose) transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                  Delete post
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      {isEditing ? (
        <section
          aria-label="Edit post"
          className="mb-4 rounded-lg border border-(--color-primary-light) bg-(--color-surface) p-3 ring-4 ring-(--color-primary)/5 sm:p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-(--color-content)">
                Edit post
              </h3>
              <p className="text-xs text-(--color-content-muted)">
                Update the text in your post.
              </p>
            </div>
            <button
              type="button"
              onClick={cancelPostEdit}
              disabled={updatePost.isPending}
              aria-label="Cancel editing"
              className="flex h-8 w-8 items-center justify-center rounded-full text-(--color-content-muted) hover:bg-(--color-surface-muted) focus-visible:outline-2 focus-visible:outline-(--color-primary)"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={submitPostEdit} className="space-y-3">
            <label htmlFor={`edit-post-${post.id}`} className="sr-only">
              Edit post text
            </label>
            <textarea
              ref={editTextareaRef}
              id={`edit-post-${post.id}`}
              value={editedContent}
              onChange={(event) => setEditedContent(event.target.value)}
              maxLength={5000}
              rows={4}
              className="w-full resize-y rounded-md border border-(--color-border) bg-(--color-surface) px-3 py-2.5 text-sm leading-6 text-(--color-content) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--color-primary)"
              disabled={updatePost.isPending}
            />
            {updatePost.isError ? (
              <p role="alert" className="text-xs text-(--color-accent-rose)">
                Post couldn’t be updated. Your changes are still here; try again.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-(--color-content-muted)">
                {editedContent.length}/5000 characters
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={cancelPostEdit}
                  disabled={updatePost.isPending}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={editedContent.length > 5000 || updatePost.isPending}
                >
                  {updatePost.isPending ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </div>
          </form>
        </section>
      ) : displayContent ? (
        <p className="mb-3 whitespace-pre-wrap break-words text-sm leading-6 text-(--color-content)">
          {displayContent}
        </p>
      ) : null}

      {confirmDelete ? (
        <div
          role="alertdialog"
          aria-labelledby={`delete-post-title-${post.id}`}
          aria-describedby={`delete-post-description-${post.id}`}
          aria-modal="false"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-(--color-accent-rose)">
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </span>
            <div>
              <h3
                id={`delete-post-title-${post.id}`}
                className="text-sm font-semibold text-rose-950"
              >
                Delete this post?
              </h3>
              <p
                id={`delete-post-description-${post.id}`}
                className="mt-0.5 text-xs leading-5 text-rose-800"
              >
                This action can’t be undone.
              </p>
            </div>
          </div>
          <div className="flex w-full justify-end gap-2 sm:w-auto">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setConfirmDelete(false)}
              disabled={deletePost.isPending}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-sm bg-(--color-accent-rose) text-white hover:bg-rose-700"
              onClick={() => deletePost.mutate()}
              disabled={deletePost.isPending}
            >
              {deletePost.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
          {deletePost.isError ? (
            <p role="alert" className="w-full text-xs text-rose-800">
              Post couldn’t be deleted. Please try again.
            </p>
          ) : null}
        </div>
      ) : null}

      {images.length > 0 ? (
        <div
          className={`mb-3 grid gap-2 overflow-hidden rounded-md ${
            images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
          }`}
        >
          {images.map(({ id, upload }) => (
            <img
              key={id}
              src={upload.url}
              alt={`Photo shared by ${displayName}`}
              loading="lazy"
              className={`w-full bg-(--color-neutral-100) object-cover ${
                images.length === 1
                  ? 'aspect-[16/10] max-h-[34rem]'
                  : 'aspect-square'
              }`}
            />
          ))}
        </div>
      ) : null}

      <FeedPostActions
        postId={post.id}
        liked={post.likedByMe}
        likeCount={post.likeCount}
        commentCount={post.commentCount}
        isLikePending={isLikePending}
        commentsOpen={commentsOpen}
        onLike={() => toggleLike(post)}
        onToggleComments={() => setCommentsOpen((open) => !open)}
        onShare={sharePost}
      />
      {commentsOpen ? <PostComments postId={post.id} /> : null}
      {likeError ? (
        <p role="alert" className="mt-2 text-xs text-(--color-accent-rose)">
          Couldn’t update your like. Please try again.
        </p>
      ) : null}
      {shareMessage ? (
        <p
          role={shareFailed ? 'alert' : 'status'}
          className="mt-2 text-xs text-(--color-content-muted)"
        >
          {shareMessage}
        </p>
      ) : null}
    </article>
  );
}

export default FeedPostCard;
