import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  conversationQueryKey,
  conversationsQueryKey,
} from "@/features/messages/hooks/useMessages";
import type { MessageItem } from "@/features/messages/types/message.types";

interface MessageReadEvent {
  readerId: number;
  peerId: number;
  readThroughMessageId: number;
}

export function useMessageEvents() {
  const { user, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (isLoading || userId === null) {
      return;
    }

    const configuredApiUrl = import.meta.env.VITE_API_URL as
      | string
      | undefined;
    const socketUrl = (configuredApiUrl ?? window.location.origin)
      .replace(/\/api\/v\d+\/?$/, "")
      .replace(/\/$/, "");
    const socket = io(socketUrl, { withCredentials: true });

    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);
    const onNewMessage = (message: MessageItem) => {
      if (message.senderId !== userId && message.receiverId !== userId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: conversationsQueryKey(userId),
      });
      const messagePeerId =
        message.senderId === userId ? message.receiverId : message.senderId;
      void queryClient.invalidateQueries({
        queryKey: conversationQueryKey(userId, messagePeerId),
      });
    };
    const onMessageRead = (event: MessageReadEvent) => {
      if (event.readerId !== userId && event.peerId !== userId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: conversationsQueryKey(userId),
      });
      const messagePeerId =
        event.readerId === userId ? event.peerId : event.readerId;
      void queryClient.invalidateQueries({
        queryKey: conversationQueryKey(userId, messagePeerId),
      });
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("message:new", onNewMessage);
    socket.on("message:read", onMessageRead);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("message:new", onNewMessage);
      socket.off("message:read", onMessageRead);
      socket.disconnect();
      setIsConnected(false);
    };
  }, [isLoading, queryClient, userId]);

  return { isConnected };
}
