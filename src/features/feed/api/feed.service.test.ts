import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '@/api/axios';
import { feedService } from '@/features/feed/api/feed.service';
import { feedEndpoints } from '@/features/feed/api/feed.endpoints';

// EDGE: the network. We replace axios so no real request is ever made.
vi.mock('@/api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api);
/*
this test suite is to ensure that the feedService methods call the correct endpoints with the expected parameters.
*/
describe('feedService', () => {
  // Reset mocks before each test to ensure clean state
  beforeEach(() => {
    vi.clearAllMocks();
  });
  //^ feedService.getFeed is tested in multiple scenarios to ensure it behaves correctly with different parameters and responses.
  describe('getFeed', () => {
    // Test that the default limit of 10 is used and no cursor is sent on the first page
    it('uses the default limit of 10 and sends no cursor on the first page', async () => {
      mockedApi.get.mockResolvedValue({ data: { data: [], pagination: {} } });

      await feedService.getFeed();

      expect(mockedApi.get).toHaveBeenCalledWith('/feed', {
        params: { limit: 10 },
      });
    });

    // Test that the cursor parameter is not sent when it is null
    it('does not send a cursor param when cursor is null', async () => {
      mockedApi.get.mockResolvedValue({ data: {} });

      await feedService.getFeed({ cursor: null });

      const [, config] = mockedApi.get.mock.calls[0];
      expect(config?.params).not.toHaveProperty('cursor');
    });

    // Test that the cursor and a custom limit are sent when provided
    it('sends the cursor and a custom limit when provided', async () => {
      mockedApi.get.mockResolvedValue({ data: {} });

      await feedService.getFeed({ cursor: 'abc', limit: 5 });

      expect(mockedApi.get).toHaveBeenCalledWith('/feed', {
        params: { limit: 5, cursor: 'abc' },
      });
    });

    // Test that the service returns only the data property from the axios response
    it('returns response.data, not the whole axios response', async () => {
      const body = { data: [], pagination: { nextCursor: null, hasMore: false } };
      mockedApi.get.mockResolvedValue({ data: body });

      await expect(feedService.getFeed()).resolves.toBe(body);
    });

    // Test that errors from the API call propagate to the caller
    it('lets errors propagate so the caller can handle them', async () => {
      mockedApi.get.mockRejectedValue(new Error('Network down'));

      await expect(feedService.getFeed()).rejects.toThrow('Network down');
    });
  });

  //^ The following tests ensure that the likePost and unlikePost methods call the correct endpoints and return the expected results.
  describe('likes', () => {
    // Test that likePost sends a POST request to the correct endpoint and returns the like object
    it('likePost POSTs to /posts/:id/like and returns the like', async () => {
      const like = { id: 1, userId: 2, postId: 7 };
      mockedApi.post.mockResolvedValue({ data: like });

      const result = await feedService.likePost(7);

      expect(mockedApi.post).toHaveBeenCalledWith('/posts/7/like');
      expect(result).toBe(like);
    });

    // Test that unlikePost sends a POST request to the correct endpoint and returns the expected result
    it('unlikePost POSTs to /posts/:id/unlike', async () => {
      mockedApi.post.mockResolvedValue({ data: { unliked: true } });

      const result = await feedService.unlikePost(7);

      expect(mockedApi.post).toHaveBeenCalledWith('/posts/7/unlike');
      expect(result).toEqual({ unliked: true });
    });
  });

  // ^ The following tests ensure that the updatePost and deletePost methods call the correct endpoints with the expected parameters.
  describe('posts', () => {
    // Test that updatePost sends a PATCH request to the correct endpoint with the new content
    it('updatePost PATCHes the new content', async () => {
      mockedApi.patch.mockResolvedValue({});

      await feedService.updatePost(3, 'edited');

      expect(mockedApi.patch).toHaveBeenCalledWith('/posts/3', {
        content: 'edited',
      });
    });

    // Test that deletePost sends a DELETE request to the correct endpoint
    it('deletePost sends DELETE to /posts/:id', async () => {
      mockedApi.delete.mockResolvedValue({});

      await feedService.deletePost(3);

      expect(mockedApi.delete).toHaveBeenCalledWith('/posts/3');
    });
  });

  //^ The following tests ensure that the comment-related methods call the correct endpoints and return the expected results.
  describe('comments', () => {
    // Test that getComments sends a GET request to the correct endpoint and returns the comments
    it('getComments GETs /posts/:id/comments', async () => {
      mockedApi.get.mockResolvedValue({ data: [{ id: 1 }] });

      const result = await feedService.getComments(4);

      expect(mockedApi.get).toHaveBeenCalledWith('/posts/4/comments');
      expect(result).toEqual([{ id: 1 }]);
    });

    // Test that addComment sends a POST request to the correct endpoint and returns the created comment
    it('addComment POSTs the content and returns the created comment', async () => {
      const created = { id: 9, content: 'nice' };
      mockedApi.post.mockResolvedValue({ data: created });

      const result = await feedService.addComment(4, 'nice');

      expect(mockedApi.post).toHaveBeenCalledWith('/posts/4/comments', {
        content: 'nice',
      });
      expect(result).toBe(created);
    });

    // Test that updateComment sends a PATCH request to the correct endpoint with the new content
    it('updateComment PATCHes /posts/:postId/comments/:commentId', async () => {
      mockedApi.patch.mockResolvedValue({});

      await feedService.updateComment(4, 9, 'changed');

      expect(mockedApi.patch).toHaveBeenCalledWith('/posts/4/comments/9', {
        content: 'changed',
      });
    });

    // Test that deleteComment sends a DELETE request to the correct endpoint
    it('deleteComment DELETEs /posts/:postId/comments/:commentId', async () => {
      mockedApi.delete.mockResolvedValue({});

      await feedService.deleteComment(4, 9);

      expect(mockedApi.delete).toHaveBeenCalledWith('/posts/4/comments/9');
    });
  });
});

/*
this test suite is just to ensure that the feedEndpoints constants are correct. 
It's not strictly necessary, but it can help catch typos or mistakes in the endpoint definitions.
*/
describe('feedEndpoints', () => {
  it('builds the expected URLs', () => {
    expect(feedEndpoints.GET_FEED).toBe('/feed');
    expect(feedEndpoints.FEED_EVENTS).toBe('/feed/events');
    expect(feedEndpoints.LIKE_POST(1)).toBe('/posts/1/like');
    expect(feedEndpoints.DELETE_COMMENT(1, 2)).toBe('/posts/1/comments/2');
  });
});
