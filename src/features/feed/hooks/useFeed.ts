import { useCallback, useMemo, useRef } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { feedService } from '@/features/feed/api/feed.service';
import type { FeedPost } from '@/features/feed/types/feed.types';
import { useAuth } from '@/features/auth/hooks/useAuth';

/* 
Define a constant for the stale time of the feed query, which determines how long the cached data is considered 
fresh before it needs to be refetched. In this case, the stale time is set to 30 seconds (30,000 milliseconds).
--------------------------------------------------
## staleTime defines how long fetched data is considered fresh before it becomes stale. 
*/
const FEED_QUERY_STALE_TIME = 30_000; // Data stays fresh for 30 seconds.

// feedQueryKey is a function that generates a unique query key for the feed based on the user ID.
export const feedQueryKey = (userId: number | null) =>
  ['feed', userId] as const;

export function useFeed() {
  const { user, isLoading: isAuthLoading } = useAuth();
  // Creates a ref (a small box that remembers a value without causing re-renders). It’s used later as a “don’t click twice” lock.
  const loadingMoreRef = useRef(false);
  const {
    data, // Contains the fetched data, including all pages of results.
    fetchNextPage, // 	Requests the next page.
    hasNextPage, // 	Indicates whether another page is available.
    ...query
  } = useInfiniteQuery({
    queryKey: feedQueryKey(user?.id ?? null), //  Identifies the cached query.
    queryFn: ({ pageParam }) => feedService.getFeed({ cursor: pageParam }), // Fetches one page of data.
    initialPageParam: null as string | null, // Defines the parameter for the first page( null indicates the first page).
    // Determines the parameter for the next page, or returns undefined when there are no more pages.
    getNextPageParam: (lastPage) => { 
      const { hasMore, nextCursor } = lastPage.pagination;
      return hasMore && nextCursor !== null ? nextCursor : undefined;
    },
    // Only run the query after auth finished loading and a user exists. No login, no feed.
    enabled: !isAuthLoading && user !== null,
    staleTime: FEED_QUERY_STALE_TIME,
    retry: false,
  });
/*
4. Removing duplicate posts
const posts = useMemo(() => { ... }, [data]);

The data arrives as many pages: [page1, page2, page3...]. This code:

Loops through every post in every page.
Keeps a Set of post IDs already seen.
Adds a post to the final list only if its ID is new.

Why? New posts may be added while the user scrolls, which can shift pages and cause the same post to show up twice. This prevents that.

useMemo means this work is only redone when data changes, not on every render.

*/
  // Contains all fetched page responses.
  const posts = useMemo(() => {
    // Create a Set to track seen post IDs and an array to store unique posts.
    const seenPostIds = new Set<number>();
    // Create an array to store unique posts.
    const uniquePosts: FeedPost[] = [];
    // Iterate through each page of data and each post within that page.
    for (const page of data?.pages ?? []) {
      for (const post of page.data) {
        if (!seenPostIds.has(post.id)) {
          seenPostIds.add(post.id);
          uniquePosts.push(post);
        }
      }
    }

    return uniquePosts;
  }, [data]);

/*
This function is called when the user nears the bottom of the list. It first checks three things and stops if any is true:
- There are no more pages.
- A page is already loading (React Query’s flag).
- The ref lock is on (extra protection, because state flags update slightly late and fast scrolling could trigger two requests at once).
Otherwise it turns the lock on, fetches the next page, and always turns the lock off afterward (finally runs even if an error happens).
*/  
  const loadMore = useCallback(async () => {
    // isFetchingNextPage	=> Indicates whether the next page is currently loading.
    if (!hasNextPage || query.isFetchingNextPage || loadingMoreRef.current) {
      return;
    }

    loadingMoreRef.current = true;
    try {
      await fetchNextPage();
    } finally {
      loadingMoreRef.current = false;
    }
  }, [fetchNextPage, hasNextPage, query.isFetchingNextPage]);

  return {
    ...query, // loading, error, refetch, etc.
    posts, // clean, de-duplicated list
    hasMore: hasNextPage ?? false, // true/false: is there more to load?
    isLoadingMore: query.isFetchingNextPage, // true while the next page loads
    loadMore, // function to load the next page
  };
}
/*
  The whole flow in one picture
  User logs in → feed query starts.
  First page loads (cursor = null).
  Posts from all pages are merged and de-duplicated.
  User scrolls down → your component calls loadMore().
  Next page loads using the nextCursor.
  Repeat until the server says hasMore: false.
*/