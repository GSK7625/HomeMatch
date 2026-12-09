import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Plus_Jakarta_Sans, Dancing_Script } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/features/auth/AuthContext";
import { FavoritesProvider } from "@/features/favorites/FavoritesContext";
import { ToastProvider } from "@/components/Toast";
import { Navbar } from "@/components/Navbar";
import { BottomNav } from "@/components/BottomNav";
import { Footer } from "@/components/Footer";
import { ComparisonBar } from "@/components/ComparisonBar";
import { cn } from "@/lib/utils";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-heading",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

const dancingScript = Dancing_Script({
  subsets: ["latin", "vietnamese"],
  variable: "--font-signature",
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0F766E",
};

export const metadata: Metadata = {
  title: "HomeMatch - Hệ Thống Hỗ Trợ Tìm Kiếm Thuê Nhà & Quản Lý Cho Thuê",
  description:
    "Nền tảng kết nối trực tiếp người thuê và chủ nhà, tối ưu hóa tìm kiếm phòng trọ, quản lý hợp đồng, hóa đơn điện nước và vận hành thông minh.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={cn(
        beVietnamPro.variable,
        plusJakartaSans.variable,
        dancingScript.variable
      )}
    >
      <body className="font-sans antialiased min-h-screen flex flex-col bg-canvas print:bg-white text-ink-primary selection:bg-primary-100 selection:text-primary-900">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-primary-600 focus:text-white focus:text-sm focus:font-semibold focus:shadow-modal focus:outline-none"
        >
          Bỏ qua đến nội dung chính
        </a>
        <AuthProvider>
          <FavoritesProvider>
            <ToastProvider>
              <div className="print:hidden">
                <Navbar />
              </div>
              <main id="main-content" className="flex-1 flex flex-col">
                {children}
              </main>
              <ComparisonBar />
              <div className="print:hidden">
                <Footer />
              </div>
              <div className="print:hidden">
                <BottomNav />
              </div>
            </ToastProvider>
          </FavoritesProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
