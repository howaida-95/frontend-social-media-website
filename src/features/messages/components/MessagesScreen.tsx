
import { Link, useNavigate } from "react-router-dom";
import { Eye, MessageSquare, RefreshCw } from "lucide-react";
import { ROUTES } from "@/constants";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { MessageAvatar } from "@/features/messages/components/MessageAvatar";
import { useMessageEvents } from "@/features/messages/hooks/useMessageEvents";
import {
  flattenConversationPages,
  useConversations,
} from "@/features/messages/hooks/useMessages";
import type { Conversation } from "@/features/messages/types/message.types";

// This function determines what name should appear in the conversation list.
function getDisplayName(conversation: Conversation) {
  const { peer } = conversation;
  return `${peer.firstName} ${peer.lastName}`.trim() || peer.username;
}

// This function decides what text should appear below the user's name.
function getLatestPreview(conversation: Conversation) {
  const { latestMessage } = conversation;
  if (latestMessage.text) {
    return latestMessage.text;
  }
  return latestMessage.imageUrl || latestMessage.uploadId
    ? "Shared an image"
    : "Start a conversation";
}

function MessagesScreen() {
  //  Get the authenticated user
  const { user, isLoading: isAuthLoading } = useAuth();
  // Get navigation functionality
  const navigate = useNavigate();
  /*
  useConversations fetches conversation data and manages:
  Loading states.
  Error states.
  Cached data.
  Pagination.
  Refetching.
  */
  const query = useConversations(user?.id ?? null);
  /*
  Initialize real-time events (establishes a socket connection.)
  Important: You don't need to manually call useMessageEvents() again when a message arrives.
  The hook is already listening.
  Also, because you're not using its returned isConnected value, you're using it here for its side effects.
  Because the hook performs an action beyond returning data.
  It:

Creates a Socket.IO connection.
Registers event listeners.
Listens for incoming messages.
Invalidates TanStack Query caches.
Cleans up the connection when necessary.
These actions are called side effects.
=> A side effect means your code does something outside simply calculating and returning a value.
  */
  useMessageEvents();
  // Flatten the paginated conversations
  const conversations = flattenConversationPages(query.data?.pages);


  // This function opens the chat with a particular user.
  const openConversation = (conversation: Conversation) => {
    navigate(ROUTES.CHAT.replace(":id", String(conversation.peer.id)), {
      state: { peer: conversation.peer },
    });
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-(--color-content)">
          Messages
        </h1>
        <p className="mt-1 text-sm text-content-muted">
          Talk to your friends and family
        </p>
      </header>

      {query.isPending || isAuthLoading ? (
        <div aria-label="Loading conversations" aria-busy="true" className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="flex animate-pulse items-center gap-4 rounded-lg border border-(--color-border) bg-(--color-surface) p-5 shadow-card"
            >
              <div className="h-12 w-12 rounded-full bg-(--color-neutral-100)" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 rounded bg-(--color-neutral-100)" />
                <div className="h-3 w-24 rounded bg-(--color-neutral-100)" />
                <div className="h-3 w-4/5 rounded bg-(--color-neutral-100)" />
              </div>
            </div>
          ))}
          <span className="sr-only">Loading conversations</span>
        </div>
      ) : query.isError && conversations.length === 0 ? (
        <section
          role="alert"
          className="rounded-lg border border-(--color-border) bg-(--color-surface) p-6 text-center shadow-card"
        >
          <h2 className="text-lg font-semibold text-(--color-content)">
            Messages couldn’t load
          </h2>
          <p className="mt-2 text-sm text-content-muted">
            {query.error instanceof Error
              ? query.error.message
              : "Check your connection and try again."}
          </p>
          <button
            type="button"
            className="btn btn-primary mt-4 gap-2"
            onClick={() => void query.refetch()}
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </section>
      ) : conversations.length === 0 ? (
        <section className="rounded-lg border border-(--color-border) bg-(--color-surface) p-8 text-center shadow-card">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-(--color-primary)">
            <MessageSquare className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-(--color-content)">
            No messages yet
          </h2>
          <p className="mt-2 text-sm text-content-muted">
            Find people to connect with and start a conversation.
          </p>
          <Link to={ROUTES.DISCOVER} className="btn btn-primary mt-4">
            Discover people
          </Link>
        </section>
      ) : (
        <div className="space-y-3">
          {conversations.map((conversation) => {
            const displayName = getDisplayName(conversation);
            return (
              <article
                key={conversation.id}
                className="flex items-center gap-3 rounded-lg border border-(--color-border) bg-(--color-surface) p-4 shadow-card transition-shadow hover:shadow-md sm:gap-4 sm:p-5"
              >
                <button
                  type="button"
                  className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
                  aria-label={`Open chat with ${displayName}`}
                  onClick={() => openConversation(conversation)}
                >
                  <MessageAvatar user={conversation.peer} size="md" />
                </button>
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => openConversation(conversation)}
                >
                  <span className="block truncate text-sm font-semibold text-(--color-content)">
                    {displayName}
                  </span>
                  <span className="block truncate text-xs text-content-muted">
                    @{conversation.peer.username}
                  </span>
                  <span className="mt-1 block truncate text-sm text-(--color-content)">
                    {conversation.peer.bio ||
                      getLatestPreview(conversation)}
                  </span>
                  {conversation.peer.bio ? (
                    <span className="mt-0.5 block truncate text-xs text-content-muted">
                      {getLatestPreview(conversation)}
                    </span>
                  ) : null}
                </button>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    className="relative flex h-9 w-9 items-center justify-center rounded-sm bg-(--color-surface-muted) text-(--color-neutral-600) hover:bg-indigo-50 hover:text-(--color-primary)"
                    aria-label={`Message ${displayName}`}
                    onClick={() => openConversation(conversation)}
                  >
                    <MessageSquare className="h-4 w-4" />
                    {conversation.unreadCount > 0 ? (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-(--color-primary) px-1 text-[10px] font-semibold text-white">
                        {conversation.unreadCount > 99
                          ? "99+"
                          : conversation.unreadCount}
                      </span>
                    ) : null}
                  </button>
                  <Link
                    to={ROUTES.PROFILE_SINGLE.replace(
                      ":id",
                      String(conversation.peer.id),
                    )}
                    className="flex h-9 w-9 items-center justify-center rounded-sm bg-(--color-surface-muted) text-(--color-neutral-600) hover:bg-indigo-50 hover:text-(--color-primary)"
                    aria-label={`View ${displayName}'s profile`}
                  >
                    <Eye className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            );
          })}
          {query.hasNextPage ? (
            <button
              type="button"
              className="btn btn-outline mx-auto mt-2"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? "Loading…" : "Load more"}
            </button>
          ) : null}
          {query.isError ? (
            <p role="alert" className="text-center text-sm text-red-600">
              Couldn’t refresh conversations. Your loaded conversations are still available.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default MessagesScreen;
