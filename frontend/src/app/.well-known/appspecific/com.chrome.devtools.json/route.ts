import { NextResponse } from "next/server";

/** Stable project id for Chrome DevTools automatic workspaces. */
const WORKSPACE_UUID = "e6d86ed8-4bb5-42aa-8d22-ec2e00e4c0bb";

/**
 * Override Next's Docker `/app` root — Chrome on Windows rejects it
 * ("Can't add file system: <illegal path>").
 *
 * Set `CHROME_DEVTOOLS_WORKSPACE_ROOT` to the host absolute path, e.g.
 * `W:/projects/main/storebox/frontend`.
 */
export function GET() {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }

  const root = (process.env.CHROME_DEVTOOLS_WORKSPACE_ROOT || "").trim();
  // Empty / Docker cwd → don't advertise a workspace (avoids Chrome illegal path).
  if (!root || root === "/app" || root === "/") {
    return new NextResponse(null, { status: 404 });
  }

  // Normalize Windows paths for Chrome (forward slashes are accepted).
  const normalized = root.replace(/\\/g, "/");

  return NextResponse.json(
    {
      workspace: {
        uuid: WORKSPACE_UUID,
        root: normalized,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
