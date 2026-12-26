import api from '@/api/axios';
import { feedEndpoints } from '@/features/feed/api/feed.endpoints';
import type {
  FeedResponse,
  GetFeedOptions,
  FeedComment,
  PostLike,
  UnlikePostResponse,
} from '@/features/feed/types/feed.types';

const DEFAULT_FEED_LIMIT = 10;

export const feedService = {
  getFeed: async ({
    limit = DEFAULT_FEED_LIMIT,
    cursor,
  }: GetFeedOptions = {}): Promise<FeedResponse> => {
    const response = await api.get<FeedResponse>(feedEndpoints.GET_FEED, {
      params: {
        limit,
        ...(cursor !== undefined && cursor !== null ? { cursor } : {}),
      },
    });

    return response.data;
  },

  likePost: async (postId: number): Promise<PostLike> => {
    const response = await api.post<PostLike>(feedEndpoints.LIKE_POST(postId));
    return response.data;
  },

  unlikePost: async (postId: number): Promise<UnlikePostResponse> => {
    const response = await api.post<UnlikePostResponse>(
      feedEndpoints.UNLIKE_POST(postId),
    );
    return response.data;
  },

  updatePost: async (postId: number, content: string): Promise<void> => {
    await api.patch(feedEndpoints.UPDATE_POST(postId), { content });
  },

  deletePost: async (postId: number): Promise<void> => {
    await api.delete(feedEndpoints.DELETE_POST(postId));
  },

  getComments: async (postId: number): Promise<FeedComment[]> => {
    const response = await api.get<FeedComment[]>(
      feedEndpoints.GET_COMMENTS(postId),
    );
    return response.data;
  },

  addComment: async (
    postId: number,
    content: string,
  ): Promise<FeedComment> => {
    const response = await api.post<FeedComment>(
      feedEndpoints.ADD_COMMENT(postId),
      { content },
    );
    return response.data;
  },

  updateComment: async (
    postId: number,
    commentId: number,
    content: string,
  ): Promise<void> => {
    await api.patch(feedEndpoints.UPDATE_COMMENT(postId, commentId), {
      content,
    });
  },

  deleteComment: async (
    postId: number,
    commentId: number,
  ): Promise<void> => {
    await api.delete(feedEndpoints.DELETE_COMMENT(postId, commentId));
  },
};