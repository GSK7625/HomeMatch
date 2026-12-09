"use client";

import React from "react";
import { AlertCircle, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/Badge";
import { LandlordDashboardData } from "@/types";

interface DepositTrackingSectionProps {
  data: LandlordDashboardData;
}

export function DepositTrackingSection({ data }: DepositTrackingSectionProps) {
  return (
    <div className="bg-surface p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-card space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-heading font-bold text-sm text-ink-primary flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary-600" />
            <span>Theo Dõi Tiền Cọc Hợp Đồng Còn Hiệu Lực</span>
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Tổng tiền cọc đang giữ và danh sách hợp đồng kèm cảnh báo hợp đồng sắp hết hạn để chuẩn
            bị hoàn trả.
          </p>
        </div>

        <div className="p-3 rounded-xl bg-primary-50 border border-primary-100 flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <span className="text-xs font-semibold text-primary-900">Tổng cọc đang giữ:</span>
          <span className="text-base sm:text-lg font-black text-primary-700 tabular-nums">
            {data.deposits.totalActiveDeposits.toLocaleString("vi-VN")} đ
          </span>
        </div>
      </div>

      <div className="space-y-2 pt-1">
        {data.deposits.items.length === 0 ? (
          <div className="p-6 text-center text-ink-muted text-xs bg-subtle rounded-xl">
            Chưa có hợp đồng hiệu lực nào có khoản tiền cọc trong phạm vi bộ lọc.
          </div>
        ) : (
          data.deposits.items.map((ctr) => (
            <div
              key={ctr.contractId}
              className="p-3.5 sm:p-4 rounded-xl border border-stone-200 hover:border-primary-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-xs text-ink-primary">{ctr.roomName}</span>
                  <span className="text-xs text-ink-muted font-mono">({ctr.contractCode})</span>
                  {ctr.daysRemaining <= 30 && (
                    <Badge variant="warning">
                      <AlertCircle className="w-3 h-3" aria-hidden="true" />
                      Sắp hết hạn ({ctr.daysRemaining} ngày)
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-ink-muted block">
                  Khách thuê: <strong>{ctr.tenantName}</strong> • Hiệu lực từ {ctr.startDate} đến{" "}
                  {ctr.endDate}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-5">
                <div className="text-left sm:text-right">
                  <span className="text-xs text-ink-muted block font-medium">
                    Tiền cọc giữ:
                  </span>
                  <span className="font-black text-xs text-ink-primary tabular-nums">
                    {ctr.depositAmount.toLocaleString("vi-VN")} đ
                  </span>
                </div>
                <Badge variant="neutral">{ctr.depositStatus}</Badge>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
