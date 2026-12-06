"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthContext";

export function RoleGuard({ role: allowedRole, children }: {
  role: "Tenant" | "Landlord";
  children: React.ReactNode;
}) {
  const { user, role, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = !isLoading && !!user && role === allowedRole;

  useEffect(() => {
    if (isLoading || allowed) return;
    const target = !user
      ? `/auth/login?redirect=${encodeURIComponent(pathname + window.location.search)}`
      : role === "Admin" ? "/admin/dashboard"
      : role === "Landlord" ? "/landlord/dashboard" : "/tenant/dashboard";
    router.replace(target);
  }, [isLoading, allowed, user, role, pathname, router]);

  if (!allowed) return <p role="status" className="p-12 text-center text-sm text-slate-500">Đang kiểm tra quyền truy cập...</p>;
  return <React.Fragment key={user.accountId || user.email}>{children}</React.Fragment>;
}
