import Link from "next/link";

export default function NotFound() {
  return (
    <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
      <p className="text-5xl font-black text-blue-600">404</p>
      <h1 className="text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="text-slate-600">Đường dẫn không tồn tại hoặc nội dung đã được chuyển đi.</p>
      <Link href="/" className="inline-block rounded-xl bg-blue-600 px-5 py-3 font-bold text-white">Về trang chủ</Link>
    </main>
  );
}
