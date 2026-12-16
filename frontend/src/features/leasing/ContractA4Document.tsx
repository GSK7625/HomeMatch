"use client";

import React, { useState } from "react";
import Image from "next/image";
import { LeasingContractDetailDto } from "@/types";
import { ContractSnapshotData, calcLeaseMonths } from "@/features/leasing/contract-snapshot";
import { formatDate, formatDateTime, formatVnd } from "@/features/leasing/leasing-helpers";
import { Button } from "@/components/Button";
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Printer,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface ContractA4DocumentProps {
  detail: LeasingContractDetailDto;
  snapshot: ContractSnapshotData;
  busyDoc: boolean;
  onDownloadOriginal: () => void;
  onCopyHash: (hash: string) => void;
}

export function ContractA4Document({
  detail,
  snapshot,
  busyDoc,
  onDownloadOriginal,
  onCopyHash,
}: ContractA4DocumentProps) {
  const [zoom, setZoom] = useState(100);

  const months = calcLeaseMonths(detail.startDate, detail.endDate);
  const roomDisplay = snapshot.roomName || `Phòng #${detail.roomId}`;
  const propertyDisplay = snapshot.propertyName || "Nhà cho thuê HomeMatch";
  const addressDisplay = snapshot.propertyAddress || "Theo địa chỉ tài sản đã đăng ký trên HomeMatch";
  const landlordName = snapshot.landlord?.fullName || `Chủ nhà (#${detail.landlordId})`;
  const tenantName = snapshot.tenant?.fullName || `Người thuê (#${detail.tenantId})`;

  const createdDate = new Date(detail.createdAt);
  const createdText = Number.isNaN(createdDate.getTime())
    ? formatDate(detail.startDate)
    : `ngày ${createdDate.getDate()} tháng ${createdDate.getMonth() + 1} năm ${createdDate.getFullYear()}`;

  const handlePrintPdf = () => {
    const prevTitle = document.title;
    document.title = `HopDong_${detail.contractCode}`;
    const restore = () => {
      document.title = prevTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    setTimeout(restore, 1500);
  };

  return (
    <div className="bg-surface rounded-xl border border-stone-200 shadow-card overflow-hidden print:border-0 print:shadow-none print:rounded-none print:overflow-visible">
      {/* Document Toolbar */}
      <div className="px-3 sm:px-4 py-3 border-b border-stone-200 bg-subtle flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 print:hidden">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
          <FileText className="w-4 h-4 text-primary-700" aria-hidden="true" />
          <span>Bản Thảo Pháp Lý Hợp Đồng Thuê Nhà Ở</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="hidden sm:flex items-center gap-1 bg-surface border border-stone-200 rounded-lg px-1.5 py-1 text-xs font-semibold text-ink-secondary">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(80, z - 10))}
              aria-label="Thu nhỏ bản xem trước hợp đồng"
              title="Thu nhỏ"
              className="p-1.5 hover:bg-subtle rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="w-11 text-center tabular-nums">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(120, z + 10))}
              aria-label="Phóng to bản xem trước hợp đồng"
              title="Phóng to"
              className="p-1.5 hover:bg-subtle rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {detail.contractFileUrl && (
            <Button
              variant="outline"
              size="sm"
              loading={busyDoc}
              onClick={onDownloadOriginal}
              leftIcon={<Download className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Tải file gốc
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={handlePrintPdf}
            leftIcon={<Printer className="w-3.5 h-3.5" aria-hidden="true" />}
            title="In hoặc Lưu thành file PDF chuẩn A4"
          >
            In / Lưu PDF
          </Button>
        </div>
      </div>

      {/* Paper Canvas */}
      <div className="p-2.5 sm:p-6 lg:p-8 bg-subtle/90 overflow-x-auto print:p-0 print:bg-white print:overflow-visible">
        <div
          style={{ fontSize: `${zoom}%` }}
          className="contract-a4-sheet mx-auto max-w-[760px] bg-white rounded-xl border border-neutral-300 shadow-card p-5 sm:p-10 text-black space-y-5 transition-all print:max-w-none print:w-full print:border-0 print:shadow-none print:rounded-none print:p-0 print:space-y-4 print:[font-size:100%!important]"
        >
          <div className="space-y-5 print:space-y-3">
            {/* National Header */}
            <div className="text-center space-y-0.5 print:space-y-0.5">
              <div className="text-xs print:text-xs font-bold uppercase tracking-wide text-black">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="text-xs print:text-xs font-semibold text-black">
                Độc lập - Tự do - Hạnh phúc
              </div>
              <div className="w-24 h-px bg-black mx-auto my-1.5 print:my-1" />
              <h2 className="font-heading text-lg sm:text-xl print:text-[16px] font-bold text-black uppercase tracking-tight pt-1 print:pt-0.5">
                HỢP ĐỒNG THUÊ NHÀ Ở / PHÒNG TRỌ ĐIỆN TỬ
              </h2>
              <div className="text-xs print:text-xs text-black font-medium">
                Số: <span className="font-mono font-bold text-black tabular-nums">{detail.contractCode}</span>
              </div>
              <div className="text-xs print:text-xs italic text-black">
                Lập trên nền tảng HomeMatch, {createdText}
              </div>
            </div>

            <p className="text-xs print:text-xs italic text-black leading-relaxed print:leading-[1.45] print:text-justify">
              Căn cứ Bộ luật Dân sự số 91/2015/QH13 (Điều 472–482); Luật Nhà ở số 27/2023/QH15 (Điều 163, 170–172); Luật
              Cư trú số 68/2020/QH14; và Luật Giao dịch điện tử số 20/2023/QH15; hai bên tự nguyện thỏa thuận giao kết hợp
              đồng thuê nhà ở với các nội dung sau:
            </p>

            {/* Party A & Party B */}
            <div className="grid grid-cols-1 print:grid-cols-2 gap-3 print:gap-3">
              <div className="p-3.5 print:p-2.5 rounded-lg bg-white border border-neutral-800 space-y-1.5 print:space-y-1 text-xs text-black break-inside-avoid">
                <div className="font-bold text-black uppercase tracking-wide text-xs print:text-xs">
                  BÊN CHO THUÊ (BÊN A):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-1 gap-x-6 gap-y-1 print:gap-y-0.5 text-xs print:text-xs print:leading-[1.4]">
                  <div>
                    Họ và tên: <strong className="text-black">{landlordName}</strong>
                  </div>
                  <div>
                    Số điện thoại:{" "}
                    <strong className="text-black tabular-nums">
                      {snapshot.landlord?.phone || "Chưa cập nhật SĐT"}
                    </strong>
                  </div>
                  <div>
                    Email: <strong className="text-black">{snapshot.landlord?.email || "—"}</strong>
                  </div>
                  <div>
                    CCCD/Định danh:{" "}
                    <strong className="font-mono text-black tabular-nums">
                      {snapshot.landlord?.cccd || "Xác thực tài khoản HomeMatch"}
                    </strong>
                  </div>
                  {snapshot.landlord?.address && (
                    <div className="sm:col-span-2 print:col-span-1">
                      Địa chỉ liên hệ: <strong className="text-black">{snapshot.landlord.address}</strong>
                    </div>
                  )}
                  {snapshot.landlord?.bankAccount && (
                    <div className="sm:col-span-2 print:col-span-1">
                      Tài khoản nhận thanh toán: <strong className="text-black">{snapshot.landlord.bankAccount}</strong>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3.5 print:p-2.5 rounded-lg bg-white border border-neutral-800 space-y-1.5 print:space-y-1 text-xs text-black break-inside-avoid">
                <div className="font-bold text-black uppercase tracking-wide text-xs print:text-xs">
                  BÊN THUÊ (BÊN B):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-1 gap-x-6 gap-y-1 print:gap-y-0.5 text-xs print:text-xs print:leading-[1.4]">
                  <div>
                    Họ và tên: <strong className="text-black">{tenantName}</strong>
                  </div>
                  <div>
                    Số điện thoại:{" "}
                    <strong className="text-black tabular-nums">
                      {snapshot.tenant?.phone || "Chưa cập nhật SĐT"}
                    </strong>
                  </div>
                  <div>
                    Email ký số: <strong className="text-black">{snapshot.tenant?.email || "—"}</strong>
                  </div>
                  <div>
                    CCCD/Định danh:{" "}
                    <strong className="font-mono text-black tabular-nums">
                      {snapshot.tenant?.cccd || "Xác thực tài khoản HomeMatch"}
                    </strong>
                  </div>
                  {snapshot.tenant?.address && (
                    <div className="sm:col-span-2 print:col-span-1">
                      Địa chỉ thường trú: <strong className="text-black">{snapshot.tenant.address}</strong>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Article 1 */}
            <div className="space-y-1.5 print:space-y-1 text-xs print:text-xs text-black leading-relaxed print:leading-[1.45] print:text-justify break-inside-avoid">
              <h3 className="font-bold text-black uppercase print:text-xs text-left">
                ĐIỀU 1: ĐỐI TƯỢNG, MỤC ĐÍCH VÀ THỜI HẠN THUÊ
              </h3>
              <p>
                1.1. <strong>Đặc điểm phòng cho thuê:</strong> Bên A cho Bên B thuê{" "}
                <strong>
                  {roomDisplay}
                  {snapshot.floor ? ` (Tầng ${snapshot.floor})` : ""}
                  {snapshot.areaSqm ? `, diện tích ${snapshot.areaSqm} m²` : ""}
                  {snapshot.maxOccupants ? `, ở tối đa ${snapshot.maxOccupants} người` : ""}
                </strong>{" "}
                tại <strong>{propertyDisplay}</strong>, địa chỉ: <strong>{addressDisplay}</strong>. Mục đích sử dụng: để
                ở hợp pháp.
              </p>
              {snapshot.amenities && snapshot.amenities.length > 0 && (
                <p>
                  1.2. <strong>Trang thiết bị &amp; tiện nghi bàn giao:</strong> {snapshot.amenities.join(", ")}. Hai bên xác
                  nhận kiểm tra hiện trạng thực tế khi nhận phòng.
                </p>
              )}
              <p className="tabular-nums">
                {snapshot.amenities && snapshot.amenities.length > 0 ? "1.3." : "1.2."}{" "}
                <strong>Thời hạn thuê &amp; giao nhận phòng:</strong> <strong>{months} tháng</strong>, từ ngày{" "}
                <strong>{formatDate(detail.startDate)}</strong> đến hết ngày <strong>{formatDate(detail.endDate)}</strong>
                . Thời điểm bàn giao phòng trùng với ngày bắt đầu thuê trừ khi có thỏa thuận khác.
              </p>
            </div>

            {/* Article 2 */}
            <div className="space-y-1.5 print:space-y-1.5 text-xs print:text-xs text-black leading-relaxed print:leading-[1.45] print:text-justify break-inside-avoid">
              <h3 className="font-bold text-black uppercase print:text-xs text-left">
                ĐIỀU 2: GIÁ THUÊ, TIỀN ĐẶT CỌC VÀ BIỂU PHÍ DỊCH VỤ
              </h3>

              <div className="border border-neutral-800 overflow-x-auto print:overflow-visible">
                <table className="w-full min-w-[480px] sm:min-w-0 table-fixed text-xs print:text-xs text-left text-black border-collapse">
                  <thead>
                    <tr className="bg-white border-b border-neutral-800 text-black font-bold">
                      <th className="w-[26%] px-3 py-2 print:px-2.5 print:py-1.5">Hạng mục chi phí</th>
                      <th className="w-[37%] px-3 py-2 print:px-2.5 print:py-1.5">Đơn giá áp dụng</th>
                      <th className="w-[37%] px-3 py-2 print:px-2.5 print:py-1.5">Phương thức &amp; Kỳ thanh toán</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-400">
                    <tr>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-semibold text-black">
                        Tiền thuê phòng cố định
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-bold text-black tabular-nums">
                        {formatVnd(detail.monthlyRent)}/tháng
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 text-black tabular-nums">
                        Chuyển khoản/VNPay trước ngày {detail.billingDueDay} hàng tháng
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-semibold text-black">
                        Tiền điện sinh hoạt
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-semibold text-black tabular-nums">
                        {snapshot.electricityPrice || "Theo biểu giá công bố của tòa nhà"}
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 text-black">
                        Theo chỉ số công tơ thực tế hàng tháng
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-semibold text-black">
                        Nước sinh hoạt
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-semibold text-black tabular-nums">
                        {snapshot.waterPrice || "Theo biểu giá công bố của tòa nhà"}
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 text-black">
                        Đối soát cuối tháng cùng hóa đơn phòng
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-semibold text-black">
                        Internet / Dịch vụ chung
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 font-semibold text-black tabular-nums">
                        {[snapshot.internetPrice, snapshot.serviceFee, snapshot.parkingFee].filter(Boolean).join(" · ") ||
                          "Theo thỏa thuận dịch vụ tòa nhà"}
                      </td>
                      <td className="px-3 py-2 print:px-2.5 print:py-1.5 text-black">
                        Thanh toán định kỳ hàng tháng
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p>
                2.2. <strong>Tiền đặt cọc bảo đảm:</strong> Bên B đặt cọc cho Bên A số tiền{" "}
                <strong className="text-black tabular-nums">{formatVnd(detail.depositAmount)}</strong>. Mọi giao dịch nhận cọc,
                khấu trừ thiệt hại/nợ phí (nếu có chứng từ) và hoàn trả được ghi nhận công khai trên{" "}
                <strong>Sổ cái tiền cọc HomeMatch</strong> và hoàn trả phần còn lại khi hoàn tất bàn giao phòng.
              </p>
            </div>

            {/* Article 3 & 4 */}
            <div className="space-y-1.5 print:space-y-1 text-xs print:text-xs text-black leading-relaxed print:leading-[1.45] print:text-justify break-inside-avoid">
              <h3 className="font-bold text-black uppercase print:text-xs text-left">
                ĐIỀU 3: QUYỀN VÀ NGHĨA VỤ CỦA HAI BÊN
              </h3>
              <p>
                3.1. <strong>Bên A (Cho thuê):</strong> Bàn giao phòng và trang thiết bị đúng thỏa thuận; bảo đảm quyền sử
                dụng ổn định cho Bên B; hỗ trợ cung cấp giấy tờ để Bên B đăng ký tạm trú theo Luật Cư trú 2020; kịp thời
                sửa chữa hư hỏng kết cấu chính không do lỗi của Bên B.
              </p>
              <p>
                3.2. <strong>Bên B (Thuê):</strong> Thanh toán đủ tiền thuê và phí dịch vụ đúng hạn; giữ gìn tài sản, tuân
                thủ quy định PCCC, an ninh trật tự và số người ở tối đa; không tự ý cải tạo kết cấu, không cho thuê lại
                hoặc chuyển nhượng hợp đồng khi chưa có sự đồng ý bằng văn bản của Bên A.
              </p>
            </div>

            {/* Article 4: Termination & Disputes */}
            <div className="space-y-1.5 print:space-y-1 text-xs print:text-xs text-black leading-relaxed print:leading-[1.45] print:text-justify break-inside-avoid">
              <h3 className="font-bold text-black uppercase print:text-xs text-left">
                ĐIỀU 4: CHẤM DỨT TRƯỚC HẠN, GIẢI QUYẾT TRANH CHẤP &amp; HIỆU LỰC
              </h3>
              <p>
                4.1. <strong>Đơn phương chấm dứt hợp đồng (Điều 172 Luật Nhà ở 2023):</strong> Bên muốn chấm dứt trước hạn
                phải thông báo trước tối thiểu <strong>30 ngày</strong> (trừ trường hợp vi phạm nghiêm trọng). Nếu Bên B tự
                ý bỏ phòng trái thỏa thuận sẽ bị xử lý tiền cọc; nếu Bên A chấm dứt trái thỏa thuận phải hoàn cọc và bồi
                thường tương ứng theo pháp luật.
              </p>
              <p>
                4.2. <strong>Tranh chấp &amp; Hiệu lực điện tử:</strong> Mọi tranh chấp ưu tiên giải quyết bằng thương lượng;
                nếu không đạt được thỏa thuận sẽ đưa ra Tòa án nhân dân có thẩm quyền giải quyết theo pháp luật Việt Nam.
                Hợp đồng điện tử này được xác lập theo <strong>Luật Giao dịch điện tử số 20/2023/QH15</strong>, có giá trị
                pháp lý tương đương bản giấy kể từ thời điểm cả hai bên hoàn tất xác thực OTP và ký tên điện tử.
              </p>
              {snapshot.terms && (
                <p className="p-2.5 print:p-2 rounded-lg bg-white border border-neutral-800 text-xs print:text-xs text-black">
                  <strong>4.3. Thỏa thuận bổ sung:</strong> {snapshot.terms}
                </p>
              )}
            </div>
          </div>

          {/* Signature Stamps & Footer */}
          <div className="space-y-3 print:space-y-2.5 pt-1 print:pt-3 break-inside-avoid">
            <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 print:gap-6 pt-3 print:pt-3 border-t border-neutral-800 items-stretch">
              <SignatureStamp
                heading="ĐẠI DIỆN BÊN A (CHO THUÊ)"
                sub="(Ký số & ghi rõ họ tên)"
                name={landlordName}
                signedAt={detail.landlordSignedAt}
                signatureData={detail.landlordSignatureData}
                certCode={`HM-L-${detail.id}-${detail.landlordId}`}
              />
              <SignatureStamp
                heading="ĐẠI DIỆN BÊN B (NGƯỜI THUÊ)"
                sub="(Ký số & ghi rõ họ tên)"
                name={tenantName}
                signedAt={detail.tenantSignedAt}
                signatureData={detail.tenantSignatureData}
                certCode={`HM-T-${detail.id}-${detail.tenantId}`}
              />
            </div>

            <div className="pt-2.5 print:pt-2 border-t border-neutral-400 flex flex-col sm:flex-row print:flex-row sm:items-center print:items-center justify-between gap-2 text-xs print:text-xs text-black">
              <div className="flex items-center gap-1.5 text-black font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-black" aria-hidden="true" />
                <span>Xác thực toàn vẹn trên hệ thống HomeMatch · Luật Giao dịch điện tử 2023</span>
              </div>
              {detail.signedDocumentHash && (
                <button
                  type="button"
                  onClick={() => onCopyHash(detail.signedDocumentHash!)}
                  aria-label="Sao chép mã kiểm chứng SHA-256"
                  title="Sao chép mã SHA-256"
                  className="inline-flex items-center gap-1.5 font-mono bg-white border border-neutral-300 hover:bg-neutral-100 px-2.5 py-1 rounded text-black max-w-full truncate print:border-0 print:px-0 cursor-pointer tabular-nums"
                >
                  <span className="truncate">
                    SHA-256:{" "}
                    {detail.signedDocumentHash.length > 24
                      ? `${detail.signedDocumentHash.slice(0, 24)}...`
                      : detail.signedDocumentHash}
                  </span>
                  <Copy className="w-3 h-3 shrink-0 print:hidden" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SignatureStamp({
  heading,
  sub,
  name,
  signedAt,
  signatureData,
  certCode,
}: {
  heading: string;
  sub: string;
  name: string;
  signedAt?: string | null;
  signatureData?: string | null;
  certCode: string;
}) {
  const signed = Boolean(signedAt);
  return (
    <div className="text-center flex flex-col gap-1.5 print:gap-1.5 h-full text-black">
      <div>
        <div className="text-xs print:text-xs font-bold text-black uppercase">{heading}</div>
        <div className="text-xs print:text-xs italic text-black">{sub}</div>
      </div>

      {signed ? (
        <div className="flex-1 min-h-[124px] print:min-h-[96px] p-2.5 print:p-2 rounded-lg bg-white border border-neutral-800 text-black flex flex-col items-center justify-center gap-1">
          {signatureData ? (
            <Image
              src={signatureData}
              alt={`Chữ ký ${name}`}
              width={180}
              height={44}
              unoptimized
              className="h-11 print:h-10 w-auto mx-auto object-contain select-none grayscale contrast-150"
            />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-black mx-auto" aria-hidden="true" />
          )}
          <div className="text-xs print:text-xs font-bold tracking-wide uppercase inline-flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-black" aria-hidden="true" />
            <span>ĐÃ KÝ SỐ ĐIỆN TỬ</span>
          </div>
          <div className="text-xs print:text-xs font-bold text-black">{name}</div>
          <div className="text-xs print:text-xs text-black font-mono tabular-nums">
            Timestamp: {formatDateTime(signedAt)} · Cert: {certCode}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-[124px] print:min-h-[96px] p-3 print:p-2 rounded-lg border border-dashed border-neutral-600 bg-white text-black flex flex-col items-center justify-center gap-1">
          <Clock className="w-4 h-4 text-black mx-auto" aria-hidden="true" />
          <div className="text-xs print:text-xs font-semibold">Chờ xác thực OTP</div>
          <div className="text-xs print:text-xs text-black font-semibold">{name}</div>
        </div>
      )}
    </div>
  );
}
