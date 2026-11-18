import type { DashboardCopy } from "@/content/dashboard/messages";
import { Construction } from "lucide-react";

type DashboardStubProps = {
  copy: DashboardCopy;
};

export function DashboardStub({ copy }: DashboardStubProps) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-2xl bg-surface px-6 py-16 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-inset text-muted">
        <Construction className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      </span>
      <h2 className="mt-4 font-display text-lg font-semibold tracking-tight text-ink">
        {copy.stub.title}
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{copy.stub.description}</p>
    </div>
  );
}
