import type { MessageUser } from "@/features/messages/types/message.types";

interface MessageAvatarProps {
  user: Pick<MessageUser, "firstName" | "lastName" | "username" | "avatar">;
  size?: "sm" | "md" | "lg";
}

export function MessageAvatar({ user, size = "md" }: MessageAvatarProps) {
  const displayName =
    `${user.firstName} ${user.lastName}`.trim() || user.username || "User";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const sizeClass = {
    sm: "h-9 w-9 text-xs",
    md: "h-12 w-12 text-sm",
    lg: "h-12 w-12 text-sm sm:h-14 sm:w-14",
  }[size];

  return user.avatar ? (
    <img
      src={user.avatar}
      alt=""
      className={`${sizeClass} shrink-0 rounded-full object-cover`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-(--color-primary)`}
    >
      {initials || "U"}
    </span>
  );
}
