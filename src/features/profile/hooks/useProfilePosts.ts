import { useInfiniteQuery } from '@tanstack/react-query';
import { profileService } from '@/features/profile/api/profile.service';
import type { ProfilePostTab } from '@/features/profile/types/profile.types';

export function useProfilePosts(
  userId: number | null,
  tab: ProfilePostTab,
) {
  return useInfiniteQuery({
    queryKey: ['profile-posts', userId, tab],
    queryFn: ({ pageParam }) => {
      if (userId === null) {
        throw new Error('A profile user ID is required');
      }
      return profileService.getProfilePosts(userId, tab, pageParam);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? lastPage.pagination.nextCursor ?? undefined
        : undefined,
    enabled: userId !== null,
    retry: false,
  });
}
