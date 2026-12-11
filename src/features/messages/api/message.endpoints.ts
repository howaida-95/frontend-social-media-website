export const messageEndpoints = {
  CONVERSATIONS: "/messages/conversations",
  MESSAGES: (userId: number) => `/messages/${userId}`,
  SEND: (userId: number) => `/messages/${userId}`,
  READ: (userId: number) => `/messages/${userId}/read`,
} as const;
