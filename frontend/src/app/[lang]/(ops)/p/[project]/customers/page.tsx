import { notFound } from "next/navigation";

import { OpsCustomers } from "@/components/ops/ops-views";

export default async function ProjectCustomersPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  if (project !== "starpay" && project !== "bitz") notFound();
  return <OpsCustomers />;
}
