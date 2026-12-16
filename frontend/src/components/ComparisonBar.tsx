"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Scale, X } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { compareSelection } from "@/lib/compare-selection";

export function ComparisonBar() {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setIds(compareSelection.getIds());
    sync();
    window.addEventListener("homematch:compare-updated", sync);
    return () => window.removeEventListener("homematch:compare-updated", sync);
  }, []);

  const showOnPage =
    pathname === "/" ||
    pathname === "/listings" ||
    pathname?.startsWith("/listings/") ||
    pathname === "/tenant/favorites";
  if (isLoading || !user || !showOnPage || ids.length === 0) return null;

  const isListingDetail = /^\/listings\/[^\/]+$/.test(pathname || "");

  return (
    <div
      role="region"
      aria-label="Thanh chọn phòng so sánh"
      className={`fixed ${
        isListingDetail ? "bottom-[76px]" : "bottom-[72px]"
      } lg:bottom-6 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-40 bg-stone-900/95 backdrop-blur-md text-white px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl shadow-modal border border-stone-700 flex items-center justify-between sm:justify-center gap-2.5 sm:gap-3 print:hidden`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Scale className="w-4 h-4 sm:w-5 sm:h-5 text-primary-300 shrink-0" aria-hidden="true" />
        <span className="text-xs font-semibold whitespace-nowrap">
          Đã chọn <span className="text-primary-300 font-bold tabular-nums">{ids.length}/3</span> phòng
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Link
          href="/compare"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-accent-600 hover:bg-accent-700 text-white text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span>So sánh ngay</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={() => {
            void compareSelection.clear();
          }}
          aria-label="Bỏ chọn so sánh"
          title="Bỏ chọn so sánh"
          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-stone-300 hover:text-white hover:bg-stone-800 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
