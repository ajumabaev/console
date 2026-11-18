"use client";

import { User } from "lucide-react";

import { cn } from "@/lib/cn";

type ProfileAvatarProps = {
  src: string | null;
  className?: string;
  iconClassName?: string;
};

export function ProfileAvatar({
  src,
  className,
  iconClassName,
}: ProfileAvatarProps) {
  const hasSrc = Boolean(src);

  return (
    <span
      data-profile-avatar-root=""
      suppressHydrationWarning
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-canvas text-muted",
        className,
      )}
      aria-hidden
    >
      <img
        data-avatar-image=""
        alt=""
        src={src || undefined}
        suppressHydrationWarning
        className={cn(
          "absolute inset-0 h-full w-full object-cover",
          !hasSrc && "hidden",
        )}
      />
      <span
        data-avatar-fallback=""
        className={cn(
          "inline-flex h-full w-full items-center justify-center",
          hasSrc && "hidden",
        )}
      >
        <User className={iconClassName} strokeWidth={1.75} />
      </span>
    </span>
  );
}
