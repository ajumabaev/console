import type { ReactNode } from "react";

import { AccountFrame } from "@/market/components/profile/profile-shell";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <AccountFrame>{children}</AccountFrame>;
}
