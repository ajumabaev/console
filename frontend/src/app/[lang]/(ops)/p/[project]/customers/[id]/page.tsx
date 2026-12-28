import { notFound } from "next/navigation";

import { OpsCustomerDetail } from "@/components/ops/ops-views";

export default async function ProjectCustomerPage({
  params,
}: {
  params: Promise<{ project: string; id: string }>;
}) {
  const { project, id } = await params;
  if (project !== "starpay" && project !== "bitz") notFound();
  return <OpsCustomerDetail customerId={id} />;
}
