import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { ROUTES } from '@/constants';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { feedService } from '@/features/feed/api/feed.service';
import type {
  FeedComment,
  FeedPost,
  FeedResponse,
} from '@/features/feed/types/feed.types';

const commentsQueryKey = (postId: number) => ['post-comments', postId] as const;

interface AddCommentContext {
  optimisticCommentId: number;
  previousCommentCounts: Array<{
    queryKey: readonly unknown[];
    count: number;
  }>;
}

const formatCommentDate = (date: string) => {
  const timestamp = new Date(date);
  if (Number.isNaN(timestamp.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp);
};

interface CommentItemProps {
  comment: FeedComment;
  postId: number;
}

function CommentItem({ comment, postId }: CommentItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState(comment.content);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = commentsQueryKey(postId);
  const isOwner = user?.id === comment.userId && comment.id > 0;
  const commentUser = comment.user ?? {
    id: comment.userId,
    username: '',
    firstName: '',
    lastName: '',
    avatar: null,
  };
  const updateComment = useMutation({
    mutationFn: (content: string) =>
      feedService.updateComment(postId, comment.id, content),
    onSuccess: async (_result, content) => {
      queryClient.setQueryData<FeedComment[]>(queryKey, (comments) =>
        comments?.map((item) =>
          item.id === comment.id ? { ...item, content } : item,
        ),
      );
      setIsEditing(false);
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const deleteComment = useMutation({
    mutationFn: () => feedService.deleteComment(postId, comment.id),
    onSuccess: async () => {
      queryClient.setQueryData<FeedComment[]>(queryKey, (comments) =>
        comments?.filter((item) => item.id !== comment.id),
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
        queryClient.invalidateQueries({ queryKey: ['profile-posts'] }),
      ]);
    },
  });

  const displayName =
    `${commentUser.firstName} ${commentUser.lastName}`.trim() ||
    commentUser.username ||
    'Unknown user';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const submitEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedContent = editedContent.trim();
    if (
      !trimmedContent ||
      trimmedContent.length > 1000 ||
      updateComment.isPending
    ) {
      return;
    }

    updateComment.mutate(trimmedContent);
  };

  return (
    <article className="flex gap-2.5">
      <Link
        to={ROUTES.PROFILE_SINGLE.replace(
          ':id',
          encodeURIComponent(String(commentUser.id)),
        )}
        aria-label={`View ${displayName}'s profile`}
        className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
      >
        {commentUser.avatar ? (
          <img
            src={commentUser.avatar}
            alt=""
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-(--color-neutral-100) text-[0.625rem] font-semibold text-(--color-neutral-600)"
          >
            {initials}
          </span>
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="rounded-md bg-(--color-surface-muted) px-3 py-2">
          <div className="mb-1 flex flex-wrap items-baseline gap-x-2">
            <Link
              to={ROUTES.PROFILE_SINGLE.replace(
                ':id',
                encodeURIComponent(String(commentUser.id)),
              )}
              className="text-xs font-semibold text-(--color-content) hover:text-(--color-primary)"
            >
              {displayName}
            </Link>
            <time
              dateTime={comment.createdAt}
              className="text-[0.6875rem] text-(--color-content-muted)"
            >
              {formatCommentDate(comment.createdAt)}
            </time>
          </div>
          {isEditing ? (
            <form onSubmit={submitEdit} className="space-y-2">
              <label htmlFor={`edit-comment-${comment.id}`} className="sr-only">
                Edit comment
              </label>
              <textarea
                id={`edit-comment-${comment.id}`}
                value={editedContent}
                onChange={(event) => setEditedContent(event.target.value)}
                maxLength={1000}
                rows={2}
                className="w-full resize-y rounded-md border border-(--color-border) bg-(--color-surface) px-2 py-1.5 text-sm text-(--color-content) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--color-primary)"
                disabled={updateComment.isPending}
              />
              {updateComment.isError ? (
                <p role="alert" className="text-xs text-(--color-accent-rose)">
                  Comment couldn’t be updated. Please try again.
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEditedContent(comment.content);
                    setIsEditing(false);
                    updateComment.reset();
                  }}
                  disabled={updateComment.isPending}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={
                    !editedContent.trim() ||
                    editedContent.length > 1000 ||
                    updateComment.isPending
                  }
                >
                  {updateComment.isPending ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          ) : (
            <p className="whitespace-pre-wrap break-words text-sm text-(--color-content)">
              {comment.content}
            </p>
          )}
        </div>
        {isOwner && !isEditing ? (
          <div className="mt-1 flex items-center gap-3 pl-2">
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs text-(--color-content-muted) hover:text-(--color-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
              onClick={() => {
                setEditedContent(comment.content);
                setIsEditing(true);
                setConfirmDelete(false);
                updateComment.reset();
                deleteComment.reset();
              }}
              disabled={deleteComment.isPending}
            >
              <Pencil aria-hidden="true" className="h-3 w-3" />
              Edit
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs text-(--color-content-muted) hover:text-(--color-accent-rose) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
              onClick={() => {
                setConfirmDelete((confirmed) => !confirmed);
                deleteComment.reset();
              }}
              disabled={deleteComment.isPending}
            >
              <Trash2 aria-hidden="true" className="h-3 w-3" />
              {confirmDelete ? 'Cancel delete' : 'Delete'}
            </button>
          </div>
        ) : null}
        {isOwner && confirmDelete ? (
          <div
            role="group"
            aria-label="Confirm comment deletion"
            className="mt-2 flex flex-wrap items-center gap-2 pl-2"
          >
            <span className="text-xs text-(--color-content-muted)">
              Delete this comment?
            </span>
            <button
              type="button"
              className="btn btn-sm bg-(--color-accent-rose) text-white"
              onClick={() => deleteComment.mutate()}
              disabled={deleteComment.isPending}
            >
              {deleteComment.isPending ? 'Deleting…' : 'Confirm'}
            </button>
            {deleteComment.isError ? (
              <p role="alert" className="w-full text-xs text-(--color-accent-rose)">
                Comment couldn’t be deleted. Please try again.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

function PostComments({ postId }: { postId: number }) {
  const [content, setContent] = useState('');
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey = commentsQueryKey(postId);
  const {
    data: comments = [],
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey,
    queryFn: () => feedService.getComments(postId),
    retry: false,
  });
  const addComment = useMutation({
    mutationFn: (commentContent: string) =>
      feedService.addComment(postId, commentContent),
    onMutate: async (commentContent): Promise<AddCommentContext> => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey }),
        queryClient.cancelQueries({ queryKey: ['feed'] }),
      ]);

      const optimisticCommentId = -Date.now();
      const optimisticComment: FeedComment = {
        id: optimisticCommentId,
        userId: user?.id ?? 0,
        postId,
        content: commentContent,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        user: {
          id: user?.id ?? 0,
          username: user?.username ?? '',
          firstName: user?.firstName ?? '',
          lastName: user?.lastName ?? '',
          avatar: user?.avatar ?? null,
        },
      };
      const previousCommentCounts = queryClient
        .getQueriesData<InfiniteData<FeedResponse>>({ queryKey: ['feed'] })
        .flatMap(([feedQueryKey, feed]) => {
          const post = feed?.pages
            .flatMap((page) => page.data)
            .find((item) => item.id === postId);
          return post
            ? [{ queryKey: feedQueryKey, count: post.commentCount }]
            : [];
        });

      queryClient.setQueryData<FeedComment[]>(queryKey, (comments) => [
        ...(comments ?? []),
        optimisticComment,
      ]);
      queryClient.setQueriesData<InfiniteData<FeedResponse>>(
        { queryKey: ['feed'] },
        (feed) =>
          feed
            ? {
                ...feed,
                pages: feed.pages.map((page) => ({
                  ...page,
                  data: page.data.map((post: FeedPost) =>
                    post.id === postId
                      ? { ...post, commentCount: post.commentCount + 1 }
                      : post,
                  ),
                })),
              }
            : feed,
      );

      return { optimisticCommentId, previousCommentCounts };
    },
    onError: (_error, _commentContent, context) => {
      if (!context) {
        return;
      }

      queryClient.setQueryData<FeedComment[]>(queryKey, (comments) =>
        comments?.filter(
          (comment) => comment.id !== context.optimisticCommentId,
        ),
      );
      for (const { queryKey: feedQueryKey, count } of context.previousCommentCounts) {
        queryClient.setQueryData<InfiniteData<FeedResponse>>(
          feedQueryKey,
          (feed) =>
            feed
              ? {
                  ...feed,
                  pages: feed.pages.map((page) => ({
                    ...page,
                    data: page.data.map((post) =>
                      post.id === postId && post.commentCount > count
                        ? { ...post, commentCount: post.commentCount - 1 }
                        : post,
                    ),
                  })),
                }
              : feed,
        );
      }
    },
    onSuccess: async (createdComment, _commentContent, context) => {
      queryClient.setQueryData<FeedComment[]>(queryKey, (comments) => {
        const currentComments = comments ?? [];
        if (currentComments.some((comment) => comment.id === createdComment.id)) {
          return currentComments.filter(
            (comment) => comment.id !== context?.optimisticCommentId,
          );
        }

        const optimisticIndex = currentComments.findIndex(
          (comment) => comment.id === context?.optimisticCommentId,
        );
        if (optimisticIndex === -1) {
          return [...currentComments, createdComment];
        }

        return currentComments.map((comment) =>
          comment.id === context.optimisticCommentId ? createdComment : comment,
        );
      });
      setContent('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
        queryClient.invalidateQueries({ queryKey: ['profile-posts'] }),
      ]);
    },
  });

  const submitComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedContent = content.trim();
    if (!trimmedContent || trimmedContent.length > 1000 || addComment.isPending) {
      return;
    }

    addComment.mutate(trimmedContent);
  };

  return (
    <section
      id={`post-comments-${postId}`}
      aria-label="Post comments"
      className="mt-3 space-y-3 border-t border-(--color-border) pt-3"
    >
      {isPending ? (
        <p role="status" className="text-sm text-(--color-content-muted)">
          Loading comments…
        </p>
      ) : isError ? (
        <div role="alert" className="text-sm text-(--color-accent-rose)">
          <p>Comments couldn’t load.</p>
          <button
            type="button"
            className="mt-1 underline underline-offset-2"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            Try again
          </button>
        </div>
      ) : comments.length === 0 ? (
        <p className="text-sm text-(--color-content-muted)">
          No comments yet. Start the conversation.
        </p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} postId={postId} />
          ))}
        </div>
      )}

      <form onSubmit={submitComment} className="space-y-2">
        <label htmlFor={`comment-input-${postId}`} className="sr-only">
          Write a comment
        </label>
        <textarea
          id={`comment-input-${postId}`}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={1000}
          rows={2}
          placeholder="Write a comment…"
          className="w-full resize-y rounded-md border border-(--color-border) bg-(--color-surface) px-3 py-2 text-sm text-(--color-content) placeholder:text-(--color-content-muted) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--color-primary)"
          disabled={addComment.isPending}
        />
        {addComment.isError ? (
          <p role="alert" className="text-xs text-(--color-accent-rose)">
            Comment couldn’t be posted. Please try again.
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-(--color-content-muted)">
            {content.length}/1000
          </span>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!content.trim() || content.length > 1000 || addComment.isPending}
          >
            {addComment.isPending ? 'Posting…' : 'Comment'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default PostComments;
