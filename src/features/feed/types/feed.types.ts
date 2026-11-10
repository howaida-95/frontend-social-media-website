export interface FeedUser {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
}

export interface FeedImageUpload {
  id: number;
  url: string;
  width: number | null;
  height: number | null;
  format: string | null;
}

export interface FeedPostImage {
  id: number;
  position: number;
  upload: FeedImageUpload;
}

export interface FeedPost {
  id: number;
  content: string | null;
  createdAt: string;
  user: FeedUser;
  postImages: FeedPostImage[];
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
}

export interface FeedResponse {
  data: FeedPost[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
  };
}

export interface GetFeedOptions {
  limit?: number;
  cursor?: string | null;
}

export interface PostLike {
  id: number;
  userId: number;
  postId: number;
  createdAt: string;
  updatedAt: string;
}

export interface UnlikePostResponse {
  unliked: boolean;
}

export interface FeedComment {
  id: number;
  userId: number;
  postId: number;
  content: string;
  createdAt: string;
  updatedAt: string;
  user?: FeedUser | null;
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';
