"use client";

import { avatarApplyScript, avatarBootScript } from "@/lib/avatar-boot-script";
import { sidebarBootScript } from "@/lib/sidebar-boot-script";

/**
 * Blocking boot scripts: emit only during SSR.
 * Theme boot lives in root layout <head> (first) for zero FOUC.
 * Client render returns null so React 19 does not warn about <script> in components.
 */
export function BootHeadScripts() {
  if (typeof window !== "undefined") return null;

  return (
    <>
      <script
        id="storebox-sidebar-boot"
        data-cfasync="false"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: sidebarBootScript }}
      />
      <script
        id="storebox-avatar-boot"
        data-cfasync="false"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: avatarBootScript }}
      />
    </>
  );
}

export function BootBodyScripts() {
  if (typeof window !== "undefined") return null;

  return (
    <script
      id="storebox-avatar-apply"
      data-cfasync="false"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: avatarApplyScript }}
    />
  );
}
