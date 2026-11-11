import { expect, test } from '@playwright/test';

const currentUser = {
  id: 7,
  firstName: 'Feed',
  lastName: 'Tester',
  username: 'feedtester',
  email: 'feedtester@example.test',
  emailVerified: true,
  provider: 'local' as const,
  googleId: null,
  avatar: null,
  bio: null,
  role: 'user' as const,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const post = (id: number, content: string) => ({
  id,
  content,
  createdAt: '2026-01-01T00:00:00.000Z',
  user: {
    id: currentUser.id,
    username: currentUser.username,
    firstName: currentUser.firstName,
    lastName: currentUser.lastName,
    avatar: null,
  },
  postImages: [],
  likeCount: 0,
  commentCount: 0,
  likedByMe: false,
});

test.describe('feed user journey', () => {
  test('loads another page while keeping overlapping posts unique', async ({ page }) => {
    let feedRequests = 0;

    await page.route('**/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: currentUser,
          accessTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        }),
      }),
    );

    await page.route('**/feed?*', (route) => {
      const url = new URL(route.request().url());
      feedRequests += 1;
      const body = url.searchParams.get('cursor') === 'page-2'
        ? {
            data: [post(1, 'First page post'), post(2, 'Second page post')],
            pagination: { nextCursor: null, hasMore: false },
          }
        : {
            data: [post(1, 'First page post')],
            pagination: { nextCursor: 'page-2', hasMore: true },
          };

      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    });

    await page.goto('/');
    await expect(page.getByText('First page post')).toBeVisible();

    const feedScroller = page.locator('main');
    await feedScroller.evaluate((element) => {
      element.scrollTo({ top: element.scrollHeight, behavior: 'instant' });
    });

    await expect(page.getByText('Second page post')).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => feedRequests).toBeGreaterThan(1);
    await expect(page.getByText('First page post')).toHaveCount(1);
  });
});
