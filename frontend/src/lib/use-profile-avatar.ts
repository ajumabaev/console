"use client";

import { useSyncExternalStore } from "react";

import {
  getProfileAvatarUrl,
  subscribeProfileAvatar,
} from "@/lib/profile-avatar-store";

export function useProfileAvatar(): string | null {
  return useSyncExternalStore(
    subscribeProfileAvatar,
    getProfileAvatarUrl,
    () => null,
  );
}
