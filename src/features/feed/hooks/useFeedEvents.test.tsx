import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useFeedEvents } from '@/features/feed/hooks/useFeedEvents';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { createTestQueryClient, createWrapper } from '../test-utils';

// EDGES: the SSE connection, time, and who is logged in.
vi.mock('@/features/auth/hooks/useAuth', () => ({ useAuth: vi.fn() }));

/**
 * A fake EventSource we control from the test.
 * `emit('post.liked')` pretends the server just pushed that event.
 */
class FakeEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;
  static instances: FakeEventSource[] = [];

  url: string;
  options?: EventSourceInit;
  readyState = FakeEventSource.CONNECTING;
  close = vi.fn(() => {
    this.readyState = FakeEventSource.CLOSED;
  });
  private listeners = new Map<string, Set<(e: Event) => void>>();

  constructor(url: string, options?: EventSourceInit) {
    this.url = url;
    this.options = options;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, fn: (e: Event) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn);
  }

  hasListener(type: string) {
    return (this.listeners.get(type)?.size ?? 0) > 0;
  }

  emit(type: string) {
    this.listeners.get(type)?.forEach((fn) => fn(new Event(type)));
  }
}

const ALL_EVENT_TYPES = [
  'post.created',
  'post.updated',
  'post.deleted',
  'post.liked',
  'post.unliked',
  'comment.created',
  'comment.updated',
  'comment.deleted',
];

const lastSource = () =>
  FakeEventSource.instances[FakeEventSource.instances.length - 1];

function loggedInAs(id: number | null, isLoading = false) {
  vi.mocked(useAuth).mockReturnValue({
    user: id === null ? null : { id },
    isLoading,
  } as ReturnType<typeof useAuth>);
}

function renderEvents() {
  const queryClient = createTestQueryClient();
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const hook = renderHook(() => useFeedEvents(), {
    wrapper: createWrapper(queryClient),
  });
  return { queryClient, invalidate, ...hook };
}

describe('useFeedEvents', () => {
  // hide the hook's dev-only console.debug logs (kept for the whole file)
  vi.spyOn(console, 'debug').mockImplementation(() => {});

  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
    vi.stubEnv('VITE_API_URL', 'https://api.example.com/');
    vi.useFakeTimers();
    loggedInAs(1);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  describe('opening the connection', () => {
    it('does not connect while auth is loading', () => {
      loggedInAs(null, true);

      const { result } = renderEvents();

      expect(FakeEventSource.instances).toHaveLength(0);
      expect(result.current.status).toBe('disconnected');
    });

    it('does not connect when logged out', () => {
      loggedInAs(null);

      const { result } = renderEvents();

      expect(FakeEventSource.instances).toHaveLength(0);
      expect(result.current.isDisconnected).toBe(true);
    });

    it('connects to /feed/events with credentials and no double slash', () => {
      renderEvents();

      expect(FakeEventSource.instances).toHaveLength(1);
      expect(lastSource().url).toBe('https://api.example.com/feed/events');
      expect(lastSource().options).toEqual({ withCredentials: true });
    });

    it('listens for all 8 feed event types', () => {
      renderEvents();

      for (const type of ALL_EVENT_TYPES) {
        expect(lastSource().hasListener(type), type).toBe(true);
      }
    });
  });

  describe('connection status', () => {
    it('becomes "connected" when the connection opens', () => {
      const { result } = renderEvents();

      act(() => lastSource().emit('open'));

      expect(result.current.status).toBe('connected');
      expect(result.current.isConnected).toBe(true);
    });

    it('is "connecting" after an error while the browser is retrying', () => {
      const { result } = renderEvents();
      act(() => lastSource().emit('open'));

      act(() => {
        lastSource().readyState = FakeEventSource.CONNECTING;
        lastSource().emit('error');
      });

      expect(result.current.status).toBe('connecting');
      expect(result.current.isConnecting).toBe(true);
    });

    it('is "disconnected" after an error when the connection is closed for good', () => {
      const { result } = renderEvents();
      act(() => lastSource().emit('open'));

      act(() => {
        lastSource().readyState = FakeEventSource.CLOSED;
        lastSource().emit('error');
      });

      expect(result.current.status).toBe('disconnected');
    });
  });

  describe('refreshing the feed when events arrive', () => {
    it('does not run a recovery fetch for the initial connection', () => {
      const { invalidate } = renderEvents();

      act(() => lastSource().emit('open'));

      expect(invalidate).not.toHaveBeenCalled();
    });

    it('synchronizes through REST when the SSE connection reconnects', () => {
      const { invalidate } = renderEvents();
      const source = lastSource();

      act(() => source.emit('open'));
      invalidate.mockClear();

      act(() => {
        source.readyState = FakeEventSource.CONNECTING;
        source.emit('error');
      });
      act(() => source.emit('open'));

      expect(invalidate).toHaveBeenCalledTimes(1);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['feed', 1] });
    });

    it.each(ALL_EVENT_TYPES)('%s refreshes the feed cache', (type) => {
      const { invalidate } = renderEvents();

      act(() => lastSource().emit(type));
      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(invalidate).toHaveBeenCalledTimes(1);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['feed', 1] });
    });

    it('waits for the debounce delay before refreshing', () => {
      const { invalidate } = renderEvents();

      act(() => lastSource().emit('post.created'));
      act(() => {
        vi.advanceTimersByTime(299);
      });

      expect(invalidate).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(invalidate).toHaveBeenCalledTimes(1);
    });

    it('merges a burst of events into ONE refresh', () => {
      const { invalidate } = renderEvents();

      act(() => {
        lastSource().emit('post.liked');
        vi.advanceTimersByTime(100);
        lastSource().emit('comment.created');
        vi.advanceTimersByTime(100);
        lastSource().emit('post.created');
        vi.advanceTimersByTime(100);
        lastSource().emit('post.updated');
        vi.advanceTimersByTime(100);
        lastSource().emit('post.deleted');
      });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(invalidate).toHaveBeenCalledTimes(1);
    });

    it('refreshes again for events that arrive after a quiet period', () => {
      const { invalidate } = renderEvents();

      act(() => lastSource().emit('post.created'));
      act(() => {
        vi.advanceTimersByTime(300);
      });
      act(() => lastSource().emit('post.liked'));
      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(invalidate).toHaveBeenCalledTimes(2);
    });
  });

  describe('cleanup', () => {
    it('closes the connection when the component unmounts', () => {
      const { unmount } = renderEvents();
      const source = lastSource();

      unmount();

      expect(source.close).toHaveBeenCalledTimes(1);
    });

    it('cancels a pending refresh when the component unmounts', () => {
      const { invalidate, unmount } = renderEvents();
      act(() => lastSource().emit('post.created'));

      unmount();
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      expect(invalidate).not.toHaveBeenCalled();
    });

    it('closes the old connection and opens a new one when the user changes', () => {
      const queryClient = createTestQueryClient();
      const { rerender } = renderHook(() => useFeedEvents(), {
        wrapper: createWrapper(queryClient),
      });
      const first = lastSource();

      loggedInAs(2);
      rerender();

      expect(first.close).toHaveBeenCalledTimes(1);
      expect(FakeEventSource.instances).toHaveLength(2);
    });

    it('closes the connection when the user logs out', () => {
      const queryClient = createTestQueryClient();
      const { rerender, result } = renderHook(() => useFeedEvents(), {
        wrapper: createWrapper(queryClient),
      });
      const source = lastSource();
      act(() => source.emit('open'));

      loggedInAs(null);
      rerender();

      expect(source.close).toHaveBeenCalled();
      expect(result.current.status).toBe('disconnected');
    });
  });
});
