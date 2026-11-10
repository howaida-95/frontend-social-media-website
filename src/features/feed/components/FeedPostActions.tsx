import { Heart, MessageCircle, Share2 } from 'lucide-react';

interface FeedPostActionsProps {
  postId: number;
  liked: boolean;
  likeCount: number;
  commentCount: number;
  isLikePending: boolean;
  commentsOpen: boolean;
  onLike: () => void;
  onToggleComments: () => void;
  onShare: () => void;
}

function FeedPostActions({
  postId,
  liked,
  likeCount,
  commentCount,
  isLikePending,
  commentsOpen,
  onLike,
  onToggleComments,
  onShare,
}: FeedPostActionsProps) {
  return (
    <div className="flex items-center gap-5 border-t border-(--color-border) pt-3 text-xs color-neutral-500">
      <button
        type="button"
        onClick={onLike}
        disabled={isLikePending}
        aria-label={`${liked ? 'Unlike' : 'Like'} post${likeCount ? `, ${likeCount} likes` : ''}`}
        aria-pressed={liked}
        className={`inline-flex min-h-8 items-center gap-1.5 rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:cursor-wait disabled:opacity-60 ${
          liked
            ? 'text--accent-rose'
            : 'hover:text-accent-rose'
        }`}
      >
        <Heart
          aria-hidden="true"
          className={`h-4 w-4 ${liked ? 'fill-current' : ''}`}
        />
        <span>{likeCount}</span>
      </button>
      <button
        type="button"
        onClick={onToggleComments}
        aria-expanded={commentsOpen}
        aria-controls={`post-comments-${postId}`}
        aria-label={`${commentsOpen ? 'Hide' : 'View'} ${commentCount} comments`}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-sm transition-colors hover:text-(--color-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
      >
        <MessageCircle aria-hidden="true" className="h-4 w-4" />
        <span>{commentCount}</span>
      </button>
      <button
        type="button"
        onClick={onShare}
        aria-label={`Share post ${postId}`}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-sm transition-colors hover:text-(--color-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
      >
        <Share2 aria-hidden="true" className="h-4 w-4" />
        <span className="sr-only">Share</span>
      </button>
    </div>
  );
}

export default FeedPostActions;