import { notFound } from "next/navigation";

import { OpsOrderDetail } from "@/components/ops/ops-views";

export default async function ProjectOrderPage({
  params,
}: {
  params: Promise<{ project: string; id: string }>;
}) {
  const { project, id } = await params;
  if (project !== "starpay" && project !== "bitz") notFound();
  return <OpsOrderDetail orderId={id} />;
}
