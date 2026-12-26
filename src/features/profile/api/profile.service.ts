import api from '@/api/axios';
import { profileEndpoints } from '@/features/profile/api/profile.endpoints';
import { uploadService } from '@/features/uploads/api/upload.service';
import type {
  MyProfileResponse,
  MyProfileUpdate,
  PublicProfileResponse,
} from '@/features/profile/types/profile.types';
import type { UploadPurpose } from '@/features/uploads/types/upload.types';
import type { FeedResponse } from '@/features/feed/types/feed.types';
import type { ProfilePostTab } from '@/features/profile/types/profile.types';

export const profileService = {
  uploadImage: (
    file: File,
    purpose: Extract<UploadPurpose, 'avatar' | 'cover'>,
  ) => uploadService.uploadImage(file, purpose),

  updateMyProfile: async (profile: MyProfileUpdate) => {
    const response = await api.patch<MyProfileResponse>(
      profileEndpoints.ME,
      profile,
    );
    return response.data.data;
  },

  getPublicProfile: async (userId: number) => {
    const response = await api.get<PublicProfileResponse>(
      profileEndpoints.USER(userId),
    );
    return response.data.data;
  },

  getProfilePosts: async (
    userId: number,
    tab: ProfilePostTab,
    cursor: string | null,
  ) => {
    const response = await api.get<FeedResponse>(
      profileEndpoints.POSTS(userId),
      { params: { tab, limit: 20, ...(cursor ? { cursor } : {}) } },
    );
    return response.data;
  },
};
