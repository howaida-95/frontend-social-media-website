import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { profileService } from '@/features/profile/api/profile.service';
import type { MyProfileUpdate } from '@/features/profile/types/profile.types';
import type { PublicProfile } from '@/features/profile/types/profile.types';

export function usePublicProfile(userId: number | null) {
  return useQuery({
    queryKey: ['profile', userId],
    queryFn: () => {
      if (userId === null) {
        throw new Error('A profile user ID is required');
      }
      return profileService.getPublicProfile(userId);
    },
    enabled: userId !== null,
    retry: false,
  });
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profile: MyProfileUpdate) =>
      profileService.updateMyProfile(profile),
    onSuccess: async (user) => {
      queryClient.setQueryData<PublicProfile>(
        ['profile', user.id],
        (profile) =>
          profile
            ? {
                ...profile,
                firstName: user.firstName,
                lastName: user.lastName,
                username: user.username,
                avatar: user.avatar,
                coverPhoto: user.coverPhoto,
                bio: user.bio,
                location: user.location,
                isPrivate: user.isPrivate,
              }
            : profile,
      );
      await queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
      await queryClient.invalidateQueries({ queryKey: ['connections'] });
      await queryClient.invalidateQueries({ queryKey: ['discover'] });
    },
  });
}
