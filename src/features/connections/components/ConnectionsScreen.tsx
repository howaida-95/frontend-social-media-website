
import { useState } from 'react';
import {
  Check,
  MessageCircle,
  UserRoundCheck,
  UsersRound,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { NetworkAvatar } from '@/features/connections/components/NetworkAvatar';
import {
  useConnectionCounts,
  useConnectionPeople,
  useFollowRequestActions,
  useFollowUser,
  useUnfollowUser,
} from '@/features/connections/hooks/useConnections';
import type { ConnectionListType } from '@/features/connections/types/connection.types';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { getApiError } from '@/utils/error';

const tabs: Array<{ id: ConnectionListType; label: string }> = [
  { id: 'followers', label: 'Followers' },
  { id: 'following', label: 'Following' },
  { id: 'pending', label: 'Pending' },
  { id: 'connections', label: 'Connections' },
];

const getName = (firstName: string, lastName: string, username: string) =>
  `${firstName} ${lastName}`.trim() || username;

function ConnectionsScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] =
    useState<ConnectionListType>('followers');
  const countsQuery = useConnectionCounts(user?.id ?? null);
  const peopleQuery = useConnectionPeople(user?.id ?? null, activeTab);
  const followMutation = useFollowUser();
  const unfollowMutation = useUnfollowUser();
  const requestActions = useFollowRequestActions();
  const people = (peopleQuery.data?.pages ?? []).flatMap((page) => page.data);
  const actionError =
    followMutation.error ??
    unfollowMutation.error ??
    requestActions.accept.error ??
    requestActions.reject.error;
  const isMutating =
    followMutation.isPending ||
    unfollowMutation.isPending ||
    requestActions.accept.isPending ||
    requestActions.reject.isPending;
  const counts = countsQuery.data;

  const statCards: Array<{
    label: string;
    count: number | undefined;
    id: ConnectionListType;
  }> = [
    { label: 'Followers', count: counts?.followers, id: 'followers' },
    { label: 'Following', count: counts?.following, id: 'following' },
    { label: 'Pending', count: counts?.pending, id: 'pending' },
    { label: 'Connections', count: counts?.connections, id: 'connections' },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-(--color-content)">
          Connections
        </h1>
        <p className="mt-1 text-sm text-content-muted">
          Manage your network and discover new connections
        </p>
      </header>

      <section
        className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
        aria-label="Connection counts"
      >
        {statCards.map((stat) => (
          <button
            key={stat.id}
            type="button"
            onClick={() => setActiveTab(stat.id)}
            className="rounded-lg border border-(--color-border) bg-white px-4 py-4 text-center shadow-card transition hover:border-indigo-200"
          >
            <span className="block text-lg font-bold text-(--color-content)">
              {countsQuery.isPending ? '—' : stat.count ?? 0}
            </span>
            <span className="mt-1 block text-sm text-slate-500">
              {stat.label}
            </span>
          </button>
        ))}
      </section>

      <div
        className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-(--color-border) bg-white p-1 shadow-sm"
        role="tablist"
        aria-label="Connection lists"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3 py-2 text-xs font-medium transition ${
              activeTab === tab.id
                ? 'bg-slate-100 text-(--color-content)'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            {tab.label}
            {tab.id === 'pending' && (counts?.pending ?? 0) > 0 && (
              <span className="ml-1.5 rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] text-indigo-700">
                {counts?.pending}
              </span>
            )}
          </button>
        ))}
      </div>

      {actionError && (
        <p
          className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {getApiError(actionError).message}
        </p>
      )}

      {countsQuery.isError && (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {getApiError(countsQuery.error).message}
        </p>
      )}

      {peopleQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-36 animate-pulse rounded-lg border border-(--color-border) bg-white"
            />
          ))}
        </div>
      ) : peopleQuery.isError ? (
        <section className="rounded-lg border border-(--color-border) bg-white p-8 text-center shadow-card">
          <p className="text-sm text-red-700" role="alert">
            {getApiError(peopleQuery.error).message}
          </p>
          <button
            type="button"
            onClick={() => void peopleQuery.refetch()}
            className="btn btn-primary mt-4"
          >
            Try again
          </button>
        </section>
      ) : people.length === 0 ? (
        <section className="rounded-lg border border-(--color-border) bg-white px-6 py-12 text-center shadow-card">
          <UsersRound
            className="mx-auto h-9 w-9 text-slate-400"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-semibold text-(--color-content)">
            {activeTab === 'pending'
              ? 'No pending requests'
              : activeTab === 'followers'
                ? 'No followers yet'
                : activeTab === 'following'
                  ? 'You are not following anyone yet'
                  : 'No mutual connections yet'}
          </h2>
          <p className="mt-1 text-sm text-content-muted">
            Discover people and grow your network.
          </p>
          <Link to={ROUTES.DISCOVER} className="btn btn-primary mt-4">
            Discover people
          </Link>
        </section>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {people.map((person) => {
              const name = getName(
                person.firstName,
                person.lastName,
                person.username,
              );
              return (
                <article
                  key={person.id}
                  className="rounded-lg border border-(--color-border) bg-white p-4 shadow-card sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <NetworkAvatar
                      name={name}
                      avatar={person.avatar}
                      size="small"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-sm font-semibold text-(--color-content)">
                        {name}
                      </h2>
                      <p className="truncate text-xs text-content-muted">
                        @{person.username}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {person.bio || 'No bio added yet.'}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {person.followerCount}{' '}
                        {person.followerCount === 1 ? 'follower' : 'followers'}
                        {person.location ? ` · ${person.location}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Link
                      to={ROUTES.PROFILE_SINGLE.replace(
                        ':id',
                        String(person.id),
                      )}
                      className="btn btn-primary min-w-0 flex-1"
                    >
                      View Profile
                    </Link>
                    {activeTab === 'pending' ? (
                      <>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            requestActions.accept.mutate(person.id)
                          }
                          className="btn-icon h-10 w-10 border border-emerald-200 text-emerald-700"
                          aria-label={`Accept ${name}'s follow request`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            requestActions.reject.mutate(person.id)
                          }
                          className="btn-icon h-10 w-10 border border-red-200 text-red-600"
                          aria-label={`Decline ${name}'s follow request`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : activeTab === 'following' ? (
                      <>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => unfollowMutation.mutate(person.id)}
                          className="btn-icon h-10 w-10 border border-slate-300 text-indigo-600"
                          aria-label={`Unfollow ${name}`}
                        >
                          <UserRoundCheck className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/chat/${person.id}`)}
                          className="btn-icon h-10 w-10 border border-slate-300 text-slate-500"
                          aria-label={`Message ${name}`}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </button>
                      </>
                    ) : activeTab === 'followers' &&
                      person.followStatus === 'none' ? (
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => followMutation.mutate(person.id)}
                        className="btn-icon h-10 w-10 border border-slate-300 text-indigo-600"
                        aria-label={`Follow ${name} back`}
                      >
                        <UserRoundCheck className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate(`/chat/${person.id}`)}
                        className="btn-icon h-10 w-10 border border-slate-300 text-slate-500"
                        aria-label={`Message ${name}`}
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {peopleQuery.hasNextPage && (
            <div className="mt-6 text-center">
              <button
                type="button"
                disabled={peopleQuery.isFetchingNextPage}
                onClick={() => void peopleQuery.fetchNextPage()}
                className="btn btn-secondary"
              >
                {peopleQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default ConnectionsScreen;
