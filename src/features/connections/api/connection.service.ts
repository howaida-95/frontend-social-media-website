import api from '@/api/axios';
import { connectionEndpoints } from '@/features/connections/api/connection.endpoints';
import type {
  ConnectionCountsResponse,
  ConnectionListType,
  ConnectionPage,
  ConnectionPerson,
  FollowResponse,
} from '@/features/connections/types/connection.types';

const PAGE_LIMIT = 24;

export const connectionService = {
  discover: async (
    search: string,
    offset: number,
  ): Promise<ConnectionPage<ConnectionPerson>> => {
    const response = await api.get<ConnectionPage<ConnectionPerson>>(
      connectionEndpoints.DISCOVER,
      { params: { search, limit: PAGE_LIMIT, offset } },
    );
    return response.data;
  },

  getCounts: async (): Promise<ConnectionCountsResponse['data']> => {
    const response = await api.get<ConnectionCountsResponse>(
      connectionEndpoints.SUMMARY,
    );
    return response.data.data;
  },

  list: async (
    type: ConnectionListType,
    offset: number,
  ): Promise<ConnectionPage<ConnectionPerson>> => {
    const response = await api.get<ConnectionPage<ConnectionPerson>>(
      connectionEndpoints.CONNECTIONS,
      { params: { type, limit: PAGE_LIMIT, offset } },
    );
    return response.data;
  },

  follow: async (userId: number): Promise<FollowResponse['data']> => {
    const response = await api.post<FollowResponse>(
      connectionEndpoints.FOLLOW(userId),
    );
    return response.data.data;
  },

  unfollow: async (userId: number): Promise<void> => {
    await api.delete(connectionEndpoints.FOLLOW(userId));
  },

  acceptRequest: async (userId: number): Promise<void> => {
    await api.post(connectionEndpoints.ACCEPT_REQUEST(userId));
  },

  rejectRequest: async (userId: number): Promise<void> => {
    await api.delete(connectionEndpoints.REQUEST(userId));
  },
};
