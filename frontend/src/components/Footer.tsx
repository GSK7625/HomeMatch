import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export const Footer = React.memo(function Footer() {
  return (
    <footer className="bg-stone-900 text-stone-300 text-sm mt-auto border-t border-stone-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24 lg:py-8">
        <h2 className="sr-only">Thông tin và điều hướng chân trang</h2>

        {/* Compact Brand + Links Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pb-6">
          <div className="md:col-span-2 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" />
              <span className="font-heading text-white font-bold text-lg tracking-tight">HomeMatch</span>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed max-w-sm">
              Nền tảng kết nối trực tiếp người thuê và chủ nhà, minh bạch chi phí, hợp đồng và hóa đơn điện nước.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold text-xs uppercase tracking-wider mb-2.5">
              Dành cho người thuê
            </h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link href="/listings" className="text-stone-300 hover:text-white transition-colors">
                  Tìm phòng trọ &amp; Căn hộ
                </Link>
              </li>
              <li>
                <Link href="/compare" className="text-stone-300 hover:text-white transition-colors">
                  So sánh phòng
                </Link>
              </li>
              <li>
                <Link href="/tenant/viewings" className="text-stone-300 hover:text-white transition-colors">
                  Lịch hẹn xem phòng
                </Link>
              </li>
              <li>
                <Link href="/tenant/dashboard" className="text-stone-300 hover:text-white transition-colors">
                  Hợp đồng &amp; Hóa đơn
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-xs uppercase tracking-wider mb-2.5">
              Dành cho chủ nhà
            </h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link href="/landlord/dashboard" className="text-stone-300 hover:text-white transition-colors">
                  Dashboard chủ nhà
                </Link>
              </li>
              <li>
                <Link href="/landlord/properties" className="text-stone-300 hover:text-white transition-colors">
                  Quản lý phòng &amp; Tin đăng
                </Link>
              </li>
              <li>
                <Link href="/landlord/utilities" className="text-stone-300 hover:text-white transition-colors">
                  Điện nước &amp; Hóa đơn
                </Link>
              </li>
              <li>
                <Link href="/landlord/contracts" className="text-stone-300 hover:text-white transition-colors">
                  Hợp đồng &amp; Công nợ
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Legal Links */}
        <div className="pt-5 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-center sm:text-left">
          <p className="text-stone-300">© 2026 HomeMatch.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-stone-300 text-xs">
            <Link href="/legal/quy-che-hoat-dong" className="hover:text-white transition-colors">
              Quy chế hoạt động
            </Link>
            <span aria-hidden="true">•</span>
            <Link href="/legal/chinh-sach-bao-mat" className="hover:text-white transition-colors">
              Chính sách bảo mật
            </Link>
            <span aria-hidden="true">•</span>
            <Link href="/legal/giai-quyet-tranh-chap" className="hover:text-white transition-colors">
              Giải quyết tranh chấp
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
});
