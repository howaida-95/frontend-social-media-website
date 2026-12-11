import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { feedService } from '@/features/feed/api/feed.service';
import { feedQueryKey } from '@/features/feed/hooks/useFeed';
import type { FeedPost, FeedResponse } from '@/features/feed/types/feed.types';
import { useAuth } from '@/features/auth/hooks/useAuth';

interface LikeVariables {
  postId: number;
  liked: boolean;
}

interface LikeContext {
  previousValue: Pick<FeedPost, 'likedByMe' | 'likeCount'> | undefined;
}

export function usePostLike() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey = feedQueryKey(user?.id ?? null);

  const mutation = useMutation<void, Error, LikeVariables, LikeContext>({
    mutationFn: async ({ postId, liked }) => {
      if (liked) {
        await feedService.unlikePost(postId);
      } else {
        await feedService.likePost(postId);
      }
    },
    onMutate: async ({ postId, liked }) => {
      await queryClient.cancelQueries({ queryKey });
      const feed = queryClient.getQueryData<InfiniteData<FeedResponse>>(queryKey);
      const previousValue = feed?.pages
        .flatMap((page) => page.data)
        .find((post) => post.id === postId);

      queryClient.setQueryData<InfiniteData<FeedResponse>>(queryKey, (feed) => {
        if (!feed) {
          return feed;
        }

        return {
          ...feed,
          pages: feed.pages.map((page) => ({
            ...page,
            data: page.data.map((post: FeedPost) =>
              post.id === postId
                ? {
                    ...post,
                    likedByMe: !liked,
                    likeCount: Math.max(0, post.likeCount + (liked ? -1 : 1)),
                  }
                : post,
            ),
          })),
        };
      });

      return {
        previousValue: previousValue
          ? {
              likedByMe: previousValue.likedByMe,
              likeCount: previousValue.likeCount,
            }
          : undefined,
      };
    },
    onError: (_error, { postId }, context) => {
      if (context?.previousValue) {
        queryClient.setQueryData<InfiniteData<FeedResponse>>(queryKey, (feed) => {
          if (!feed) {
            return feed;
          }

          return {
            ...feed,
            pages: feed.pages.map((page) => ({
              ...page,
              data: page.data.map((post) =>
                post.id === postId
                  ? { ...post, ...context.previousValue }
                  : post,
              ),
            })),
          };
        });
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['profile-posts'] });
    },
  });

  return {
    isPending: mutation.isPending,
    error: mutation.error,
    toggleLike: (post: FeedPost) => {
      if (!mutation.isPending) {
        mutation.mutate({ postId: post.id, liked: post.likedByMe });
      }
    },
  };
}