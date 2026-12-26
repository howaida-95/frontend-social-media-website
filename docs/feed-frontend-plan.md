# Feed Frontend Implementation Plan

## Goal

Implement the authenticated home feed to match the supplied feed mockup: a story strip above a chronological stream of post cards, with a supporting right rail on wide screens. Reuse the existing application shell and design tokens, and connect the stream to the backend's cursor-paginated feed API.

## Current state and references

- The protected home route and `MainLayout` already exist; the feed renders within the current shell rather than replacing its navigation.
- `src/pages/Feed.tsx` now renders a responsive feed with loading, empty, retry, and pagination-error states. `src/pages/CreatePost.tsx` remains a placeholder.
- `src/features/feed/` implements cursor-paginated loading, post cards, optimistic likes with rollback, owner-only post/comment edit and delete controls, comments, post sharing, and a disabled story entry point until story routes are mounted.
- The `QueryClientProvider` is mounted in `src/main.tsx`; the Axios client uses the configured API base URL, `withCredentials`, and shared authentication refresh behavior.
- The backend exposes authenticated `GET /feed`, create/update/delete post routes, likes, and comments. The feed response includes author, images, like/comment counts, the current user's like state, and cursor pagination.
- Relevant contracts and UI foundations: [backend post sprint specification](../../backend/docs/2.sprint2.posts.md), [post routes](../../backend/src/modules/posts/post.routes.ts), [feed controller](../../backend/src/modules/posts/post.controller.ts), [main layout](../src/layout/MainLayout.tsx), and [design tokens](../src/styles/tokens.css).

## Scope

### Included

- Responsive feed page content within the existing authenticated layout.
- Story strip presentation matching the mockup, including a create-story entry point and story items when a supported stories API is available.
- Chronological post list with author identity, relative timestamp, text, images, and reaction summary/actions.
- Cursor-based infinite scrolling with an `IntersectionObserver` sentinel and all primary loading, empty, and error states.
- Functional like/unlike actions and comment entry/navigation where backend behavior supports them.
- Feed-specific tests and responsive/accessibility checks.

### Not included in this feed slice

- Implementing the stories backend or story creation/upload workflow. Do not ship fake story data; hide or clearly disable story actions until a real API is available.
- Building the sponsored-ad system or message inbox. The mockup's right-rail cards are layout references; connect recent messages only if an existing supported API is confirmed, otherwise defer those cards rather than inventing data.
- Replacing the global sidebar/navbar or changing authentication/session behavior.
- Rich text authoring, ranking/filter controls, post editing, and deletion unless separately requested.

## API and data contract

Use the shared Axios client and the backend's mounted API path. Confirm the configured base URL/prefix in the running environment before wiring URLs; the route module defines `GET /feed`, while the sprint specification describes it as `GET /api/v1/feed`.

Initial page: `GET /feed?limit=10`  
Next page: `GET /feed?limit=10&cursor=<opaque-nextCursor>`

Expected response:

```ts
interface FeedResponse {
  data: FeedPost[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
  };
}

interface FeedPost {
  id: number;
  content: string;
  createdAt: string;
  user: {
    id: number | string;
    username: string;
    firstName: string;
    lastName: string;
    avatar: string | null;
  };
  postImages: Array<{
    id: number;
    position: number;
    upload: {
      id: number;
      url: string;
      width: number | null;
      height: number | null;
      format: string | null;
    };
  }>;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
}
```

The repository currently serializes image associations as `postImages[].upload`, so use that response shape rather than the simplified `images` field shown in the controller's illustrative comment. Treat `nextCursor` as opaque: retain and return it unchanged. Do not derive a cursor from post IDs or timestamps.

For likes, call the existing `POST /posts/:id/like` and `POST /posts/:id/unlike` routes. Reconcile the returned result with the feed cache if the response contract is available; otherwise optimistically toggle `likedByMe` and `likeCount`, roll back on failure, and surface the error. Use the existing comments routes or navigation to the post detail/comments view only after confirming the supported interaction pattern.

## Proposed frontend structure

```text
src/features/feed/
  api/
    feed.endpoints.ts
    feed.service.ts
  components/
    FeedPostCard.tsx
    FeedPostActions.tsx
    FeedPostList.tsx
    FeedSkeleton.tsx
    StoryTray.tsx
    FeedRightRail.tsx
  hooks/
    useFeed.ts
    usePostLike.ts
  types/
    feed.types.ts
  index.ts
src/pages/Feed.tsx
```

Keep the feature barrel small and follow the existing auth feature's separation of API, types, hooks, and components. Only add components that remain independently understandable/useful; do not create a standalone module for a single trivial element.

## Implementation sequence

### 1. Confirm API and query setup

- Verify API base URL/prefix and feed response against a running backend or API spec.
- Verify image serialization (URL field), user ID type, and like/unlike response shapes.
- Add a shared `QueryClientProvider` at the app root because TanStack Query is already installed; 
set conservative feed defaults and preserve the existing `BrowserRouter` and `AuthProvider` behavior.
- Add feed endpoint constants, typed service methods, and typed response models.

**Done when:** 
one authenticated first-page request succeeds through the existing Axios instance, 
including normal cookie refresh behavior.

### 2. Implement cursor-paginated feed state

- Implement `useInfiniteQuery` with the feed query key and `nextCursor` as the page parameter.
- Use `hasMore` and a non-null `nextCursor` to decide whether another page can be requested.
- Trigger the next cursor page when the observer sentinel approaches the viewport; prevent duplicate requests and preserve loaded pages when a request fails.
- Reset or isolate cached feed state appropriately when the authenticated user changes or logs out.

**Done when:** the first page and subsequent pages append in backend order without duplicates and the cursor is never interpreted by the client.

### 3. Build the feed page and post cards

- Replace the `Feed` placeholder with a responsive content grid sized around the existing 576px content token and a narrower right rail on desktop.
- Render the story tray above the feed column; provide a real-data-only integration boundary for stories.
- Render cards with avatar/fallback, display name, username, relative date, content, responsive image gallery, and accessible like/comment/share controls.
- Preserve line breaks and render user content as plain text; do not interpret post content as HTML.
- Render multiple images without layout overflow; use meaningful alt text when available and empty alt text for decorative images.
- Use shared color/spacing/radius tokens and existing CSS/Tailwind patterns.

**Done when:** populated posts match the supplied visual hierarchy, images retain their aspect ratio, and the feed remains readable at mobile, tablet, and desktop widths.

### 4. Add interactions and supporting states

- Implement like/unlike with pending-state protection, optimistic cache updates, rollback, and visible error feedback.
- Show post edit/delete controls only on the signed-in user's own posts; allow owners to edit/delete their comments, confirm destructive actions, and display mutation failures without discarding drafts.
- Make comment actions open the supported comments experience; load comments, allow adding a comment, and report loading/submission errors.
- Implement initial skeleton loading, empty-feed guidance with a create-post action, first-load retry/error state, and a distinct infinite-scroll error with retry.
- Remove the manual load-more control; announce loading, errors, and end-of-feed status accessibly.
- Add story creation/viewing and right-rail widgets only when backed by confirmed APIs; otherwise omit or use a visibly disabled affordance that cannot imply a successful action.

**Done when:** every visible action has a real outcome or an explicitly disabled state, and failures do not silently appear successful.

### 5. Validate and polish

- Check keyboard operation, visible focus, button names, image alt behavior, contrast, and reduced-motion behavior.
- Check layout at narrow phone, tablet, and desktop widths, including long content, missing avatars, no images, and posts with several images.
- Verify API error/401 handling remains consistent with the shared Axios authentication behavior.
- Confirm no console errors or unhandled promise rejections.

## Testing plan

Test the feed at three levels: focused hook/component tests for logic and rendering, API-boundary tests for request and response behavior, and a small set of browser-level flows for integrated user experience. Use deterministic fixtures and disable query retries in tests. Prefer MSW for tests that exercise the Axios/service boundary; mock a hook or service directly only when isolating a component's own behavior.

### Test matrix

| Area | Scenarios to test | Existing coverage |
|---|---|---|
| Feed API/service | Request path; default and explicit page size; first page omits cursor; later pages pass the opaque cursor unchanged; success response mapping; network/server error propagation. | Add service/API-boundary tests. |
| Feed query and pagination | Wait for auth before querying; query key is scoped to the signed-in user; append pages in server order; preserve existing pages on next-page failure; retry after failure; stop when `hasMore` is false or cursor is null; ignore duplicate post IDs; prevent concurrent `loadMore` calls. | `useFeed.test.tsx` covers cursor pass-through, de-duplication, concurrency, and page failure/retry. Add auth gating, exhausted-page, and cache-isolation cases. |
| Feed page states | Initial skeleton; populated feed; empty feed and create-post link; initial load failure and retry; load-more failure while retaining existing posts; reconnecting notice; normal state after reconnect. | Add `Feed.test.tsx`; these states are currently not directly covered at page level. |
| Post list and virtualization | Sentinel triggers one next-page request; no observer when exhausted, loading, or in error; observer disconnects on cleanup; load-more status and retry; end-of-feed status; long lists render a virtual window plus overscan. | `FeedPostList.test.tsx` covers sentinel activation, virtualization, and retry. Add observer cleanup/guard and end-of-feed assertions. |
| Post card rendering | Author/profile link; username and timestamp; plain text and line breaks (never HTML); text-only, one-image, and multi-image posts; missing avatar/content/image data; counts and pressed state; accessible image alt text; long content does not break layout. | `FeedPostCard.test.tsx` covers core rendering, one image, actions, and ownership. Add more missing-data and multi-image cases. |
| Post actions | Like and unlike show the correct count and `aria-pressed` state; pending state prevents duplicate actions; failure rolls back both liked state and count and displays an error; owner-only edit/delete; validation, cancellation, confirmation, and mutation failure preserve the user's draft/state. | `usePostLike.test.tsx` covers optimistic like and rollback; `FeedPostCard.test.tsx` covers basic like, edit, delete confirmation, and ownership. Add inverse unlike and failure/pending UI cases. |
| Comments | Load comments; empty/loading/error states; add a valid comment; trim and reject blank/over-limit content; show optimistic comment and rollback on failure; update/delete only owned comments; confirm deletion; preserve drafts after failed mutations; safely render a missing associated user. | `PostComments.test.tsx` covers load, add, optimistic display, failure, edit, delete confirmation, and missing-user fallback. Add boundary validation and edit/delete failure cases. |
| Real-time updates (SSE) | Do not connect before auth resolves or without a user; connect to the configured endpoint with credentials; register all supported event names; mark connected/reconnecting/disconnected correctly; debounce bursts into one feed invalidation; ignore events and timers after cleanup; close the source and clear timers on unmount or user change. | Add `useFeedEvents.test.tsx` with a controllable `EventSource` mock and fake timers. |
| Authentication and errors | Feed requests use the shared authenticated Axios client; 401/session refresh behavior remains consistent; errors are visible and retryable; no rejected promise is swallowed; a user change does not show the previous user's cached feed. | Cover shared-client behavior through targeted integration tests and existing auth tests. |
| Accessibility and responsive UI | Keyboard access and visible focus; meaningful button names and status/alert announcements; correct `aria-pressed`; usable profile links; image alt behavior; no horizontal overflow on phone, tablet, or desktop; usable controls at narrow widths. | Add focused accessibility assertions and browser/manual viewport checks. |

### Suggested implementation order

1. Fill unit-test gaps in `useFeed`, `FeedPostList`, `FeedPostCard`, `usePostLike`, and `PostComments`; these are fast and protect isolated logic.
2. Add service/API-boundary tests for URL, params, credentials, response handling, and errors.
3. Add page-level and SSE-hook tests to verify states and lifecycle across components.
4. Add a few browser E2E flows for the most important user journeys; keep visual, cross-viewport checks separate from deterministic behavioral tests.

### End-to-end checks

- An authenticated user opens `/`, sees the initial loading state, then sees feed posts.
- An empty feed offers a working create-post navigation; a failed first request offers retry.
- Scrolling loads a later cursor page, preserves order, and does not duplicate posts.
- A user likes then unlikes a post; a simulated failure restores the prior state and exposes feedback.
- The owner can edit or delete a post/comment with the expected confirmation and recovery behavior; another user's post has no management controls.
- A comment appears after submission; failed submission preserves the draft.
- With two authenticated browser contexts, a mutation in one context causes the other open feed to refresh over SSE; disconnect/reconnect does not leave stale listeners or duplicate requests.
- Test at representative phone, tablet, and desktop viewports and confirm navigation, controls, and post media remain usable.

Keep E2E scenarios independent of production data. Use seeded test accounts/data or controlled API routes, and always clean up created content. The cross-user SSE scenario should be treated as an integration check against a running backend; an `EventSource` mock is sufficient for the frontend hook's unit tests.

## Acceptance criteria

- Feed route renders typed backend feed data and uses the existing authenticated API client.
- Initial page size is bounded; pagination uses the returned opaque cursor and appends without duplicates.
- Post cards handle text-only and image posts and display author, timestamp, like count, comment count, and current-user like state.
- Like/unlike works and failures are surfaced without leaving stale optimistic state.
- Loading, empty, error, retry, and end-of-feed states are distinct and usable.
- Feed content responds to phone/tablet/desktop widths and does not overflow.
- Unsupported stories, ads, or recent-message actions are not presented as working features.
- Relevant frontend tests pass, and `npm run build` and `npm run lint` pass.

## Risks and decisions to resolve during implementation

- The route module and sprint document use different apparent prefixes (`/feed` versus `/api/v1/feed`); verify the API base URL composition before coding.
- Confirm whether the backend's `images` field is an array of URLs or image objects and whether avatar URLs can be null.
- Confirm whether story endpoints and a usable recent-messages summary endpoint exist before implementing those mockup sections.
- Confirm comment action UX; the current frontend has no feed comment panel or post-detail route.

===============================================================================================================
interview explanation 
=====================
Creates a post, likes a post, or comments

HTTP REST request

Backend API

Authentication → Validation → Business logic

Database

Persist post, like, or comment changes

After successful persistence

Event Publisher

Publishes post.created, post.liked, etc.

SSE notification

User B – Frontend

EventSource receives the event

React Query

Debounce → invalidateQueries → refetch

Updated Feed UI

User B sees the latest feed without refreshing

https://prnt.sc/cw7QSikzAxKz 