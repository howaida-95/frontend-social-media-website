/*
Your current approach:
======================
User A sends a message.
Backend saves the message.
Backend emits message:new.
User B receives the event.
User B invalidates the conversation query.
TanStack Query refetches messages.
UI displays the new message.


Optimistic approach:
=====================
User A sends a message.
Frontend immediately displays the message.
Backend processes the request.
If successful, confirm the update.
If unsuccessful, roll back the cached change.
*/

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
/*
useQueryClient: Gives you access to TanStack Query's cache so you can invalidate or update queries.
*/
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  conversationQueryKey, // The list of conversations for a user.
  conversationsQueryKey, // Messages inside a particular conversation.
} from "@/features/messages/hooks/useMessages";
import type { MessageItem } from "@/features/messages/types/message.types";

interface MessageReadEvent {
  readerId: number;
  peerId: number;
  readThroughMessageId: number;
}

/*
is responsible for listening to real-time messaging events using Socket.IO and 
keeping TanStack Query's cache synchronized with the server.
*/
export function useMessageEvents() {
  // You shouldn't establish a user-specific socket connection before knowing which user is authenticated.
  const { user, isLoading } = useAuth();
  const queryClient = useQueryClient();
  // Stores whether the socket is currently connected.
  const [isConnected, setIsConnected] = useState(false);
  //  Gets the user's ID if the user exists.
  const userId = user?.id ?? null;

/*
useEffect 
 Creates and manages the Socket.IO connection when the component mounts or dependencies change.
*/  
  useEffect(() => {
    // check if user authenticated or not 
    if (isLoading || userId === null) {
      return;
    }

    // Determine the backend URL for the Socket.IO connection. It uses the configured API URL if available, otherwise it falls back to the current window's origin. It also removes any trailing "/api/vX" path segments to get the base URL.
    const configuredApiUrl = import.meta.env.VITE_API_URL as
      | string
      | undefined;
    const socketUrl = (configuredApiUrl ?? window.location.origin)
      .replace(/\/api\/v\d+\/?$/, "")
      .replace(/\/$/, "");
    
    // Creates a Socket.IO client connection to your backend.  
    const socket = io(
      socketUrl, //  Backend server address.
      { withCredentials: true } // Allows credentials, such as cookies, to be included in the connection where supported.
    );

    /* 
    Handle connection status
    Socket.IO provides built-in events:
      connect: Fires when the connection is established.
      disconnect: Fires when the connection is lost.
    */
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    // Handle new messages This callback runs whenever the backend emits: ("message:new")
    const onNewMessage = (message: MessageItem) => {
      /*
      The backend might emit an event like:

      {
        id: 150,
        senderId: 20,
        receiverId: 10,
        content: "Hello!",
        createdAt: "2026-12-12T10:00:00Z"
      }
        Check whether the message belongs to the current user
        Because you only care about messages involving the currently authenticated user.
      */
      if (message.senderId !== userId && message.receiverId !== userId) {
        return;
      }
      /*
      This tells TanStack Query that the corresponding cached data 
      might be outdated and should be refetched when appropriate.
      */
      void queryClient.invalidateQueries({
        queryKey: conversationsQueryKey(userId),
      });
      // Find the other participant
      const messagePeerId =
        message.senderId === userId ? message.receiverId : message.senderId;
      // Invalidate the specific conversation thread between the current user and the other participant.
      void queryClient.invalidateQueries({
        queryKey: conversationQueryKey(userId, messagePeerId),
      });
    };

    // Handle read receipts => This callback runs when the backend emits: ("message:read")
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

    // Register the Socket.IO event listeners
    socket.on("connect", onConnect); // Update connection status
    socket.on("disconnect", onDisconnect); // Update connection status
    socket.on("message:new", onNewMessage); // Refresh message and conversation data
    socket.on("message:read", onMessageRead); // Refresh read status and conversation data

    /*
    Cleanup when the component unmounts
    This is the cleanup function returned by useEffect.
    */
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("message:new", onNewMessage);
      socket.off("message:read", onMessageRead);
      socket.disconnect(); // Closes the Socket.IO connection.
      setIsConnected(false);
    };
    /*
    => This tells React when to rerun the effect.
    isLoading => Wait until authentication finishes
    queryClient => Uses the TanStack Query client
    userId => Reconnect when the authenticated user changes
    */
  }, [isLoading, queryClient, userId]);

  return { isConnected };
}
