"use client";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoadingSpinner } from "@/components/FeedbackStates";

function RedirectToVerifyEmail() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const query = searchParams.toString();
    router.replace(`/verify-email${query ? `?${query}` : ""}`);
  }, [router, searchParams]);

  return (
    <div className="flex-1 flex items-center justify-center bg-canvas p-8">
      <LoadingSpinner label="Đang chuyển hướng..." />
    </div>
  );
}

export default function AuthVerifyEmailRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center bg-canvas p-8">
          <LoadingSpinner label="Đang tải..." />
        </div>
      }
    >
      <RedirectToVerifyEmail />
    </Suspense>
  );
}
