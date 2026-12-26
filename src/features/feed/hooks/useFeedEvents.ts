
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { feedEndpoints } from '@/features/feed/api/feed.endpoints';
import { feedQueryKey } from '@/features/feed/hooks/useFeed';
import type { ConnectionStatus } from '@/features/feed/types/feed.types';
/*
useFeedEvents(), is responsible for listening to real-time feed events from the backend using Server-Sent Events (SSE)

*/

// as const It tells TypeScript to treat these values as literal types rather than a general string[]
const FEED_EVENT_TYPES = [
  'post.created',
  'post.updated',
  'post.deleted',
  'post.liked',
  'post.unliked',
  'comment.created',
  'comment.updated',
  'comment.deleted',
] as const;

//  It prevents the application from making too many API requests when several events arrive quickly.
// With a 300ms debounce, the timer resets every time a new event arrives.
const DEBOUNCE_MS = 300;

export function useFeedEvents() {
  //  Get authentication information
  const { user, isLoading: isAuthLoading } = useAuth();
  /* 
    useQueryClient() gives you access to React Query's cache management.
    Because we only want to establish the SSE connection when we know which user is authenticated.
  */
  const queryClient = useQueryClient();

  // Initialize the connection status
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');

  // Get the user ID
  const userId = user?.id;

  useEffect(() => {
  /*
  Before creating an SSE connection, the hook checks two conditions.
    - Is authentication still loading?
    - Is there no authenticated user?
    - If either condition is true, the effect stops
    This prevents unnecessary connections for unauthenticated users.
  */  
    if (isAuthLoading || !userId) {
      return;
    }

    const baseUrl =
    // Build the SSE URL
      import.meta.env.VITE_API_URL ?? window.location.origin;

    const eventsUrl =
      `${baseUrl.replace(/\/$/, '')}${feedEndpoints.FEED_EVENTS}`; // replace To remove a trailing slash and avoid URLs like:

    // Create the React Query key => uses query keys to identify cached data.
    const feedKey = feedQueryKey(userId);
    // Initialize variables
    // 1. debounceTimer: Stores the timeout ID so that the previous timeout can be cancelled.
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    // The first open is not a recovery; it follows the initial REST feed request.
    // An error followed by a successful open means missed SSE updates need REST synchronization.
    let needsRecovery = false;
   // Tracks whether the effect has been cleaned up.
    let disposed = false;
    /*
      Create the SSE connection => This is where the real-time connection begins.
      EventSource is a browser API that establishes a Server-Sent Events connection.

      SSE is a communication mechanism where:
      - The client establishes an HTTP connection.
      - The server sends events to the client.
      - The connection remains open.
      - The server can continuously send new events.
    */
    const source = new EventSource(eventsUrl, {
      withCredentials: true,
    });

    // Handling connection events 
    // 1.This function runs when the SSE connection successfully opens.
    const handleOpen = () => {
      if (disposed) return;

      setConnectionStatus('connected');
      if (needsRecovery) {
        needsRecovery = false;
        void queryClient.invalidateQueries({
          queryKey: feedKey,
        });
      }

      if (import.meta.env.DEV) {
        console.debug('[Feed SSE] Connected');
      }
    };

    // 2. This function runs when the SSE connection encounters an error.
    const handleError = () => {
      if (disposed) return;
      if (source.readyState !== EventSource.CLOSED) {
        needsRecovery = true;
      }
      /*
        EventSource has three possible states:
        - CONNECTING (0): The connection is being established or re-established.
        - OPEN (1): The connection is open and ready to receive events.
        - CLOSED (2): The connection has been closed and will not reconnect automatically.
      */
      /*
        If the connection is closed, we set the status to 'disconnected'.
        If it's still trying to connect, we set it to 'connecting'.
      */
      /*
        In development mode, we log the current state of the EventSource connection.
        This helps developers understand what's happening with the SSE connection.    
      */
      setConnectionStatus(
        source.readyState === EventSource.CLOSED
          ? 'disconnected'
          : 'connecting'
      );

      if (import.meta.env.DEV) {
        console.debug(
          '[Feed SSE] Connection error:',
          source.readyState
        );
      }
    };

    /*
      Whenever the backend sends a registered feed event, this function executes.
    */
    const handleEvent = (event: Event) => {
      if (import.meta.env.DEV) {
        console.debug('[Feed SSE] Event:', event.type);
      }

      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
      /*
        If a previous timer exists, cancel it => This schedules a feed invalidation after 300ms.
          React Query marks matching cached queries as stale.
          Active matching queries are normally refetched automatically.
          This means your feed component receives updated data without requiring a manual browser refresh.
          invalidateQueries() does not directly update your feed data. 
          It marks cached data as stale and triggers refetching for active matching queries.
      */
      debounceTimer = setTimeout(() => {
        if (!disposed) {
          void queryClient.invalidateQueries({
            queryKey: feedKey,
          });
        }
      }, DEBOUNCE_MS);
    };

    // Registering event listeners  
    source.addEventListener('open', handleOpen);
    source.addEventListener('error', handleError);

    // This registers the same event handler for all eight feed event types.
    FEED_EVENT_TYPES.forEach((type) => {
      source.addEventListener(type, handleEvent);
    });

    /*
    React executes this cleanup function when:
      - The component unmounts.
      - The effect dependencies change.
      - The effect needs to run again.
    */    
    return () => {
      disposed = true; // Prevents old event handlers and pending callbacks from doing work.

      // Clear the debounce timer  
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      // Close the SSE connection
      source.close();

      if (import.meta.env.DEV) {
        console.debug('[Feed SSE] Disconnected');
      }
    };
  }, [isAuthLoading, userId, queryClient]);

  // Derive status instead of synchronously updating it in an effect.
  const status: ConnectionStatus =
    isAuthLoading || !userId
      ? 'disconnected'
      : connectionStatus;

  return {
    status,
    isConnected: status === 'connected',
    isConnecting: status === 'connecting',
    isDisconnected: status === 'disconnected',
  };
}
