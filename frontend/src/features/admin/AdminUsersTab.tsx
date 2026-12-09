"use client";

import React from "react";
import { Lock, Search, Unlock, Users, X } from "lucide-react";
import { AdminUserItemDto } from "@/types";
import { getUserRoleMeta } from "@/features/admin/admin-helpers";
import { Input } from "@/components/Input";
import { Select } from "@/components/Select";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { EmptyState, ErrorState, Skeleton } from "@/components/FeedbackStates";
import { cn } from "@/lib/utils";

interface AdminUsersTabProps {
  users: AdminUserItemDto[];
  search: string;
  onSearchChange: (value: string) => void;
  roleFilter: string;
  onRoleFilterChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onResetFilters: () => void;
  togglingUserId: number | null;
  onRequestToggleLock: (user: AdminUserItemDto) => void;
}

/**
 * Account directory & lock management tab with ConfirmDialog trigger on lock/unlock.
 */
export function AdminUsersTab({
  users,
  search,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
  loading,
  error,
  onRetry,
  onResetFilters,
  togglingUserId,
  onRequestToggleLock,
}: AdminUsersTabProps) {
  const hasFilters = Boolean(search.trim() || roleFilter || statusFilter);

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-surface p-4 rounded-xl border border-stone-200 shadow-card flex flex-col sm:flex-row gap-3">
        <Input
          type="text"
          containerClassName="flex-1"
          aria-label="Tìm tài khoản theo họ tên, email hoặc số điện thoại"
          placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
          rightIcon={
            search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Xóa từ khóa tìm tài khoản"
                className="w-7 h-7 rounded-md flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : undefined
          }
        />

        <Select
          containerClassName="sm:w-48"
          aria-label="Lọc theo vai trò tài khoản"
          value={roleFilter}
          onChange={(e) => onRoleFilterChange(e.target.value)}
        >
          <option value="">Tất cả vai trò</option>
          <option value="Tenant">Khách thuê (Tenant)</option>
          <option value="Landlord">Chủ nhà (Landlord)</option>
          <option value="Admin">Quản trị viên (Admin)</option>
        </Select>

        <Select
          containerClassName="sm:w-48"
          aria-label="Lọc theo trạng thái tài khoản"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="Active">Đang hoạt động</option>
          <option value="Suspended">Đang bị khóa</option>
        </Select>
      </div>

      {/* Content Area */}
      {loading && users.length === 0 ? (
        <div
          className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 space-y-3"
          aria-busy="true"
          aria-label="Đang tải danh sách tài khoản"
        >
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-2">
              <div className="space-y-1.5 flex-1 max-w-sm">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3.5 w-64" />
              </div>
              <Skeleton className="h-6 w-24" rounded="full" />
              <Skeleton className="h-9 w-28" rounded="md" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Không thể tải danh sách tài khoản"
          message={error}
          onRetry={onRetry}
        />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" aria-hidden="true" />}
          title="Không tìm thấy tài khoản nào"
          description={
            hasFilters
              ? "Thử thay đổi từ khóa hoặc đặt lại bộ lọc vai trò / trạng thái."
              : "Chưa có tài khoản người dùng nào trong hệ thống."
          }
          action={
            hasFilters ? (
              <Button variant="outline" size="md" onClick={onResetFilters}>
                Xóa bộ lọc
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table (>= md) */}
          <div className="hidden md:block">
            <Table className="min-w-[780px]">
              <TableHeader>
                <tr>
                  <TableHead>Tài khoản</TableHead>
                  <TableHead>Email &amp; SĐT</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Ngày tham gia</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead numeric>Hành động</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {users.map((acc) => {
                  const isLocked = acc.status === "Suspended";
                  const isAdminAcc = acc.role === "Admin";
                  const roleMeta = getUserRoleMeta(acc.role);

                  return (
                    <TableRow key={acc.id}>
                      <TableCell>
                        <span className="font-heading font-semibold text-ink-primary block">
                          {acc.fullName}
                        </span>
                        <span className="text-xs text-ink-muted tabular-nums">ID #{acc.id}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-ink-primary block">{acc.email}</span>
                        <span className="text-xs text-ink-muted">
                          {acc.phoneNumber || "Chưa cập nhật SĐT"} •{" "}
                          {acc.emailConfirmed ? "Đã xác thực email" : "Chưa xác thực"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={roleMeta.variant}>{roleMeta.label}</Badge>
                      </TableCell>
                      <TableCell className="text-ink-muted tabular-nums whitespace-nowrap">
                        {new Date(acc.createdAt).toLocaleDateString("vi-VN")}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={!isLocked ? "success" : "danger"}>
                          <span
                            className={cn(
                              "w-1.5 h-1.5 rounded-full shrink-0",
                              !isLocked ? "bg-emerald-500" : "bg-rose-500"
                            )}
                            aria-hidden="true"
                          />
                          <span>{!isLocked ? "Hoạt động" : "Bị khóa"}</span>
                        </Badge>
                      </TableCell>
                      <TableCell numeric className="whitespace-nowrap">
                        {!isAdminAcc ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={togglingUserId === acc.id}
                            loading={togglingUserId === acc.id}
                            onClick={() => onRequestToggleLock(acc)}
                            leftIcon={
                              !isLocked ? (
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                              )
                            }
                            className={
                              !isLocked
                                ? "border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300"
                            }
                          >
                            {!isLocked ? "Khóa tài khoản" : "Mở khóa"}
                          </Button>
                        ) : (
                          <span className="text-xs text-ink-muted italic">Quản trị viên</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden bg-surface rounded-xl border border-stone-200 shadow-card divide-y divide-stone-200">
            {users.map((acc) => {
              const isLocked = acc.status === "Suspended";
              const isAdminAcc = acc.role === "Admin";
              const roleMeta = getUserRoleMeta(acc.role);

              return (
                <div key={acc.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <span className="font-heading font-semibold text-sm text-ink-primary block truncate">
                        {acc.fullName}
                      </span>
                      <span className="text-xs text-ink-secondary block truncate">{acc.email}</span>
                      <span className="text-xs text-ink-muted block tabular-nums">
                        ID #{acc.id} • {acc.phoneNumber || "Chưa có SĐT"} •{" "}
                        {acc.emailConfirmed ? "Đã xác thực" : "Chưa xác thực"}
                      </span>
                    </div>
                    <Badge variant={roleMeta.variant} className="shrink-0">
                      {roleMeta.label}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={!isLocked ? "success" : "danger"}>
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full shrink-0",
                            !isLocked ? "bg-emerald-500" : "bg-rose-500"
                          )}
                          aria-hidden="true"
                        />
                        <span>{!isLocked ? "Hoạt động" : "Bị khóa"}</span>
                      </Badge>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {new Date(acc.createdAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>

                    {!isAdminAcc ? (
                      <Button
                        variant="outline"
                        size="md"
                        disabled={togglingUserId === acc.id}
                        loading={togglingUserId === acc.id}
                        onClick={() => onRequestToggleLock(acc)}
                        leftIcon={
                          !isLocked ? (
                            <Lock className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Unlock className="w-4 h-4" aria-hidden="true" />
                          )
                        }
                        className={
                          !isLocked
                            ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                            : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        }
                      >
                        {!isLocked ? "Khóa tài khoản" : "Mở khóa"}
                      </Button>
                    ) : (
                      <span className="text-xs text-ink-muted italic">Quản trị viên</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
