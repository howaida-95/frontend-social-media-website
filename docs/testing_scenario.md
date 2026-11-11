The mindset

Beginners often think of testing as “click around and see if it works.” A better question is: “What did I promise the user, and what could make that promise break?” Every test you write is a small answer to that question.

A 5-step way to think

1. Write down the promises in plain language. No code yet. For your feed:

I see posts from the server, newest first.
When I scroll down, more posts load without duplicates.
When I like a post, the heart and count change instantly, and revert if it fails.
If someone else posts or likes something, my feed updates without a refresh.
I can only edit or delete my own comments.

If you can’t state a promise simply, you don’t yet know what to test.

2. Split the feature into layers. Your code already has them, and each layer is tested differently:

Layer	Your files	What you check	Test type
Contract	feed.service.ts	Right URL, method, params	Unit test, mock axios
Logic	useFeed, usePostLike, useFeedEvents	State changes, caching, timing	Hook test
UI	FeedPostActions, PostComments	What the user sees and clicks	Component test
Whole flow	scroll + load more + real-time	Everything working together	E2E (Playwright or Cypress)

Test logic at the lowest layer where it lives. Don’t use a browser test to check something a 5-line unit test can check.

3. For each piece, ask the same set of questions.

Happy path: what happens when everything works?
Empty: zero posts, zero comments, content: null, avatar: null.
Boundaries: exactly 1 post, exactly one page, a comment of 1000 vs 1001 characters.
Failure: the server returns 500, the network drops, the request is slow.
Timing: two clicks very fast, an event arriving mid-request, unmounting mid-request.
Identity: logged out, logged in as user A then user B, not the owner.

4. Decide what to mock. Mock the edges (network, EventSource, timers), not your own logic. If you mock too much, the test only proves your mock works.

5. Rank by risk. You can’t test everything. Test first what is complex, hard to notice when broken, or expensive when wrong (data showing to the wrong user, optimistic updates that never roll back).

Applying this to your code

Here is what step 3 produces for a few pieces.

usePostLike (the most test-worthy hook):

Liking a post immediately flips likedByMe and adds 1 to likeCount.
If the API fails, the values return to what they were.
Unliking a post with likeCount: 0 never goes negative (you have Math.max, so test it).
Clicking twice quickly sends only one request (the isPending guard).
What if the post isn’t in the cache when the error happens? Look at onError: it only rolls back if previousValue exists.

useFeed:

It doesn’t fetch while auth is loading or when there’s no user.
Duplicate post IDs across pages appear once.
hasMore: true with nextCursor: null stops pagination.
loadMore called 3 times at once makes one request.
The query key includes userId, so logging in as someone else must not show the previous user’s feed.

useFeedEvents (use fake timers and a fake EventSource):

5 events within 300ms cause 1 invalidation, not 5.
Unmounting closes the connection and cancels the pending timer.
No connection opens when logged out.
An error with readyState CLOSED gives disconnected, otherwise connecting.

feed.service: cursor: null is not sent as a param, and the default limit is 10.

FeedPostList: I’d leave infinite scroll to an E2E test. In a unit-test DOM (jsdom) there’s no real layout, so virtualization and IntersectionObserver behave strangely.