import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { messageService } from "@/features/messages/api/message.service";
import type {
  Conversation,
  MessageItem,
} from "@/features/messages/types/message.types";

const MESSAGE_STALE_TIME = 15_000;

export const conversationsQueryKey = (userId: number | null) =>
  ["messages", "conversations", userId] as const;

export const conversationQueryKey = (
  userId: number | null,
  peerId: number | null,
) => ["messages", "thread", userId, peerId] as const;

/*
return the following 
{
  data,
  error,
  isLoading,
  isError,
  isFetching,
  isFetchingNextPage,
  hasNextPage,
  fetchNextPage,
  isSuccess,
  status,
}
*/
export function useConversations(userId: number | null) {
  return useInfiniteQuery({
    queryKey: conversationsQueryKey(userId),
    queryFn: ({ pageParam }) => messageService.getConversations(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? (lastPage.pagination.nextCursor ?? undefined)
        : undefined,
    enabled: userId !== null,
    staleTime: MESSAGE_STALE_TIME,
    retry: false,
  });
}

export function useConversationMessages(
  userId: number | null,
  peerId: number | null,
) {
  return useInfiniteQuery({
    queryKey: conversationQueryKey(userId, peerId),
    queryFn: ({ pageParam }) => {
      if (peerId === null) {
        throw new Error("A conversation participant is required");
      }
      return messageService.getMessages(peerId, pageParam);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? (lastPage.pagination.nextCursor ?? undefined)
        : undefined,
    enabled: userId !== null && peerId !== null,
    staleTime: MESSAGE_STALE_TIME,
    retry: false,
  });
}

export function useSendMessage(userId: number | null, peerId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { text?: string; uploadId?: number }) =>
      messageService.sendMessage(peerId, payload),
    onSuccess: async (message) => {
      const threadKey = conversationQueryKey(userId, peerId);
      // Update the query data for the conversation thread to include the new message
      queryClient.setQueryData<
        | {
            pages: Array<{
              data: MessageItem[];
              pagination: { nextCursor: string | null; hasMore: boolean };
            }>;
            pageParams: Array<string | null>;
          }
        | undefined
      >(threadKey, (current) => {
        if (!current) {
          return current;
        }
        const firstPage = current.pages[0];
        if (!firstPage || firstPage.data.some((item) => item.id === message.id)) {
          return current;
        }
        return {
          ...current,
          pages: [
            {
              ...firstPage,
              data: [...firstPage.data, message],
            },
            ...current.pages.slice(1),
          ],
        };
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: conversationsQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: threadKey }),
      ]);
    },
  });
}

export function useMarkConversationRead(userId: number | null, peerId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => messageService.markConversationRead(peerId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: conversationsQueryKey(userId),
      });
      await queryClient.invalidateQueries({
        queryKey: conversationQueryKey(userId, peerId),
      });
    },
  });
}

/*
Combines paginated conversation results into one array.
query.data = {
  pages: [
    {
      data: [
        { id: 1, peer: { username: "john" } },
        { id: 2, peer: { username: "sarah" } }
      ],
      pagination: {nextCursor: null, hasMore: false}
      success: true
    },
    {
      data: [
        { id: 3, peer: { username: "mike" } },
        { id: 4, peer: { username: "anna" } }
      ],
      pagination: {nextCursor: null, hasMore: false}
      success: true
    }
  ]
};
*/
export function flattenConversationPages(
  pages: Array<{ data: Conversation[] }> | undefined,
): Conversation[] {
  const seen = new Set<number>();
  return (pages ?? []).flatMap((page) =>
    page.data.filter((conversation) => {
      if (seen.has(conversation.id)) {
        return false;
      }
      seen.add(conversation.id);
      return true;
    }),
  );
}

export function flattenMessagePages(
  pages: Array<{ data: MessageItem[] }> | undefined,
): MessageItem[] {
  const messages = new Map<number, MessageItem>();
  for (const page of pages ?? []) {
    for (const message of page.data) {
      messages.set(message.id, message);
    }
  }
  return [...messages.values()].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
      a.id - b.id,
  );
}
