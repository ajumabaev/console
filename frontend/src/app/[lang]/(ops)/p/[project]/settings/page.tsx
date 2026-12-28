import { notFound } from "next/navigation";

import { OpsStoreSettings } from "@/components/ops/ops-views";

export default async function ProjectSettingsPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  if (project !== "starpay" && project !== "bitz") notFound();
  return <OpsStoreSettings />;
}
