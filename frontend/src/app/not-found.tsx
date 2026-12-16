import Link from "next/link";
import { ArrowLeft, Compass, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-16 sm:py-24 w-full flex-1 flex items-center justify-center">
      <div className="w-full bg-surface rounded-2xl border border-stone-200 shadow-card p-8 sm:p-10 text-center space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 border border-primary-100 text-primary-700 text-xs font-semibold">
          <Compass className="w-4 h-4" aria-hidden="true" />
          <span>Lỗi 404</span>
        </div>

        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
          Không tìm thấy trang yêu cầu
        </h1>

        <p className="text-sm text-ink-secondary leading-relaxed max-w-md mx-auto">
          Đường dẫn không tồn tại, tin đăng đã được gỡ hoặc nội dung đã được chuyển sang địa chỉ khác.
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Về trang chủ</span>
          </Link>
          <Link
            href="/listings"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-surface hover:bg-subtle text-ink-primary border border-stone-300 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>Khám phá phòng</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
