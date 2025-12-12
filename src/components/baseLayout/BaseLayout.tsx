"use client";

import type { ReactNode } from "react";

export default function BaseLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}
