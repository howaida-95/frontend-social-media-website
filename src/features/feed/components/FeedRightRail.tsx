import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';

const recentMessages = [
  {
    name: 'Richard Hendricks',
    preview: 'I seen your profile',
    time: '3 hours ago',
    avatar: 'https://i.pravatar.cc/64?img=12',
  },
  {
    name: 'John Warren',
    preview: 'This is a Samsung Tablet!',
    time: '8 days ago',
    avatar: 'https://i.pravatar.cc/64?img=32',
  },
  {
    name: 'Alex James',
    preview: 'how are you',
    time: '15 days ago',
    avatar: 'https://i.pravatar.cc/64?img=45',
    unread: true,
  },
];

function FeedRightRail() {
  return (
    <aside aria-label="Feed sidebar" className="hidden w-80 shrink-0 xl:block">
      <section className="mb-4 rounded-lg border border-(--color-border) bg-(--color-surface) p-4 shadow-card">
        <h2 className="mb-2 text-xs font-semibold text-(--color-content)">
          Sponsored
        </h2>
        <img
          src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=640&q=80"
          alt="Hands typing on a laptop"
          className="aspect-video w-full rounded-md object-cover"
        />
        <p className="mt-2 text-xs font-medium text-(--color-content)">
          Email marketing
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-(--color-content-muted)">
          Supercharge your marketing with a powerful, easy-to-use platform built
          for results.
        </p>
      </section>

      <section className="rounded-lg border border-(--color-border) bg-(--color-surface) p-4 shadow-card">
        <h2 className="mb-3 text-xs font-semibold text-(--color-content)">
          Recent Messages
        </h2>
        <ul className="space-y-3">
          {recentMessages.map((message) => (
            <li key={message.name}>
              <Link
                to={ROUTES.MESSAGES}
                className="flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
              >
                <img
                  src={message.avatar}
                  alt=""
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-(--color-content)">
                      {message.name}
                    </span>
                    <span className="shrink-0 text-[9px] text-(--color-content-muted)">
                      {message.time}
                    </span>
                  </span>
                  <span className="block truncate text-[10px] text-(--color-content-muted)">
                    {message.preview}
                  </span>
                </span>
                {message.unread ? (
                  <span
                    aria-label="Unread message"
                    className="h-2 w-2 shrink-0 rounded-full bg-(--color-primary-light)"
                  />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

export default FeedRightRail;