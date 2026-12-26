export const profileEndpoints = {
  ME: '/users/me',
  USER: (userId: number) => `/users/${userId}`,
  POSTS: (userId: number) => `/users/${userId}/posts`,
} as const;
