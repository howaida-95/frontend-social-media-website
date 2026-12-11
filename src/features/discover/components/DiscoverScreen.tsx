
import { useEffect, useState } from 'react';
import {
  LockKeyhole,
  MapPin,
  MessageCircle,
  Search,
  UserPlus,
  UserRound,
  UserRoundCheck,
  UsersRound,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { NetworkAvatar } from '@/features/connections/components/NetworkAvatar';
import {
  useDiscoverPeople,
  useFollowUser,
  useUnfollowUser,
} from '@/features/connections/hooks/useConnections';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { getApiError } from '@/utils/error';

const getName = (firstName: string, lastName: string, username: string) =>
  `${firstName} ${lastName}`.trim() || username;

function DiscoverScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const peopleQuery = useDiscoverPeople(user?.id ?? null, debouncedSearch);
  const followMutation = useFollowUser();
  const unfollowMutation = useUnfollowUser();
  const people = (peopleQuery.data?.pages ?? []).flatMap((page) => page.data);
  const actionError = followMutation.error ?? unfollowMutation.error;
  const isMutating = followMutation.isPending || unfollowMutation.isPending;

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [search]);

  const toggleFollow = (personId: number, isFollowing: boolean) => {
    if (isFollowing) {
      unfollowMutation.mutate(personId);
    } else {
      followMutation.mutate(personId);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-(--color-content)">
          Discover People
        </h1>
        <p className="mt-1 text-sm text-content-muted">
          Connect with amazing people and grow your network
        </p>
      </header>

      <label className="mb-6 flex items-center gap-3 rounded-lg border border-(--color-border) bg-white px-4 py-3 shadow-card focus-within:ring-2 focus-within:ring-indigo-100">
        <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="sr-only">Search people</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search people by name, username, bio, or location..."
          className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
        />
      </label>

      {actionError && (
        <p
          className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {getApiError(actionError).message}
        </p>
      )}

      {peopleQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-72 animate-pulse rounded-lg border border-(--color-border) bg-white"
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
        <section className="rounded-lg border border-(--color-border) bg-white px-6 py-14 text-center shadow-card">
          <UsersRound
            className="mx-auto h-10 w-10 text-slate-400"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-semibold text-(--color-content)">
            {debouncedSearch ? 'No people found' : 'You’re all caught up'}
          </h2>
          <p className="mt-1 text-sm text-content-muted">
            {debouncedSearch
              ? 'Try another name, username, bio, or location.'
              : 'Check back later to discover more people.'}
          </p>
        </section>
      ) : (
        <>
          <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {people.map((person) => {
              const name = getName(
                person.firstName,
                person.lastName,
                person.username,
              );
              const hasFollowRelationship = person.followStatus !== 'none';
              const isPending = person.followStatus === 'pending';

              return (
                <article
                  key={person.id}
                  className="flex min-w-0 flex-col items-center rounded-lg border border-(--color-border) bg-white px-4 py-5 text-center shadow-card"
                >
                  <NetworkAvatar
                    name={name}
                    avatar={person.avatar}
                    size="large"
                  />
                  <h2 className="mt-3 max-w-full truncate text-sm font-semibold text-(--color-content)">
                    {name}
                  </h2>
                  <p className="max-w-full truncate text-xs text-content-muted">
                    @{person.username}
                  </p>
                  {person.isPrivate && (
                    <span className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                      <LockKeyhole className="h-3 w-3" aria-hidden="true" />
                      Private account
                    </span>
                  )}
                  <p className="mt-2 line-clamp-3 min-h-12 text-xs leading-5 text-slate-600">
                    {person.bio || 'No bio added yet.'}
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {person.location && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {person.location}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600">
                      <UsersRound className="h-3 w-3" aria-hidden="true" />
                      {person.followerCount}{' '}
                      {person.followerCount === 1 ? 'Follower' : 'Followers'}
                    </span>
                  </div>
                  {person.followsYou && (
                    <span className="mt-2 text-xs font-medium text-indigo-600">
                      Follows you
                    </span>
                  )}
                  <div className="mt-auto flex w-full items-center gap-2 pt-4">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() =>
                        toggleFollow(person.id, hasFollowRelationship)
                      }
                      className={`btn btn-primary min-w-0 flex-1 ${
                        isPending ? 'opacity-80' : ''
                      }`}
                    >
                      {person.followStatus === 'accepted' ? (
                        <UserRoundCheck
                          className="h-4 w-4"
                          aria-hidden="true"
                        />
                      ) : (
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                      )}
                      {isPending
                        ? 'Requested'
                        : person.followStatus === 'accepted'
                          ? 'Following'
                          : person.followsYou
                            ? 'Follow back'
                            : 'Follow'}
                    </button>
                    {person.followStatus === 'accepted' ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/chat/${person.id}`)}
                        className="btn-icon h-10 w-10 shrink-0 border border-slate-300 text-slate-500"
                        aria-label={`Message ${name}`}
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                    ) : (
                      <Link
                        to={ROUTES.PROFILE_SINGLE.replace(
                          ':id',
                          String(person.id),
                        )}
                        className="btn-icon h-10 w-10 shrink-0 border border-slate-300 text-slate-500"
                        aria-label={`View ${name}'s profile`}
                      >
                        <UserRound className="h-4 w-4" />
                      </Link>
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

export default DiscoverScreen;
