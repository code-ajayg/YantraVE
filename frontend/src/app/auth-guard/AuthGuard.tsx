"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { restoreSession, isAuthenticated } from "@/lib/auth";

export function AuthGuard({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const router = useRouter();
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    restoreSession();
    setChecked(true);
    if (!isAuthenticated() && pathname !== "/login") {
      router.push("/login");
    }
  }, [router, pathname]);

  if (!checked) {
    return null;
  }

  return <>{children}</>;
}
