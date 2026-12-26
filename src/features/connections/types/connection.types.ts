export type ConnectionListType =
  | 'followers'
  | 'following'
  | 'pending'
  | 'connections';
export type FollowStatus = 'none' | 'pending' | 'accepted';

export interface ConnectionPerson {
  id: number;
  firstName: string;
  lastName: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  isPrivate: boolean;
  followerCount: number;
  followStatus: FollowStatus;
  followsYou: boolean;
  isConnected: boolean;
}

export interface ConnectionCounts {
  followers: number;
  following: number;
  pending: number;
  connections: number;
}

export interface ConnectionPage<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    hasMore: boolean;
    nextOffset: number | null;
  };
}

export interface ConnectionCountsResponse {
  success: boolean;
  data: ConnectionCounts;
}

export interface FollowResponse {
  success: boolean;
  data: { status: Exclude<FollowStatus, 'none'> };
}

