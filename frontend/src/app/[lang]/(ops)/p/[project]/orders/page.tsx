import { notFound } from "next/navigation";

import { OpsOrders } from "@/components/ops/ops-views";

export default async function ProjectOrdersPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  if (project !== "starpay" && project !== "bitz") notFound();
  return <OpsOrders />;
}
