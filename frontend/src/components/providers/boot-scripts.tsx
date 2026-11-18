"use client";

import { avatarApplyScript, avatarBootScript } from "@/lib/avatar-boot-script";
import { sidebarBootScript } from "@/lib/sidebar-boot-script";
import { themeBootScript } from "@/lib/theme-boot-script";

/**
 * Blocking boot scripts: emit only during SSR.
 * Client render returns null so React 19 does not warn about <script> in components
 * (scripts still ran from the SSR HTML before hydration).
 */
export function BootHeadScripts() {
  if (typeof window !== "undefined") return null;

  return (
    <>
      <script
        id="storebox-theme-boot"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: themeBootScript }}
      />
      <script
        id="storebox-sidebar-boot"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: sidebarBootScript }}
      />
      <script
        id="storebox-avatar-boot"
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
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: avatarApplyScript }}
    />
  );
}
