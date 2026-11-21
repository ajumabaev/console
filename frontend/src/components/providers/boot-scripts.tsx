"use client";

import { avatarApplyScript, avatarBootScript } from "@/lib/avatar-boot-script";
import { CF_BOOT_SCRIPT_PROPS } from "@/lib/cf-boot";
import { sidebarBootScript } from "@/lib/sidebar-boot-script";

/**
 * Blocking boot scripts: emit only during SSR.
 * Theme boot lives in root layout <head> (first) for zero FOUC.
 * Client render returns null so React 19 does not warn about <script> in components.
 * CF_BOOT_SCRIPT_PROPS: Rocket Loader opt-out for these boots only (not Next chunks).
 */
export function BootHeadScripts() {
  if (typeof window !== "undefined") return null;

  return (
    <>
      <script
        id="storebox-sidebar-boot"
        {...CF_BOOT_SCRIPT_PROPS}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: sidebarBootScript }}
      />
      <script
        id="storebox-avatar-boot"
        {...CF_BOOT_SCRIPT_PROPS}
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
      {...CF_BOOT_SCRIPT_PROPS}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: avatarApplyScript }}
    />
  );
}
