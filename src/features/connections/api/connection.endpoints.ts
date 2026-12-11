export const connectionEndpoints = {
  DISCOVER: '/discover',
  CONNECTIONS: '/connections',
  SUMMARY: '/connections/summary',
  FOLLOW: (userId: number) => `/connections/${userId}/follow`,
  ACCEPT_REQUEST: (userId: number) =>
    `/connections/requests/${userId}/accept`,
  REQUEST: (userId: number) => `/connections/requests/${userId}`,
} as const;
