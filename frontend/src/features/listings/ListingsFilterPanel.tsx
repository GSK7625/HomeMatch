"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { AmenityDto, ProvinceDto, RoomTypeDto, WardDto } from "@/types";
import { Select } from "@/components/Select";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";

export const FALLBACK_ROOM_TYPE_OPTIONS = [
  { code: "", label: "Tất cả loại phòng" },
  { code: "SINGLE", label: "Phòng trọ đơn" },
  { code: "STUDIO", label: "Phòng Studio / CCMN" },
  { code: "1B1B", label: "Căn hộ 1B1B" },
  { code: "2B1B", label: "Căn hộ 2B1B" },
  { code: "DORMITORY", label: "Ký túc xá / Ở ghép" },
] as const;

export const PRICE_RANGE_OPTIONS = [
  { id: "all", label: "Tất cả mức giá" },
  { id: "under3", label: "Dưới 3 triệu" },
  { id: "3to5", label: "3 - 5 triệu" },
  { id: "5to8", label: "5 - 8 triệu" },
  { id: "over8", label: "Trên 8 triệu" },
] as const;

export const AREA_RANGE_OPTIONS = [
  { id: "all", label: "Tất cả diện tích" },
  { id: "under25", label: "Dưới 25 m²" },
  { id: "25to40", label: "25 - 40 m²" },
  { id: "over40", label: "Trên 40 m²" },
] as const;

export const RADIUS_OPTIONS = [1000, 3000, 5000, 10000, 20000] as const;

export interface ListingsFilterPanelProps {
  idPrefix?: string;
  showHeader?: boolean;
  activeFilterCount: number;
  propertyType: string;
  onPropertyTypeChange: (value: string) => void;
  nearMeActive: boolean;
  radiusMeters: number;
  onRadiusMetersChange: (value: number) => void;
  onClearNearMe: () => void;
  provinceCode: string;
  onProvinceCodeChange: (value: string) => void;
  wardCode: string;
  onWardCodeChange: (value: string) => void;
  occupants: number;
  onOccupantsChange: (value: number) => void;
  selectedRoomType: string;
  onRoomTypeChange: (value: string) => void;
  priceRange: string;
  onPriceRangeChange: (value: string) => void;
  areaRange: string;
  onAreaRangeChange: (value: string) => void;
  selectedAmenityIds: number[];
  onToggleAmenityId: (amenityId: number) => void;
  provinces: ProvinceDto[];
  wards: WardDto[];
  roomTypes: RoomTypeDto[];
  amenities: AmenityDto[];
  onResetAll: () => void;
}

/**
 * Shared filter panel rendered inside both the desktop sticky sidebar and the mobile filter drawer.
 */
export function ListingsFilterPanel({
  idPrefix = "filter",
  showHeader = true,
  activeFilterCount,
  propertyType,
  onPropertyTypeChange,
  nearMeActive,
  radiusMeters,
  onRadiusMetersChange,
  onClearNearMe,
  provinceCode,
  onProvinceCodeChange,
  wardCode,
  onWardCodeChange,
  occupants,
  onOccupantsChange,
  selectedRoomType,
  onRoomTypeChange,
  priceRange,
  onPriceRangeChange,
  areaRange,
  onAreaRangeChange,
  selectedAmenityIds,
  onToggleAmenityId,
  provinces,
  wards,
  roomTypes,
  amenities,
  onResetAll,
}: ListingsFilterPanelProps) {
  const roomTypeItems =
    roomTypes.length > 0
      ? [{ code: "", label: "Tất cả loại phòng" }, ...roomTypes.map((rt) => ({ code: rt.code, label: rt.name }))]
      : [...FALLBACK_ROOM_TYPE_OPTIONS];

  return (
    <div className="space-y-5">
      {showHeader && (
        <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-stone-200">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-primary-600 shrink-0" aria-hidden="true" />
            <h2 className="font-heading text-sm font-bold text-ink-primary truncate">
              Bộ lọc tìm kiếm
            </h2>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary-50 border border-primary-100 text-primary-700 text-xs font-semibold tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </div>
          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetAll}
              className="text-primary-700 hover:text-primary-800 hover:bg-primary-50 px-2 shrink-0"
            >
              Đặt lại
            </Button>
          )}
        </div>
      )}

      {/* Property Type */}
      <div className="pb-5 border-b border-stone-200">
        <Select
          id={`${idPrefix}-property-type`}
          label="Loại bất động sản"
          value={propertyType}
          onChange={(e) => onPropertyTypeChange(e.target.value)}
          className="truncate"
        >
          <option value="">Tất cả loại nhà</option>
          <option value="BOARDING_HOUSE">Phòng trọ / Dãy trọ</option>
          <option value="APARTMENT">Chung cư</option>
          <option value="SERVICED_APARTMENT">Căn hộ dịch vụ</option>
          <option value="HOMESTAY">Homestay</option>
        </Select>
      </div>

      {/* GPS Radius Filter */}
      {nearMeActive && (
        <div className="pb-5 border-b border-stone-200 space-y-2.5">
          <Select
            id={`${idPrefix}-radius-meters`}
            label="Bán kính quanh bạn"
            value={radiusMeters}
            onChange={(e) => onRadiusMetersChange(Number(e.target.value))}
            className="truncate"
          >
            {RADIUS_OPTIONS.map((r) => (
              <option key={r} value={r}>
                Trong vòng {r / 1000} km
              </option>
            ))}
          </Select>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearNearMe}
            className="text-accent-600 hover:text-accent-700 hover:bg-accent-50 px-2"
          >
            Tắt lọc theo vị trí hiện tại
          </Button>
        </div>
      )}

      {/* Province & Ward */}
      <div className="pb-5 border-b border-stone-200 space-y-4">
        <Select
          id={`${idPrefix}-province`}
          label="Tỉnh / Thành phố"
          value={provinceCode}
          onChange={(e) => onProvinceCodeChange(e.target.value)}
          className="truncate"
        >
          <option value="">Tất cả địa điểm</option>
          {provinces.map((p) => (
            <option key={p.code} value={p.code}>
              {p.fullName || p.name}
            </option>
          ))}
        </Select>

        <Select
          id={`${idPrefix}-ward`}
          label="Phường / Xã"
          value={wardCode}
          disabled={!provinceCode}
          onChange={(e) => onWardCodeChange(e.target.value)}
          className="truncate"
        >
          <option value="">
            {provinceCode ? "Tất cả phường / xã" : "Chọn Tỉnh / TP trước"}
          </option>
          {wards.map((w) => (
            <option key={w.code} value={w.code}>
              {w.fullName || w.name}
            </option>
          ))}
        </Select>

        <Select
          id={`${idPrefix}-occupants`}
          label="Số người ở tối thiểu"
          value={occupants}
          onChange={(e) => onOccupantsChange(Number(e.target.value))}
          className="truncate"
        >
          <option value={0}>Không giới hạn</option>
          <option value={1}>1 người</option>
          <option value={2}>Từ 2 người</option>
          <option value={3}>Từ 3 người</option>
          <option value={4}>Từ 4 người trở lên</option>
        </Select>
      </div>

      {/* Room Type */}
      <fieldset className="pb-5 border-b border-stone-200">
        <legend className="block text-[13px] font-semibold text-ink-secondary mb-2.5">
          Loại hình phòng
        </legend>
        <div className="space-y-1.5">
          {roomTypeItems.map((opt) => {
            const checked = selectedRoomType === opt.code;
            return (
              <label
                key={opt.code || "ALL"}
                className={cn(
                  "flex items-center gap-2.5 min-h-[40px] px-3 py-2 rounded-lg border text-sm cursor-pointer select-none transition-colors focus-within:ring-2 focus-within:ring-primary-600/20",
                  checked
                    ? "border-primary-600 bg-primary-50 text-primary-800 font-semibold"
                    : "border-stone-200 bg-surface text-ink-secondary hover:bg-subtle hover:border-stone-300"
                )}
              >
                <input
                  type="radio"
                  name={`${idPrefix}-roomType`}
                  checked={checked}
                  onChange={() => onRoomTypeChange(opt.code)}
                  className="w-4 h-4 accent-primary-600 shrink-0"
                />
                <span className="leading-snug">{opt.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Price Range */}
      <fieldset className="pb-5 border-b border-stone-200">
        <legend className="block text-[13px] font-semibold text-ink-secondary mb-2.5">
          Khoảng giá thuê
        </legend>
        <div className="space-y-1.5">
          {PRICE_RANGE_OPTIONS.map((p) => {
            const checked = priceRange === p.id;
            return (
              <label
                key={p.id}
                className={cn(
                  "flex items-center gap-2.5 min-h-[40px] px-3 py-2 rounded-lg border text-sm cursor-pointer select-none transition-colors focus-within:ring-2 focus-within:ring-primary-600/20",
                  checked
                    ? "border-primary-600 bg-primary-50 text-primary-800 font-semibold"
                    : "border-stone-200 bg-surface text-ink-secondary hover:bg-subtle hover:border-stone-300"
                )}
              >
                <input
                  type="radio"
                  name={`${idPrefix}-price`}
                  checked={checked}
                  onChange={() => onPriceRangeChange(p.id)}
                  className="w-4 h-4 accent-primary-600 shrink-0"
                />
                <span className="leading-snug">{p.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Area Range */}
      <fieldset className={cn(amenities.length > 0 ? "pb-5 border-b border-stone-200" : "")}>
        <legend className="block text-[13px] font-semibold text-ink-secondary mb-2.5">
          Diện tích
        </legend>
        <div className="space-y-1.5">
          {AREA_RANGE_OPTIONS.map((a) => {
            const checked = areaRange === a.id;
            return (
              <label
                key={a.id}
                className={cn(
                  "flex items-center gap-2.5 min-h-[40px] px-3 py-2 rounded-lg border text-sm cursor-pointer select-none transition-colors focus-within:ring-2 focus-within:ring-primary-600/20",
                  checked
                    ? "border-primary-600 bg-primary-50 text-primary-800 font-semibold"
                    : "border-stone-200 bg-surface text-ink-secondary hover:bg-subtle hover:border-stone-300"
                )}
              >
                <input
                  type="radio"
                  name={`${idPrefix}-area`}
                  checked={checked}
                  onChange={() => onAreaRangeChange(a.id)}
                  className="w-4 h-4 accent-primary-600 shrink-0"
                />
                <span className="leading-snug">{a.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Amenities Pills */}
      {amenities.length > 0 && (
        <fieldset>
          <legend className="block text-[13px] font-semibold text-ink-secondary mb-2.5">
            Tiện ích phòng
          </legend>
          <div className="flex flex-wrap gap-2">
            {amenities.map((amenity) => {
              const isChecked = selectedAmenityIds.includes(amenity.id);
              return (
                <button
                  key={amenity.id}
                  type="button"
                  aria-pressed={isChecked}
                  onClick={() => onToggleAmenityId(amenity.id)}
                  className={cn(
                    "min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                    isChecked
                      ? "bg-primary-600 text-white border-primary-600"
                      : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
                  )}
                >
                  {amenity.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}
