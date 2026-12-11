import { UserRound } from 'lucide-react';

interface NetworkAvatarProps {
  name: string;
  avatar: string | null;
  size?: 'small' | 'large';
}

export function NetworkAvatar({
  name,
  avatar,
  size = 'large',
}: NetworkAvatarProps) {
  const sizeClass =
    size === 'large' ? 'h-16 w-16 text-xl' : 'h-12 w-12 text-base';

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-50 font-semibold text-indigo-600 ${sizeClass}`}
    >
      {avatar ? (
        <img src={avatar} alt="" className="h-full w-full object-cover" />
      ) : name ? (
        name
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase())
          .join('')
      ) : (
        <UserRound aria-hidden="true" />
      )}
    </div>
  );
}
