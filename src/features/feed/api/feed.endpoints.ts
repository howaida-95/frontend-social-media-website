export const feedEndpoints = {
  GET_FEED: '/feed',
  FEED_EVENTS: '/feed/events',
  GET_POST_DETAILS: (id: number) => `/posts/${id}`,
  CREATE_POST: '/posts',
  UPDATE_POST: (id: number) => `/posts/${id}`,
  DELETE_POST: (id: number) => `/posts/${id}`,
  LIKE_POST: (id: number) => `/posts/${id}/like`,
  UNLIKE_POST: (id: number) => `/posts/${id}/unlike`,
  GET_POST_LIKES: (id: number) => `/posts/${id}/likes`,
  ADD_COMMENT: (id: number) => `/posts/${id}/comments`,
  DELETE_COMMENT: (postId: number, commentId: number) =>
    `/posts/${postId}/comments/${commentId}`,
  GET_COMMENTS: (id: number) => `/posts/${id}/comments`,
  UPDATE_COMMENT: (postId: number, commentId: number) =>
    `/posts/${postId}/comments/${commentId}`,
} as const;
