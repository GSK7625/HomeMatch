# Đề xuất Hệ thống Thiết kế (Design System) — HomeMatch (Giai đoạn 2)

**Ngày lập:** 08/12/2026  
**Nhánh làm việc:** `feature/frontend-ui-ux-audit`  
**Cơ sở đầu vào:**
- Báo cáo khảo sát hiện trạng Giai đoạn 1: [audit.md](./audit.md)
- Output từ `ui-ux-pro-max` (`--design-system --persist`):
  - Global Master: [MASTER.md](../../design-system/homematch/MASTER.md)
  - Page Overrides: [listings.md](../../design-system/homematch/pages/listings.md), [dashboard.md](../../design-system/homematch/pages/dashboard.md)
- Bản xem trước trực quan tương tác: [design-system-preview.html](./design-system-preview.html)

> **Lưu ý kỹ thuật về công cụ:** Script `.agent/skills/ui-ux-pro-max/scripts/search.py` hỗ trợ `--design-system`, `--persist`, `--page`, `--format`, nhưng **không có cờ `--preview`** trong CLI hiện có. Vì vậy, ngoài các file persisted trong `design-system/homematch/`, hệ thống đã tạo file xem trước HTML độc lập [design-system-preview.html](./design-system-preview.html) cho phép chuyển đổi trực tiếp giữa 3 phương án ngay trên trình duyệt mà không chỉnh sửa bất kỳ mã nguồn ứng dụng nào.

---

## 1. Bối cảnh sản phẩm & Mục tiêu Design System

HomeMatch là nền tảng **kết nối thuê phòng & quản lý nhà trọ trực tiếp** phục vụ đồng thời hai tệp người dùng có nhu cầu thị giác rất khác nhau:

1. **B2C — Người thuê nhà (Sinh viên, nhân viên văn phòng, hộ gia đình trẻ):**
   - Cần tìm phòng nhanh, so sánh giá/điện nước minh bạch, đặt lịch xem phòng và ký hợp đồng an toàn trên **Mobile (375px)** và **Desktop**.
   - Ưu tiên cảm giác **tin cậy, thật, ấm áp, dễ quét thông tin**, ảnh phòng là trung tâm.
2. **B2B — Chủ nhà & Quản trị viên (Landlord / Admin):**
   - Thao tác mật độ dữ liệu cao: quản lý tòa nhà/phòng, tin đăng, chỉ số điện nước hàng loạt, hóa đơn, tuổi nợ, hợp đồng A4 và kiểm duyệt.
   - Ưu tiên **độ rõ ràng, cấu trúc lưới chặt chẽ, chữ số thẳng hàng (`tabular-nums`), phân biệt trạng thái tức thì**.

### Các vấn đề nền tảng từ Giai đoạn 1 bắt buộc được giải quyết
- **Chấm dứt lỗi CSS Tailwind v3:** Loại bỏ hoàn toàn cú pháp Tailwind v4 bị bỏ qua (`shadow-xs`, `shadow-2xs`, `bg-linear-b`, `w-4.5`, `animate-in` thiếu plugin) bằng token tương thích 100% Tailwind `3.4.17`.
- **Thiết lập Typography tiếng Việt:** Thay thế system font đơn điệu và 481 chỗ micro-text `9px–11px` bằng thang chữ tối thiểu `12px` (nhãn/badge), `14px–15px` (nội dung) và `16px` (input mobile để chống iOS Safari auto-zoom).
- **Đạt chuẩn tương phản WCAG 2.1 AA (>= 4.5:1):** Nâng màu chữ phụ từ `slate-400` (2.54:1) lên tối thiểu `4.5:1`–`7:1`.
- **Thống nhất UI Primitives & Accessibility:** Chuẩn hóa bộ `Button`, `Input/Select`, `Card`, `Badge`, `Table`, `Modal/ConfirmDialog`, `Navigation`; không lồng `<button>` trong `<Link>`, không dùng `window.confirm()`, bắt buộc `focus-visible` và `prefers-reduced-motion`.
- **Nguyên tắc chống giao diện "AI rập khuôn" (Anti-AI-Slop):**
  - ❌ **Không lạm dụng gradient tím/xanh chói hoặc nền tối nặng** ở Hero hay thẻ quảng cáo tách rời thân trang.
  - ❌ **Không dùng glassmorphism mờ đục vô nghĩa** trên nền trắng/sáng khiến chữ khó đọc.
  - ❌ **Không dùng emoji / ký tự unicode** thay thế icon (`👉`, `✍️`, `💡`, `★`, `✕`, `✓`) — dùng 100% `lucide-react` SVG đồng nhất nét vẽ.
  - ❌ **Không phóng to card/button bằng `scale`** gây giật bố cục khi hover; chỉ chuyển màu nền, viền hoặc đổ bóng mượt `150ms–250ms`.

---

## 2. Đề xuất 3 Phong cách Thiết kế & So sánh Ưu/Nhược điểm

Từ kết quả gốc của `ui-ux-pro-max` (`Marketplace / Directory`, `Minimalism & Swiss Style`, `Soft UI Evolution`) kết hợp đặc thù thị trường nhà ở Việt Nam, dưới đây là **3 phương án hoàn chỉnh** để lựa chọn:

### Phương án 1 (Khuyên dùng): **Warm Architectural Editorial** *(Kiến trúc Ấm áp & Tin cậy)*
- **Triết lý thẩm mỹ:** Lấy cảm hứng từ tạp chí kiến trúc đương đại kết hợp nền tảng bất động sản uy tín. Nền giấy ấm (`#FAF9F6`) giúp ảnh nội thất phòng trọ nổi bật tự nhiên và dịu mắt hơn nền trắng tinh chói; sắc **Pine Teal (`#0F766E`)** tạo cảm giác minh bạch, an toàn pháp lý (kế thừa từ palette `Real Estate/Property` của `ui-ux-pro-max`), kết hợp điểm nhấn **Terracotta (`#C2410C`)** ấm áp cho CTA chuyển đổi quan trọng (Đặt lịch xem, Đăng ký).
- **Font tiếng Việt:** Heading **`Be Vietnam Pro`** (600, 700 — thiết kế riêng cho dấu tiếng Việt sắc nét) + Body **`Plus Jakarta Sans`** (400, 500, 600 — hiện đại, thoáng, `tabular-nums` đẹp). *(Lưu ý: thay thế `Cinzel`/`Josefin Sans` trong output thô của skill vì cặp đó không tối ưu cho dấu tiếng Việt và bảng biểu SaaS).*
- **Bề mặt & Hình khối:** Thẻ trắng tinh (`#FFFFFF`) nổi trên nền Canvas `#FAF9F6` với viền mảnh `#E7E5E4` và bóng đổ tự nhiên cực nhẹ; bo góc vừa phải (`8px` nút/input, `12px` card, `16px` modal).

### Phương án 2: **Swiss Operational Clarity** *(Tối giản Thụy Sĩ & Chuẩn Vận hành)*
- **Triết lý thẩm mỹ:** Kế thừa và nâng cấp trực tiếp từ nền xanh dương hiện tại của HomeMatch theo chuẩn **Minimalism & Swiss Style** của `ui-ux-pro-max`: lưới 12 cột kỷ luật, đường viền `1px` sắc nét thay cho bóng đổ nặng, phân cấp thông tin bằng cỡ chữ và khoảng trắng toán học. Phù hợp nhất nếu ưu tiên cao độ cho **B2B SaaS** (bảng điện nước, hóa đơn, hợp đồng, dashboard tài chính).
- **Bảng màu:** Primary **Deep Maritime Blue (`#0369A1`)** + CTA / Secondary **Emerald (`#059669`)**, nền Slate lạnh tinh sạch (`#F8FAFC` / `#FFFFFF`), chữ `#0F172A` / `#334155`.
- **Font tiếng Việt:** **`Inter`** (400–700, tiêu chuẩn giao diện dữ liệu) kết hợp **`JetBrains Mono`** cho mã hợp đồng, mã hóa đơn, đơn giá và chỉ số công tơ.
- **Bề mặt & Hình khối:** Sắc sảo, gọn gàng (`6px` nút/input, `10px` card, `12px` modal); gần như phẳng hoàn toàn, chỉ dùng shadow cho lớp nổi (Popover, Modal, Toast).

### Phương án 3: **Soft Nordic Living** *(Bắc Âu Hiện đại & Thân thiện)*
- **Triết lý thẩm mỹ:** Pha trộn giữa sự điềm tĩnh của **Nordic Slate Navy (`#1E3A5F`)** (tạo uy tín với chủ nhà & người thuê trưởng thành) và nét dịu mắt, thân thiện của **Calm Sage Teal (`#0D9488`)** trên nền trung tính lạnh `#F5F7F8`. Bo góc mềm mại hơn (`10px` nút/input, `14px` card, `20px` modal), tạo trải nghiệm gần gũi với sinh viên và người tìm phòng lần đầu trên thiết bị di động.
- **Font tiếng Việt:** Heading **`Lexend`** (500, 600, 700 — tối ưu khả năng đọc lướt nhanh, được `ui-ux-pro-max` đánh giá cao về Accessibility) + Body **`Source Sans 3`** (400, 500, 600 — dễ đọc ở đoạn văn dài như điều khoản hợp đồng).
- **Bề mặt & Hình khối:** Bo góc mềm, bóng đa lớp cực dịu (`Soft UI Evolution`), ưu tiên sự nhẹ nhàng, ít góc cạnh.

### Bảng so sánh 3 Phương án

| Tiêu chí đánh giá | PA 1: Warm Architectural Editorial *(Đề xuất)* | PA 2: Swiss Operational Clarity | PA 3: Soft Nordic Living |
|---|---|---|---|
| **Bản sắc thương hiệu** | **Rất cao** — Khác biệt hẳn các web rao vặt phòng trọ xanh-trắng đại trà | Trung bình–Khá — Rất chuẩn mực nhưng gần với giao diện SaaS/Fintech phổ thông | Khá — Dịu mắt, hiện đại theo hướng ứng dụng tiêu dùng |
| **Trải nghiệm B2C (Người thuê)** | **Xuất sắc** — Ảnh phòng nổi bật trên nền `#FAF9F6`, cảm giác "tìm tổ ấm" | Tốt — Nhanh, rõ ràng nhưng hơi "công cụ/hành chính" | **Rất tốt** — Thân thiện, nhẹ nhàng với sinh viên/người trẻ |
| **Trải nghiệm B2B (Chủ nhà / Admin)** | Tốt — Bảng rõ ràng, `tabular-nums`, cần tiết chế Terracotta trong dashboard | **Xuất sắc** — Sinh ra cho bảng dày, số liệu tài chính, mã hợp đồng (`Mono`) | Tốt — Dễ nhìn nhưng bo góc lớn hơi tốn diện tích bảng |
| **Chống rập khuôn AI** | **Cao nhất** — Không dùng bộ màu tím/blue neon mặc định của AI | Khá — Phụ thuộc nhiều vào kỷ luật grid & typography để không nhạt | Khá — Dễ nhầm với các template Notion/Linear nếu thiếu điểm nhấn |
| **Độ tương phản & WCAG** | Đạt AA/AAA (Stone-900 trên `#FAF9F6` = 16.5:1; Teal `#0F766E` trắng = 5.4:1) | Đạt AAA (Slate-900 trên `#F8FAFC` = 16.4:1; `#0369A1` trắng = 5.9:1) | Đạt AA/AAA (Gray-900 trên `#F5F7F8` = 16.5:1; `#1E3A5F` trắng = 11.1:1) |
| **Chi phí chuyển đổi từ code hiện tại** | Trung bình — Thay tông `blue/slate` sang `teal/stone` + cập nhật token | **Thấp nhất** — Giữ họ màu xanh/slate quen thuộc, chuẩn hóa lại sắc độ | Trung bình — Đổi tông sang Navy + Teal và bo góc lớn hơn |
| **Ưu điểm nổi bật** | Cân bằng hoàn hảo giữa cảm xúc "nhà ở" và độ tin cậy giao dịch | Tối ưu nhất cho mật độ thông tin cao và luồng điện nước/hóa đơn | Dễ tiếp cận nhất cho người dùng phổ thông trên mobile |
| **Nhược điểm cần lưu ý** | Cần kiểm soát chặt lượng Terracotta (`#C2410C`) chỉ dùng cho CTA chính & cảnh báo hợp lý | Kém ấm áp hơn cho trang chủ B2C nếu thiếu hình ảnh phòng chất lượng | Độ tương phản thị giác giữa Navy và Teal dịu, cần phân cấp CTA rõ ràng |

---

## 3. Hệ thống Màu sắc Chi tiết (Color System)

### 3.1 Bảng màu Thương hiệu, Nền & Văn bản theo từng Phương án

| Token CSS | Vai trò | PA 1: Warm Architectural *(Đề xuất)* | PA 2: Swiss Operational | PA 3: Soft Nordic |
|---|---|---|---|---|
| `--color-primary` | Hành động chính, link active, tab | `#0F766E` *(Pine Teal)* | `#0369A1` *(Maritime Blue)* | `#1E3A5F` *(Nordic Navy)* |
| `--color-primary-hover` | Hover nút Primary | `#115E59` | `#075985` | `#162C49` |
| `--color-primary-soft` | Nền nhẹ chip/active nav | `#F0FDFA` | `#F0F9FF` | `#EEF4FA` |
| `--color-secondary` | Nhấn phụ / Hành động thứ cấp | `#14B8A6` *(Teal Accent)* | `#059669` *(Trust Emerald)* | `#0D9488` *(Sage Teal)* |
| `--color-cta` | CTA chuyển đổi cao (Đặt lịch / Gọi) | `#C2410C` *(Warm Terracotta)* | `#0369A1` *(Maritime Blue)* | `#0D9488` *(Sage Teal)* |
| `--color-cta-hover` | Hover nút CTA | `#9A3412` | `#075985` | `#0F766E` |
| `--color-bg-canvas` | Nền trang tổng thể | `#FAF9F6` *(Warm Alabaster)* | `#F8FAFC` *(Cool Slate 50)* | `#F5F7F8` *(Nordic Mist)* |
| `--color-bg-surface` | Nền Card, Modal, Navbar | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--color-bg-subtle` | Nền Input, Table Header, Zebra | `#F4F2EE` | `#F1F5F9` | `#ECEFF2` |
| `--color-bg-dark` | Footer, Khối điểm nhấn tối | `#1C1917` *(Stone 900)* | `#0F172A` *(Slate 900)* | `#141D29` *(Deep Nordic)* |
| `--color-border` | Viền card, bảng, input | `#E7E5E4` | `#E2E8F0` | `#E5E7EB` |
| `--color-border-strong` | Viền hover / phân tách rõ | `#D6D3D1` | `#CBD5E1` | `#D1D5DB` |
| `--color-text-primary` | Tiêu đề, số liệu chính | `#1C1917` | `#0F172A` | `#111827` |
| `--color-text-secondary` | Thân văn bản, nhãn form | `#44403C` | `#334155` | `#374151` |
| `--color-text-muted` | Chú thích, metadata *(tối thiểu 4.5:1)* | `#57534E` *(7.3:1 trên trắng)* | `#475569` *(7.5:1 trên trắng)* | `#4B5563` *(7.4:1 trên trắng)* |

### 3.2 Hệ màu Trạng thái (Semantic Status Colors — dùng chung & đạt WCAG AA)

| Trạng thái | Ngữ cảnh dùng trong HomeMatch | Nền (Surface Tint) | Viền (Border) | Chữ / Icon (Foreground) | Độ tương phản |
|---|---|---|---|---|---|
| **Success** | Còn trống, Đã thanh toán, Đã ký, Đã xác thực | `#ECFDF5` | `#A7F3D0` | `#047857` | `5.2:1` ✅ |
| **Warning** | Chờ duyệt, Sắp hết hạn hợp đồng, Chờ ký OTP | `#FFFBEB` | `#FDE68A` | `#B45309` | `4.8:1` ✅ |
| **Danger** | Quá hạn thanh toán, Tạm ngừng, Vi phạm, Lỗi | `#FFF1F2` | `#FECDD3` | `#BE123C` | `5.9:1` ✅ |
| **Info** | Đang xử lý, Thông báo hệ thống, Lịch xem online | `#EFF6FF` | `#BFDBFE` | `#1D4ED8` | `6.4:1` ✅ |
| **Neutral** | Đã thuê, Bản nháp, Đã hủy / Lưu trữ | `#F4F4F5` | `#E4E4E7` | `#3F3F46` | `9.8:1` ✅ |

> **Quy tắc màu Footer trên nền tối:** Toàn bộ liên kết phụ và bản quyền ở Footer tối màu phải sử dụng tối thiểu `#CBD5E1` (hoặc `#D6D3D1` ở PA1) — tuyệt đối không dùng `text-slate-500` như hiện tại.

---

## 4. Lựa chọn Font chữ Tiếng Việt & Chuẩn Typography

### 4.1 Cặp Font đề xuất (Load qua `next/font/google` với `subsets: ["latin", "vietnamese"]`)

| Phương án | Heading Font | Body Font | Mono / Số liệu | Đánh giá hỗ trợ tiếng Việt |
|---|---|---|---|---|
| **PA 1 (Đề xuất)** | **`Be Vietnam Pro`** (600, 700) | **`Plus Jakarta Sans`** (400, 500, 600, 700) | `font-variant-numeric: tabular-nums` | **Xuất sắc** — `Be Vietnam Pro` được thiết kế tối ưu dấu thanh tiếng Việt ở cỡ lớn/nhỏ; `Plus Jakarta Sans` cân bằng hoàn hảo cho UI hiện đại |
| **PA 2** | **`Inter`** (600, 700) | **`Inter`** (400, 500, 600) | **`JetBrains Mono`** (400, 500) | **Rất tốt** — Hỗ trợ đầy đủ tiếng Việt, cực kỳ sắc nét trong bảng dữ liệu tài chính và hóa đơn |
| **PA 3** | **`Lexend`** (500, 600, 700) | **`Source Sans 3`** (400, 500, 600) | `font-variant-numeric: tabular-nums` | **Rất tốt** — `Lexend` giảm mỏi mắt khi quét nhanh; `Source Sans 3` dễ đọc với văn bản dài |
| *Chữ ký hợp đồng* | Giữ **`Dancing Script`** (`--font-signature`) | — | — | Chỉ dùng duy nhất cho phần hiển thị chữ ký điện tử trong `ContractA4Document` / `SignaturePad` |

### 4.2 Thang chữ chuẩn (Type Scale — Loại bỏ hoàn toàn chữ `< 12px`)

| Cấp độ (Token) | Cỡ chữ Mobile | Cỡ chữ Desktop | Line-height | Font-weight | Letter-spacing | Ứng dụng cụ thể |
|---|---|---|---|---|---|---|
| `display` (`H1` Hero) | `30px` (`1.875rem`) | `44px` (`2.75rem`) | `1.15` | `700` | `-0.025em` | Tiêu đề Hero Trang chủ |
| `h1-page` (`H1` nội bộ) | `24px` (`1.5rem`) | `30px` (`1.875rem`) | `1.2` | `700` | `-0.02em` | Tiêu đề trang `/listings`, Dashboard, Chi tiết phòng |
| `h2-section` | `20px` (`1.25rem`) | `24px` (`1.5rem`) | `1.25` | `700` | `-0.015em` | Tiêu đề phân vùng / Card section |
| `h3-card` | `16px` (`1rem`) | `18px` (`1.125rem`) | `1.35` | `600` | `-0.01em` | Tiêu đề `ListingCard`, tiêu đề Modal |
| `body-lg` | `15px` (`0.9375rem`) | `16px` (`1rem`) | `1.6` | `400` | `0` | Mô tả chi tiết phòng, điều khoản hợp đồng |
| `body` *(mặc định)* | `14px` (`0.875rem`) | `14px` (`0.875rem`) | `1.55` | `400 / 500` | `0` | Nội dung chuẩn, bảng biểu, thông báo, tin nhắn |
| `input` | **`16px` (`1rem`)** | `14px` (`0.875rem`) | `1.4` | `500` | `0` | **Bắt buộc 16px trên mobile** để iOS Safari không tự phóng to |
| `label` | `13px` (`0.8125rem`) | `13px` (`0.8125rem`) | `1.35` | `600` | `0` | Nhãn form (viết thường `Sentence case`, không ép `10px uppercase`) |
| `caption / badge` | **`12px` (`0.75rem`)** | **`12px` (`0.75rem`)** | `1.35` | `500 / 600` | `0.01em` | **Ngưỡng tối thiểu toàn hệ thống** (cấm dùng `9px`, `10px`, `11px`) |

---

## 5. Chuẩn hóa Spacing, Border Radius, Shadow & Icon

### 5.1 Spacing & Container System (Lưới cơ sở `4px`)
- **Scale chuẩn:** `4px` (`1`), `8px` (`2`), `12px` (`3`), `16px` (`4`), `20px` (`5`), `24px` (`6`), `32px` (`8`), `48px` (`12`), `64px` (`16`).
- **Container thống nhất:** **`max-w-7xl` (`1280px`)** áp dụng đồng bộ cho **`Navbar`**, **`<main>`** và **`Footer`** (chấm dứt tình trạng `Navbar` `1440px` lệch mép `1280px` như hiện tại).
  - Padding ngang chuẩn mọi trang: `px-4 sm:px-6 lg:px-8`.
  - Khoảng cách giữa các section lớn trên trang chủ/dashboard: `space-y-12 sm:space-y-16` (48px–64px); trong card/form: `space-y-4` (16px) hoặc `gap-6` (24px) cho lưới card.

### 5.2 Border Radius & Shadow (Tương thích 100% Tailwind v3.4.17)

| Token | PA 1: Warm Architectural | PA 2: Swiss Operational | PA 3: Soft Nordic |
|---|---|---|---|
| `radius-control` (Button, Input, Select) | `8px` (`rounded-lg`) | `6px` (`rounded-md`) | `10px` (`rounded-[10px]`) |
| `radius-card` (Card, Panel, Table box) | `12px` (`rounded-xl`) | `10px` (`rounded-[10px]`) | `14px` (`rounded-2xl`) |
| `radius-modal` (Modal, Drawer, Hero box) | `16px` (`rounded-2xl`) | `12px` (`rounded-xl`) | `20px` (`rounded-3xl`) |
| `radius-pill` (Badge, Filter chip) | `9999px` (`rounded-full`) | `6px` (`rounded-md`) hoặc `full` | `9999px` (`rounded-full`) |

**Hệ Shadow thay thế cho 179 `shadow-xs` bị lỗi:**
- `--shadow-card` (nổi nhẹ cho card tĩnh):
  - PA1 / PA3: `0 1px 2px rgba(28, 25, 23, 0.05), 0 1px 3px rgba(28, 25, 23, 0.04)`
  - PA2: `none` (phân tách bằng viền `#E2E8F0` `1px`)
- `--shadow-card-hover` (hover card tương tác): `0 8px 20px -6px rgba(15, 23, 42, 0.10), 0 2px 6px -2px rgba(15, 23, 42, 0.05)`
- `--shadow-popover` (Dropdown, Search autocomplete, Toast): `0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -4px rgba(15, 23, 42, 0.06)`
- `--shadow-modal` (Modal, Drawer): `0 20px 45px -12px rgba(15, 23, 42, 0.22)`

### 5.3 Chuẩn Iconography
- **Thư viện duy nhất:** `lucide-react` (`strokeWidth={1.75}` mặc định; `2.25` khi active ở `BottomNav`).
- **Kích thước chuẩn:** `w-4 h-4` (`16px` trong nút/input/bảng), `w-5 h-5` (`20px` trên Navbar/BottomNav/Header card), `w-6 h-6` (`24px` trong feature icon box). **Không dùng `w-4.5` hay `h-4.5`** (lỗi Tailwind v3).
- **Quy định bắt buộc:** Thay thế toàn bộ 13 vị trí emoji/unicode (`👉`, `✍️`, `💡`, `★`, `✕`, `✓`, `○`, `▶`) bằng icon Lucide (`ArrowRight`, `PenLine`, `Lightbulb`, `Star`, `X`, `Check`, `Circle`, `Play`).

---

## 6. Phong cách Chuẩn cho từng Loại Component

| Component | Quy cách thiết kế chuẩn | Khắc phục từ Giai đoạn 1 |
|---|---|---|
| **Button** | 5 biến thể: `primary` (nền Primary/CTA, chữ trắng), `secondary` (nền Subtle, chữ đậm), `outline` (nền trắng, viền rõ), `ghost` (trong suốt, hover nền Subtle), `danger` (Danger solid/outline). 3 cỡ: `sm` (`h-9 px-3 text-xs`), `md` (`h-10 px-4 text-sm`), `lg` (`h-11 px-5 text-sm` / đạt chuẩn `44px` trên mobile). Bắt buộc `cursor-pointer`, `focus-visible:ring-2 focus-visible:ring-offset-2`, trạng thái `loading` giữ nguyên độ rộng. | Đưa `Button.tsx` thành component bắt buộc dùng chung thay vì 0% như hiện tại. |
| **Input & Select** | Chiều cao `h-11` (`44px` trên mobile) / `h-10` (`40px` trên desktop), `text-base sm:text-sm`, viền `1px` `--color-border`, nền `--color-bg-surface`, focus viền Primary + vòng `ring-2`. Bắt buộc `<label htmlFor>` liên kết `id` và text lỗi bên dưới có icon + `aria-describedby`. `<select>` chuẩn hóa `leading-normal flex items-center appearance-none` + CSS ẩn mũi tên native (`::-ms-expand`, WebKit) và padding phải `pr-9` cho 1 icon `ChevronDown` duy nhất. | Sửa dứt điểm lỗi `<select>` dính chữ + 2 mũi tên ở Trang chủ và 3 kiểu `<select>` lệch nhau ở `/listings`. |
| **Card & ListingCard** | `Card` chuẩn: nền trắng, viền `1px` `--color-border`, bo góc theo phương án, padding `p-5 sm:p-6`. `ListingCard`: ảnh tỉ lệ `16:10` dùng `next/image`, tối đa **2 badge** ở góc trên (Loại phòng + Trạng thái/Xác thực), **không chồng text giá đè lên ảnh** nếu không cần hoặc dùng gradient mảnh có tương phản >= 7:1; nút Lưu & So sánh kích thước **`44×44px`** tách khỏi `<Link>` bằng kỹ thuật `relative` + stretched link (`::after`), có `type="button"`, `aria-label` và `aria-pressed`. | Sửa lỗi HTML lồng `<button>` trong `<Link>`, nút 32px quá nhỏ và card quá nhiều badge rối mắt. |
| **Table** | Tiêu chuẩn cho bảng hóa đơn, hợp đồng, người dùng, kiểm duyệt: nền trắng viền `1px`, header nền `--color-bg-subtle` chữ `12px semibold`, khoảng đệm cell `px-4 py-3`, chữ căn trái, tiền/điện nước/ngày tháng căn phải dùng `tabular-nums`. Trên màn hình `< 768px`, chuyển bảng dữ liệu thành **danh sách Card xếp dọc** (hiển thị nhãn-giá trị rõ ràng) hoặc vùng cuộn ngang có chỉ báo mép phải. | Tránh vỡ cột bảng hoặc bị `overflow-x: clip` che khuất nội dung ở `/landlord/utilities` và `/admin/dashboard`. |
| **Modal & ConfirmDialog** | Căn giữa viewport (mobile trượt từ dưới lên hoặc chiếm max `92dvh`), nền overlay `rgba(15, 23, 42, 0.5)` + `backdrop-blur-[2px]`, padding header/body/footer tách bạch. Bắt buộc `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, **focus trap** bằng `Tab`/`Shift+Tab`, đóng bằng `Escape` hoặc click ngoài overlay, trả focus về nút mở. Bổ sung `ConfirmDialog` cho mọi thao tác xóa/hủy/từ chối. | Thay thế `window.confirm()` ở 2 file và khắc phục lỗi WCAG của `Modal.tsx`. |
| **Navigation** | **Desktop (`>= 1024px`):** 1 thanh Navbar cố định trên cùng (`h-16`, `max-w-7xl`), gồm Brand bên trái, tối đa **5 mục chính** ở giữa/phải (với Landlord gom 7 mục hiện tại thành: `Tổng quan`, `Nhà & Phòng` [dropdown Phòng trọ/Tin đăng], `Khách & Hợp đồng` [dropdown Lịch xem/Hợp đồng], `Tài chính` [dropdown Điện nước/Báo cáo], `Tin nhắn`), cụm Thông báo + Avatar bên phải. Thêm nút `Skip to main content` ẩn hiện khi Tab. **Mobile/Tablet (`< 1024px`):** Header gọn + `BottomNav` 5 mục (`min-h-[48px]`), và `Footer` luôn có `pb-20 lg:pb-0` khi `BottomNav` hiển thị. | Giải quyết chật chội Navbar Landlord ở `1024px` và chấm dứt việc `BottomNav` che khuất link pháp lý của `Footer`. |

---

## 7. Quy chuẩn Bố cục theo Breakpoint (Desktop / Tablet / Mobile)

| Kích thước | Hệ lưới & Container | Hành vi Bố cục Chính | Hành vi Điều hướng & Thanh nổi |
|---|---|---|---|
| **Desktop** (`1440px` & `1024px–1279px`) | `max-w-7xl` (`1280px`), `px-8`, lưới `12 cột`, `gap-6` (`24px`) | - **Trang chủ:** Hero sáng/nhẹ tập trung thanh tìm kiếm (thay thế khối tối nặng), lưới `3 cột` cho tin nổi bật, ROI Calculator gọn gàng 2 cột.<br>- **`/listings`:** Sidebar bộ lọc `280px` cố định bên trái + `2 cột` (`1024px`) / `3 cột` (`1280px`) hoặc chế độ Split View (Danh sách + Bản đồ Leaflet cạnh nhau).<br>- **Dashboard/Admin:** Lưới KPI `4 cột` + Bảng/Biểu đồ `8/4 cột`. | - `Navbar` 1 hàng duy nhất (`h-16`), không tràn ở `1024px` nhờ gom nhóm menu Landlord.<br>- `BottomNav` ẩn.<br>- `ComparisonBar` & `Toast` nằm ở `bottom-6`. |
| **Tablet** (`768px–1023px`) | Full-width `px-6`, lưới `8 cột`, `gap-5` (`20px`) | - **Danh sách phòng:** Lưới `2 cột` (`grid-cols-2`).<br>- **`/listings`:** Ẩn sidebar cố định, hiện nút `"Bộ lọc"` mở Drawer bên phải.<br>- **Dashboard:** KPI `2 cột` (`grid-cols-2`), bảng có cuộn ngang mượt hoặc gom cột phụ. | - Header gọn + Drawer.<br>- `BottomNav` hiển thị ở đáy.<br>- `Footer` có `pb-24` tránh bị `BottomNav` che chữ. |
| **Mobile** (`375px–767px`) | Full-width `px-4` (`16px`), `1 cột` stack, `gap-4` (`16px`) | - **Mọi vùng chạm >= `44×44px`**, input `16px`.<br>- **Danh sách phòng:** `1 cột` card rộng, các bộ lọc mở Drawer toàn màn hình với nút đóng/áp dụng `h-11` (`44px`).<br>- **Bảng hóa đơn/hợp đồng:** Chuyển sang dạng **Card dọc** theo từng dòng.<br>- **Đơn vị số liệu:** Bọc `whitespace-nowrap` cho đơn vị tiền (`4,5 triệu đ`) tránh rớt chữ `"đ"`. | - `BottomNav` cố định đáy (`h-16` + safe-area), giữ placeholder khung trước hydration để không giật.<br>- `/listings/[id]` hiển thị thanh CTA Đặt lịch/Nhắn tin riêng (ẩn `BottomNav`).<br>- `ComparisonBar` & `Toast` neo ở `bottom-[76px]`. |

---

## 8. Khuyến nghị Chốt Phương án

- **Đề xuất chọn Phương án 1 (`Warm Architectural Editorial`)** nếu muốn HomeMatch có **bản sắc thương hiệu bất động sản rõ rệt**, nổi bật ảnh phòng cho thuê, khác biệt với giao diện xanh lam SaaS thông thường, vẫn giữ độ tương phản cao và sự nghiêm túc cần có cho hợp đồng/hóa đơn.
- **Đề xuất chọn Phương án 2 (`Swiss Operational Clarity`)** nếu ưu tiên tốc độ chuyển đổi từ nền xanh hiện tại và muốn tối đa hóa tính "công cụ quản trị dữ liệu" (SaaS vận hành phòng trọ).
- **Đề xuất chọn Phương án 3 (`Soft Nordic Living`)** nếu hướng tới cảm giác mềm mại, thân thiện tối đa cho đối tượng sinh viên/người thuê trẻ.

> **Xem trước trực quan:** Mở [design-system-preview.html](./design-system-preview.html) trên trình duyệt để bấm chuyển trực tiếp giữa 3 phương án và chọn phương án chính thức trước khi bước sang Giai đoạn 3 (triển khai Design System vào `frontend/`).
