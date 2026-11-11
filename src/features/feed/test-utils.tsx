import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FeedPost, FeedResponse } from '@/features/feed/types/feed.types';

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

export function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

export function makePost(overrides: Partial<FeedPost> = {}): FeedPost {
  return {
    id: 1,
    content: 'Hello world',
    createdAt: '2026-01-01T00:00:00.000Z',
    user: {
      id: 100,
      username: 'sara',
      firstName: 'Sara',
      lastName: 'Ali',
      avatar: null,
    },
    postImages: [],
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    ...overrides,
  };
}

export function makePage(
  posts: FeedPost[],
  nextCursor: string | null = null,
  hasMore: boolean = nextCursor !== null,
): FeedResponse {
  return { data: posts, pagination: { nextCursor, hasMore } };
}

export function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
