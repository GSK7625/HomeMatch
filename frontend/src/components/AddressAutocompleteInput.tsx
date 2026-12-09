"use client";

import React, { useRef } from "react";
import { MapPin, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface AddressAutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectCoords?: (lat: number, lng: number) => void;
  provinceName?: string;
  wardName?: string;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export const AddressAutocompleteInput: React.FC<AddressAutocompleteInputProps> = ({
  value,
  onChange,
  placeholder = "VD: Số 18 Ngõ 68 Cầu Giấy",
  required = false,
  className = "",
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={cn("relative w-full", className)}>
      <div className="relative flex items-center">
        <MapPin
          className="w-4 h-4 text-primary-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-11 sm:h-10 pl-9 pr-9 text-base sm:text-sm rounded-lg border border-stone-300 bg-surface font-medium text-ink-primary placeholder:text-ink-muted shadow-card transition-all focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
        />

        {value && (
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center">
            <button
              type="button"
              onClick={() => {
                onChange("");
                inputRef.current?.focus();
              }}
              aria-label="Xóa địa chỉ"
              title="Xóa địa chỉ"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
