import { notFound } from "next/navigation";

import { OpsHome } from "@/components/ops/ops-views";

export default async function ProjectHomePage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  if (project !== "starpay" && project !== "bitz") notFound();
  return <OpsHome />;
}
