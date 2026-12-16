import Link from "next/link";
import { notFound } from "next/navigation";

// Draft copy: requires product/legal approval before publication as official policy.
const policies: Record<string, { title: string; paragraphs: string[] }> = {
  "quy-che-hoat-dong": {
    title: "Quy chế hoạt động",
    paragraphs: [
      "HomeMatch kết nối người tìm thuê với chủ nhà thông qua tin đăng, trao đổi tin nhắn và lịch hẹn xem phòng.",
      "Chủ nhà quản lý phòng và gửi tin đăng để quản trị viên xét duyệt. Người thuê có thể tìm kiếm, lưu tin và đặt lịch xem phòng bằng tài khoản của mình.",
      "Trước khi thuê, hãy kiểm tra thông tin phòng, chi phí và điều khoản hợp đồng với chủ nhà. Bạn có thể dùng chức năng báo cáo trên trang chi tiết tin đăng để phản ánh nội dung cần kiểm tra.",
    ],
  },
  "chinh-sach-bao-mat": {
    title: "Chính sách bảo mật",
    paragraphs: [
      "HomeMatch sử dụng thông tin tài khoản như email, tên và số điện thoại để hỗ trợ đăng nhập, hồ sơ và các hoạt động thuê nhà trên hệ thống.",
      "Tin nhắn, lịch hẹn và thông tin hợp đồng được xử lý để cung cấp các chức năng tương ứng. Ảnh và video tải lên được lưu trữ để hiển thị nội dung tin đăng.",
      "Bạn có thể xem và cập nhật thông tin hồ sơ trong phần Cài đặt tài khoản. Hãy đăng xuất khi sử dụng thiết bị dùng chung và không chia sẻ mật khẩu hoặc mã xác thực.",
    ],
  },
  "giai-quyet-tranh-chap": {
    title: "Giải quyết tranh chấp",
    paragraphs: [
      "Khi thông tin phòng hoặc giao dịch phát sinh vấn đề, hãy lưu lại tin đăng, trao đổi tin nhắn, lịch hẹn và các chứng từ liên quan.",
      "Bạn có thể trao đổi với bên còn lại qua Tin nhắn. Nếu tin đăng có nội dung vi phạm, hãy đăng nhập và sử dụng chức năng báo cáo trên trang chi tiết tin đăng để gửi nội dung cho quản trị viên xem xét.",
      "Việc gửi báo cáo không thay thế thỏa thuận giữa các bên hoặc các thủ tục giải quyết tranh chấp theo quy định áp dụng.",
    ],
  },
};

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = Object.prototype.hasOwnProperty.call(policies, slug) ? policies[slug] : undefined;
  if (!policy) notFound();
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary">{policy.title}</h1>
      <p className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">Bản dự thảo thông tin — đang chờ phê duyệt chính sách chính thức.</p>
      {policy.paragraphs.map(text => <p key={text} className="leading-relaxed text-ink-secondary">{text}</p>)}
      <Link href="/" className="inline-block font-semibold text-primary-600 hover:text-primary-700 hover:underline">Về trang chủ</Link>
    </div>
  );
}
