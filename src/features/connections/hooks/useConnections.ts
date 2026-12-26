import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { connectionService } from '@/features/connections/api/connection.service';
import type { ConnectionListType } from '@/features/connections/types/connection.types';

const connectionKeys = {
  root: ['connections'] as const,
  counts: (userId: number | null) =>
    [...connectionKeys.root, 'counts', userId] as const,
  list: (userId: number | null, type: ConnectionListType) =>
    [...connectionKeys.root, 'list', userId, type] as const,
  discover: (userId: number | null, search: string) =>
    ['discover', userId, search] as const,
};

const invalidateNetworkQueries = async (
  queryClient: ReturnType<typeof useQueryClient>,
  profileUserId?: number,
) => {
  const invalidations = [
    queryClient.invalidateQueries({ queryKey: connectionKeys.root }),
    queryClient.invalidateQueries({ queryKey: ['discover'] }),
  ];
  if (profileUserId !== undefined) {
    invalidations.push(
      queryClient.invalidateQueries({ queryKey: ['profile', profileUserId] }),
      queryClient.invalidateQueries({
        queryKey: ['profile-posts', profileUserId],
      }),
    );
  }
  await Promise.all(invalidations);
};

export function useDiscoverPeople(userId: number | null, search: string) {
  return useInfiniteQuery({
    queryKey: connectionKeys.discover(userId, search),
    queryFn: ({ pageParam }) => connectionService.discover(search, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.nextOffset ?? undefined,
    enabled: userId !== null,
    staleTime: 15_000,
    retry: false,
  });
}

export function useConnectionCounts(userId: number | null) {
  return useQuery({
    queryKey: connectionKeys.counts(userId),
    queryFn: connectionService.getCounts,
    enabled: userId !== null,
    staleTime: 15_000,
    retry: false,
  });
}

export function useConnectionPeople(
  userId: number | null,
  type: ConnectionListType,
) {
  return useInfiniteQuery({
    queryKey: connectionKeys.list(userId, type),
    queryFn: ({ pageParam }) => connectionService.list(type, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.nextOffset ?? undefined,
    enabled: userId !== null,
    staleTime: 15_000,
    retry: false,
  });
}

export function useFollowUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => connectionService.follow(userId),
    onSuccess: (_result, userId) =>
      invalidateNetworkQueries(queryClient, userId),
  });
}

export function useUnfollowUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => connectionService.unfollow(userId),
    onSuccess: (_result, userId) =>
      invalidateNetworkQueries(queryClient, userId),
  });
}

export function useFollowRequestActions() {
  const queryClient = useQueryClient();
  return {
    accept: useMutation({
      mutationFn: (userId: number) => connectionService.acceptRequest(userId),
      onSuccess: () => invalidateNetworkQueries(queryClient),
    }),
    reject: useMutation({
      mutationFn: (userId: number) => connectionService.rejectRequest(userId),
      onSuccess: () => invalidateNetworkQueries(queryClient),
    }),
  };
}
