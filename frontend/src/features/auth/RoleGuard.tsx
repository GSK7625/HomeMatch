"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthContext";
import { LoadingSpinner } from "@/components/FeedbackStates";

export function RoleGuard({
  role: allowedRole,
  children,
}: {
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
      : role === "Admin"
      ? "/admin/dashboard"
      : role === "Landlord"
      ? "/landlord/dashboard"
      : "/tenant/dashboard";
    router.replace(target);
  }, [isLoading, allowed, user, role, pathname, router]);

  if (!allowed) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <LoadingSpinner label="Đang kiểm tra quyền truy cập..." />
      </div>
    );
  }
  return <React.Fragment key={user.accountId || user.email}>{children}</React.Fragment>;
}
