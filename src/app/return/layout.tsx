import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ReturnShell } from "../../components/return/return-shell";
import { ReturnStoreProvider } from "../../stores/return-store-context";

export const metadata: Metadata = {
  title: "Your 2025 return",
  robots: { index: false, follow: false },
};

export default function ReturnLayout({ children }: { children: ReactNode }) {
  return (
    <ReturnStoreProvider>
      <ReturnShell>{children}</ReturnShell>
    </ReturnStoreProvider>
  );
}
