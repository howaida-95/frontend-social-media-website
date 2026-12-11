import { useCallback, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  LockKeyhole,
  MapPin,
  Pencil,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { NetworkAvatar } from '@/features/connections/components/NetworkAvatar';
import FeedPostList from '@/features/feed/components/FeedPostList';
import { usePublicProfile, useUpdateMyProfile } from '@/features/profile/hooks/useProfile';
import { useProfilePosts } from '@/features/profile/hooks/useProfilePosts';
import EditProfileModal from '@/features/profile/components/EditProfileModal';
import type {
  MyProfileUpdate,
  ProfilePostTab,
} from '@/features/profile/types/profile.types';
import { getApiError } from '@/utils/error';

const isValidUserId = (value: string | undefined) =>
  value && /^[1-9]\d*$/.test(value) ? Number(value) : null;

const getName = (profile: { firstName: string; lastName: string; username: string }) =>
  `${profile.firstName} ${profile.lastName}`.trim() || profile.username;

const getJoinedText = (createdAt: string) => {
  const timestamp = new Date(createdAt).getTime();
  if (!Number.isFinite(timestamp)) return 'Member';
  const days = Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000));
  if (days === 0) return 'Joined today';
  return `Joined ${days} day${days === 1 ? '' : 's'} ago`;
};

const tabs: Array<{ id: ProfilePostTab; label: string }> = [
  { id: 'posts', label: 'Posts' },
  { id: 'media', label: 'Media' },
  { id: 'likes', label: 'Likes' },
];

export default function ProfileScreen() {
  const { id } = useParams<{ id: string }>();
  const { user, updateUser, isLoading: isAuthLoading } = useAuth();
  const routeId = isValidUserId(id);
  const viewedId = id ? routeId : user?.id ?? null;
  const isOwnProfile = !id || routeId === user?.id;
  const publicProfileQuery = usePublicProfile(viewedId);
  const updateProfile = useUpdateMyProfile();
  const [isEditing, setIsEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfilePostTab>('posts');
  const profile = publicProfileQuery.data;
  const profilePosts = useProfilePosts(profile?.id ?? null, activeTab);
  const posts = useMemo(
    () => profilePosts.data?.pages.flatMap((page) => page.data) ?? [],
    [profilePosts.data],
  );
  const fetchNextPage = profilePosts.fetchNextPage;
  const loadMore = useCallback(async () => {
    await fetchNextPage();
  }, [fetchNextPage]);

  const saveProfile = async (payload: MyProfileUpdate) => {
    const updatedUser = await updateProfile.mutateAsync(payload);
    updateUser(updatedUser);
    setSaved(true);
  };

  if (!isOwnProfile && !routeId) {
    return <p className="text-sm text-red-700" role="alert">Invalid profile ID.</p>;
  }
  if (isAuthLoading) {
    return <p role="status" className="text-sm text-content-muted">Loading profile…</p>;
  }
  if (publicProfileQuery.isPending) {
    return <p role="status" className="text-sm text-content-muted">Loading profile…</p>;
  }
  if (publicProfileQuery.isError) {
    return (
      <p className="text-sm text-red-700" role="alert">
        {getApiError(publicProfileQuery.error).message}
      </p>
    );
  }
  if (!profile) {
    return <p className="text-sm text-content-muted">Loading profile…</p>;
  }

  const name = getName(profile);
  const emptyMessage = {
    posts: 'No posts yet.',
    media: 'No media to show.',
    likes: 'No liked posts yet.',
  }[activeTab];

  return (
    <div className="mx-auto w-full max-w-3xl">
      {saved && (
        <p className="mb-4 text-sm text-emerald-700" role="status">
          Profile updated.
        </p>
      )}
      <section className="overflow-hidden rounded-lg border border-(--color-border) bg-white shadow-card">
        <div className="relative h-40 bg-gradient-to-r from-indigo-100 via-violet-100 to-amber-100 sm:h-52">
          {profile.coverPhoto ? (
            <img
              src={profile.coverPhoto}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : null}
        </div>
        <div className="px-5 pb-0 sm:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="relative z-10 -mt-12 rounded-full bg-white p-1">
              <NetworkAvatar
                name={name}
                avatar={profile.avatar}
                size="large"
              />
            </div>
            <div className="min-w-0 flex-1 sm:pb-2">
              <h1 className="flex items-center gap-1.5 truncate text-xl font-bold text-(--color-content)">
                <span className="truncate">{name}</span>
                {profile.emailVerified ? (
                  <BadgeCheck
                    className="h-5 w-5 shrink-0 fill-blue-500 text-white"
                    aria-label="Verified account"
                  />
                ) : null}
              </h1>
              <p className="text-sm text-content-muted">@{profile.username}</p>
            </div>
            {isOwnProfile ? (
              <button
                type="button"
                className="btn btn-outline gap-2 sm:mb-2"
                onClick={() => {
                  setSaved(false);
                  setIsEditing(true);
                }}
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit profile
              </button>
            ) : null}
          </div>

          <div className="mt-4 pb-4">
            {profile.isPrivate ? (
              <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
                Private account
              </span>
            ) : null}
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
              {profile.bio || 'No bio added yet.'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              {profile.location ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {profile.location}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                {getJoinedText(profile.createdAt)}
              </span>
            </div>
          </div>

          <div
            aria-label="Profile statistics"
            className="flex items-center justify-center gap-8 border-t border-(--color-border) py-4 text-sm text-slate-600"
          >
            <span>
              <strong className="font-semibold text-(--color-content)">{profile.postCount}</strong>{' '}
              Posts
            </span>
            <span>
              <strong className="font-semibold text-(--color-content)">{profile.followerCount}</strong>{' '}
              Followers
            </span>
            <span>
              <strong className="font-semibold text-(--color-content)">{profile.followingCount}</strong>{' '}
              Following
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Profile content"
            className="flex border-t border-(--color-border)"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`profile-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls="profile-posts-panel"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-12 flex-1 border-b-2 px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-(--color-primary) ${
                  activeTab === tab.id
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-(--color-content)'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section
        id="profile-posts-panel"
        role="tabpanel"
        aria-labelledby={`profile-tab-${activeTab}`}
        className="mt-4"
      >
        {profilePosts.isPending ? (
          <p role="status" className="py-8 text-center text-sm text-content-muted">
            Loading posts…
          </p>
        ) : profilePosts.isError && posts.length === 0 ? (
          <p role="alert" className="py-8 text-center text-sm text-red-700">
            {getApiError(profilePosts.error).message}
          </p>
        ) : posts.length === 0 ? (
          <p className="rounded-lg border border-(--color-border) bg-white py-8 text-center text-sm text-content-muted">
            {emptyMessage}
          </p>
        ) : (
          <FeedPostList
            posts={posts}
            hasMore={profilePosts.hasNextPage ?? false}
            isLoadingMore={profilePosts.isFetchingNextPage}
            loadMoreError={profilePosts.isFetchNextPageError}
            onLoadMore={loadMore}
          />
        )}
      </section>

      {isEditing ? (
        <EditProfileModal
          profile={profile}
          isSaving={updateProfile.isPending}
          onClose={() => setIsEditing(false)}
          onSave={saveProfile}
        />
      ) : null}
    </div>
  );
}
