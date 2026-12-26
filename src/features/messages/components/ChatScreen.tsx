
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ImagePlus, LoaderCircle, Send, X } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { MessageAvatar } from "@/features/messages/components/MessageAvatar";
import { messageService } from "@/features/messages/api/message.service";
import { useMessageEvents } from "@/features/messages/hooks/useMessageEvents";
import {
  flattenConversationPages,
  flattenMessagePages,
  useConversationMessages,
  useConversations,
  useMarkConversationRead,
  useSendMessage,
} from "@/features/messages/hooks/useMessages";
import type {
  MessageItem,
  MessageUser,
} from "@/features/messages/types/message.types";
import { ROUTES } from "@/constants";

interface ChatLocationState {
  peer?: MessageUser;
}

const formatMessageTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(date);
};

const formatFullDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
};

function ChatScreen() {
  const { id } = useParams<{ id: string }>();
  const peerId = id && /^[1-9]\d*$/.test(id) ? Number(id) : null;
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const routePeer = (location.state as ChatLocationState | null)?.peer;
  const conversationQuery = useConversations(user?.id ?? null);
  const threadQuery = useConversationMessages(user?.id ?? null, peerId);
  const conversations = flattenConversationPages(conversationQuery.data?.pages);
  const messages = useMemo(
    () => flattenMessagePages(threadQuery.data?.pages),
    [threadQuery.data?.pages],
  );
  const conversation = conversations.find((item) => item.peer.id === peerId);
  const inferredPeer = messages.find(
    (message) => message.senderId !== user?.id && message.sender,
  )?.sender;
  const peer = routePeer ?? conversation?.peer ?? inferredPeer;
  const peerName = peer
    ? `${peer.firstName} ${peer.lastName}`.trim() || peer.username
    : "Conversation";
  const { isConnected } = useMessageEvents();
  const sendMessage = useSendMessage(user?.id ?? null, peerId ?? 0);
  const {
    mutate: markConversationRead,
    isPending: isMarkingRead,
  } = useMarkConversationRead(user?.id ?? null, peerId ?? 0);
  const [text, setText] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [sendError, setSendError] = useState("");
  const messageListRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(
    () => () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    },
    [imagePreview],
  );

  useEffect(() => {
    if (peerId === null || !user?.id) {
      return;
    }
    const hasUnreadIncoming = messages.some(
      (message) => message.senderId === peerId && !message.isRead,
    );
    if (hasUnreadIncoming && !isMarkingRead) {
      markConversationRead();
    }
  }, [isMarkingRead, markConversationRead, messages, peerId, user?.id]);

  useEffect(() => {
    const messageList = messageListRef.current;
    if (messageList && lastMessageId !== undefined) {
      messageList.scrollTop = messageList.scrollHeight;
    }
  }, [lastMessageId]);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (file) {
      setSelectedImage(file);
      setImagePreview(URL.createObjectURL(file));
      setSendError("");
    }
    event.target.value = "";
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const messageText = text.trim();
    if (
      peerId === null ||
      (!messageText && !selectedImage) ||
      sendMessage.isPending ||
      isUploading
    ) {
      return;
    }

    setSendError("");
    try {
      let uploadId: number | undefined;
      if (selectedImage) {
        setIsUploading(true);
        const upload = await messageService.uploadImage(selectedImage);
        uploadId = upload.uploadId;
        setIsUploading(false);
      }
      await sendMessage.mutateAsync({
        ...(messageText ? { text: messageText } : {}),
        ...(uploadId ? { uploadId } : {}),
      });
      setText("");
      setSelectedImage(null);
      setImagePreview(null);
      requestAnimationFrame(() => {
        if (messageListRef.current) {
          messageListRef.current.scrollTop =
            messageListRef.current.scrollHeight;
        }
      });
    } catch (error) {
      setIsUploading(false);
      setSendError(
        error instanceof Error ? error.message : "Message could not be sent.",
      );
    }
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const loadOlderMessages = async () => {
    const list = messageListRef.current;
    if (!list || !threadQuery.hasNextPage || threadQuery.isFetchingNextPage) {
      return;
    }
    const oldHeight = list.scrollHeight;
    const oldTop = list.scrollTop;
    await threadQuery.fetchNextPage();
    requestAnimationFrame(() => {
      const currentList = messageListRef.current;
      if (currentList) {
        currentList.scrollTop =
          oldTop + currentList.scrollHeight - oldHeight;
      }
    });
  };

  if (peerId === null) {
    return (
      <section role="alert" className="rounded-lg bg-white p-6 text-center">
        <h1 className="text-lg font-semibold">Invalid conversation</h1>
        <Link to={ROUTES.MESSAGES} className="btn btn-primary mt-4">
          Back to messages
        </Link>
      </section>
    );
  }

  return (
    <section className="-m-4 flex h-[calc(100dvh-5rem)] min-h-0 flex-col bg-(--color-surface-muted) sm:-m-4 lg:-m-6 lg:h-[calc(100dvh-3rem)]">
      <header className="z-10 flex min-h-14 shrink-0 items-center gap-3 border-b border-(--color-border) bg-white px-4 py-2 shadow-sm sm:px-6">
        <button
          type="button"
          aria-label="Back to messages"
          onClick={() => navigate(ROUTES.MESSAGES)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-(--color-neutral-500) hover:bg-(--color-surface-muted) lg:hidden"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        {peer ? (
          <Link
            to={ROUTES.PROFILE_SINGLE.replace(":id", String(peer.id))}
            className="flex min-w-0 items-center gap-2.5"
          >
            <MessageAvatar user={peer} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-(--color-content)">
                {peerName}
              </span>
              <span className="block truncate text-xs text-content-muted">
                @{peer.username}
              </span>
            </span>
          </Link>
        ) : (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="h-9 w-9 rounded-full bg-(--color-neutral-100)" />
            <span>
              <span className="block text-sm font-semibold">{peerName}</span>
              <span className="text-xs text-content-muted">Loading profile</span>
            </span>
          </div>
        )}
        <div className="ml-auto hidden text-xs text-content-muted sm:block" role="status">
          {isConnected ? "Connected" : "Reconnecting…"}
        </div>
      </header>

      <div
        ref={messageListRef}
        aria-label={`Conversation with ${peerName}`}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8"
      >
        {threadQuery.hasNextPage ? (
          <div className="mb-5 text-center">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={threadQuery.isFetchingNextPage}
              onClick={() => void loadOlderMessages()}
            >
              {threadQuery.isFetchingNextPage
                ? "Loading earlier messages…"
                : "Load earlier messages"}
            </button>
          </div>
        ) : null}

        {threadQuery.isPending ? (
          <div role="status" className="py-8 text-center text-sm text-content-muted">
            Loading conversation…
          </div>
        ) : threadQuery.isError && messages.length === 0 ? (
          <div role="alert" className="mx-auto mt-10 max-w-md text-center">
            <p className="text-sm text-content-muted">
              {threadQuery.error instanceof Error
                ? threadQuery.error.message
                : "Conversation could not be loaded."}
            </p>
            <button
              type="button"
              className="btn btn-outline mt-3"
              onClick={() => void threadQuery.refetch()}
            >
              Try again
            </button>
          </div>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-content-muted">
            Say hello to {peerName}.
          </p>
        ) : (
          <ol className="mx-auto flex w-full max-w-4xl flex-col gap-3">
            {messages.map((message: MessageItem) => {
              const ownMessage = message.senderId === user?.id;
              return (
                <li
                  key={message.id}
                  className={`flex ${ownMessage ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[65%] ${
                      ownMessage ? "items-end" : "items-start"
                    } flex flex-col`}
                  >
                    {message.imageUrl ? (
                      <a
                        href={message.imageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`mb-1 block overflow-hidden rounded-xl border border-(--color-border) bg-white p-1 shadow-card ${
                          ownMessage ? "rounded-br-sm" : "rounded-bl-sm"
                        }`}
                      >
                        <img
                          src={message.imageUrl}
                          alt="Image sent in message"
                          className="max-h-80 max-w-full rounded-lg object-contain"
                        />
                      </a>
                    ) : null}
                    {message.text ? (
                      <p
                        className={`whitespace-pre-wrap break-words rounded-xl px-3.5 py-2.5 text-sm shadow-card ${
                          ownMessage
                            ? "rounded-br-sm bg-(--color-primary) text-white"
                            : "rounded-bl-sm border border-(--color-border) bg-white text-(--color-content)"
                        }`}
                      >
                        {message.text}
                      </p>
                    ) : null}
                    <time
                      dateTime={message.createdAt}
                      title={formatFullDate(message.createdAt)}
                      className="mt-1 px-1 text-[11px] text-content-muted"
                    >
                      {formatMessageTime(message.createdAt)}
                      {ownMessage && message.isRead ? " · Read" : ""}
                    </time>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <form
        onSubmit={(event) => void handleSend(event)}
        className="shrink-0 border-t border-(--color-border) bg-white px-3 py-3 sm:px-6 sm:py-4"
      >
        {sendError ? (
          <p role="alert" className="mx-auto mb-2 max-w-3xl text-sm text-red-600">
            {sendError}
          </p>
        ) : null}
        {selectedImage && imagePreview ? (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-3 rounded-md bg-(--color-surface-muted) p-2">
            <img
              src={imagePreview}
              alt="Selected image preview"
              className="h-12 w-12 rounded object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-sm">
              {selectedImage.name}
            </span>
            <button
              type="button"
              className="btn-icon"
              aria-label="Remove selected image"
              onClick={() => {
                setSelectedImage(null);
                setImagePreview(null);
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-full border border-(--color-border) bg-white p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-indigo-100">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleComposerKeyDown}
            rows={1}
            maxLength={5000}
            aria-label="Type a message"
            placeholder="Type a message..."
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-y bg-transparent px-2.5 py-2 text-sm text-(--color-content) outline-none placeholder:text-neutral-400"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Choose an image"
            onChange={handleImageChange}
          />
          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-(--color-neutral-400) hover:bg-(--color-surface-muted) hover:text-(--color-primary) focus-visible:outline-2 focus-visible:outline-(--color-primary)"
            aria-label="Attach image"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="h-5 w-5" />
          </button>
          <button
            type="submit"
            disabled={
              (!text.trim() && !selectedImage) ||
              sendMessage.isPending ||
              isUploading
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--color-primary) text-white transition-colors hover:bg-(--color-primary-dark) disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Send message"
          >
            {sendMessage.isPending || isUploading ? (
              <LoaderCircle className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </button>
        </div>
        <p className="mt-1 text-center text-[11px] text-content-muted">
          Press Enter to send · Shift + Enter for a new line
        </p>
      </form>
    </section>
  );
}

export default ChatScreen;
