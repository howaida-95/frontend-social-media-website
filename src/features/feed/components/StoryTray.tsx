import { Plus } from 'lucide-react';

function StoryTray() {
  return (
    <section aria-labelledby="stories-heading" className="mb-5">
      <div className="mb-2 flex items-center justify-between">
        <h2
          id="stories-heading"
          className="text-sm font-semibold text-(--color-content)"
        >
          Stories
        </h2>
        <span className="text-xs text-(--color-content-muted)">
          Coming soon
        </span>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1">
        <button
          type="button"
          disabled
          aria-label="Create story, coming soon"
          className="flex h-24 w-20 shrink-0 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-(--color-primary-light) bg-(--color-surface) text-xs text-(--color-content-muted) opacity-75"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-(--color-primary) text-white">
            <Plus aria-hidden="true" className="h-4 w-4" />
          </span>
          Create story
        </button>
      </div>
    </section>
  );
}

export default StoryTray;