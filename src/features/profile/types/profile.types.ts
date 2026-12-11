import type { User } from '@/features/auth/types/auth.types';

export interface MyProfileUpdate {
  firstName?: string;
  lastName?: string;
  username?: string;
  bio?: string | null;
  location?: string | null;
  isPrivate?: boolean;
  avatarUploadId?: number | null;
  coverUploadId?: number | null;
}

export type PublicProfile = Pick<
  User,
  | 'id'
  | 'firstName'
  | 'lastName'
  | 'username'
  | 'avatar'
  | 'coverPhoto'
  | 'emailVerified'
  | 'bio'
  | 'location'
  | 'isPrivate'
  | 'createdAt'
> & {
  postCount: number;
  followerCount: number;
  followingCount: number;
};

export type ProfilePostTab = 'posts' | 'media' | 'likes';

export interface PublicProfileResponse {
  success: boolean;
  data: PublicProfile;
}

export interface MyProfileResponse {
  success: boolean;
  data: User;
}
