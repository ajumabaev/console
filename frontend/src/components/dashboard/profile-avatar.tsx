"use client";

import { useEffect, useState } from "react";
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
  iconClassName = "h-4 w-4",
}: ProfileAvatarProps) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [src]);
  const showImage = Boolean(src) && !broken;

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
        src={showImage ? src || undefined : undefined}
        suppressHydrationWarning
        onError={() => setBroken(true)}
        className={cn(
          "absolute inset-0 h-full w-full object-cover",
          !showImage && "hidden",
        )}
      />
      <span
        data-avatar-fallback=""
        className={cn(
          "inline-flex h-full w-full items-center justify-center",
          showImage && "hidden",
        )}
      >
        <User className={iconClassName} strokeWidth={1.75} />
      </span>
    </span>
  );
}
