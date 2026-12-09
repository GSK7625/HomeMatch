"use client";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoadingSpinner } from "@/components/FeedbackStates";

function RedirectToResetPassword() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const query = searchParams.toString();
    router.replace(`/reset-password${query ? `?${query}` : ""}`);
  }, [router, searchParams]);

  return (
    <div className="flex-1 flex items-center justify-center bg-canvas p-8">
      <LoadingSpinner label="Đang chuyển hướng..." />
    </div>
  );
}

export default function AuthResetPasswordRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center bg-canvas p-8">
          <LoadingSpinner label="Đang tải..." />
        </div>
      }
    >
      <RedirectToResetPassword />
    </Suspense>
  );
}
