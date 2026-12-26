import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import FeedRightRail from '@/features/feed/components/FeedRightRail';
import FeedPostList from '@/features/feed/components/FeedPostList';
import FeedSkeleton from '@/features/feed/components/FeedSkeleton';
import StoryTray from '@/features/feed/components/StoryTray';
import { useFeed } from '@/features/feed/hooks/useFeed';
import { useFeedEvents } from '@/features/feed/hooks/useFeedEvents';
import { useAuth } from '@/features/auth/hooks/useAuth';

function Feed() {
  const {
    posts,
    hasMore,
    isLoadingMore,
    isPending,
    isError,
    error,
    refetch,
    loadMore,
  } = useFeed();
  const { isConnected: isRealtimeConnected } = useFeedEvents();
  const { isLoading: isAuthLoading } = useAuth();

  return (
    <div className="mx-auto flex w-full max-w-270 items-start justify-center gap-12">
      <div className="w-full min-w-0">
        <StoryTray />
        {!isRealtimeConnected && !isAuthLoading ? (
          <p role="status" className="mb-3 text-center text-xs text-content-muted">
            Realtime updates are reconnecting. The feed will refresh when the connection returns.
          </p>
        ) : null}

        {isPending ? (
          <FeedSkeleton />
        ) : isError && posts.length === 0 ? (
          <section
            role="alert"
            className="rounded-lg border border-(--color-border) bg-(--color-surface) p-6 text-center shadow-card"
          >
            <h1 className="mb-2 text-lg font-semibold text-(--color-content)">
              Your feed couldn’t load
            </h1>
            <p className="mb-4 text-sm text-content-muted">
              {error instanceof Error
                ? error.message
                : 'Please check your connection and try again.'}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void refetch()}
            >
              Try again
            </button>
          </section>
        ) : posts.length === 0 ? (
          <section className="rounded-lg border border-(--color-border) bg-(--color-surface) p-6 text-center shadow-card">
            <h1 className="mb-2 text-lg font-semibold text-(--color-content)">
              Your feed is ready for its first post
            </h1>
            <p className="mb-4 text-sm text-content-muted">
              Share an update with your community.
            </p>
            <Link to={ROUTES.CREATE_POST} className="btn btn-primary">
              Create a post
            </Link>
          </section>
        ) : (
          <FeedPostList
            posts={posts}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            loadMoreError={isError}
            onLoadMore={loadMore}
          />
        )}
      </div>
      <FeedRightRail />
    </div>
  );
}

export default Feed;

