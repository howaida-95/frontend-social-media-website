function FeedSkeleton() {
  return (
    <div aria-label="Loading feed" aria-busy="true" className="space-y-4">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-lg border border-(--color-border) bg-(--color-surface) p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-(--color-neutral-100)" />
            <div className="space-y-2">
              <div className="h-3 w-28 rounded bg-(--color-neutral-100)" />
              <div className="h-2.5 w-20 rounded bg-(--color-neutral-100)" />
            </div>
          </div>
          <div className="mb-2 h-3 w-full rounded bg-(--color-neutral-100)" />
          <div className="h-3 w-3/4 rounded bg-(--color-neutral-100)" />
          {index === 0 ? (
            <div className="mt-4 aspect-[16/10] rounded-md bg-(--color-neutral-100)" />
          ) : null}
        </div>
      ))}
      <span className="sr-only">Loading posts</span>
    </div>
  );
}

export default FeedSkeleton;