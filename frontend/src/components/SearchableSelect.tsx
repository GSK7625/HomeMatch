"use client";

import React, { useState, useRef, useEffect, useMemo, useId } from "react";
import { Search, ChevronDown, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption {
  value: string;
  label: string;
  subLabel?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  loading?: boolean;
  required?: boolean;
  className?: string;
  emptyText?: string;
}

// Hàm chuẩn hóa chuỗi tiếng Việt để tìm kiếm không dấu
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .trim();
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = "Chọn phường / xã...",
  searchPlaceholder = "Tìm nhanh phường / xã...",
  disabled = false,
  loading = false,
  required = false,
  className = "",
  emptyText = "Không tìm thấy phường/xã phù hợp",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  // Tìm option đang được chọn
  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  // Lọc options theo từ khóa tìm kiếm
  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) return options;
    const normSearch = normalizeText(searchTerm);
    return options.filter((opt) => {
      const normLabel = normalizeText(opt.label);
      const normVal = normalizeText(opt.value);
      const normSub = opt.subLabel ? normalizeText(opt.subLabel) : "";
      return (
        normLabel.includes(normSearch) ||
        normVal.includes(normSearch) ||
        normSub.includes(normSearch)
      );
    });
  }, [options, searchTerm]);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchTerm("");
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleOpen = () => {
    if (disabled || loading) return;
    setIsOpen(true);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearchTerm("");
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchTerm("");
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {/* Hidden input to ensure HTML5 form validation works if required */}
      {required && (
        <input
          type="text"
          value={value}
          onChange={() => {}}
          required={required}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
      )}

      {/* Main Single Combobox Box */}
      <div
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        tabIndex={disabled ? -1 : 0}
        onClick={handleOpen}
        onKeyDown={(e) => {
          if (!isOpen && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) {
            e.preventDefault();
            handleOpen();
          }
        }}
        className={cn(
          "w-full min-h-[44px] sm:min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 text-base sm:text-sm rounded-lg border bg-surface transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600/25 focus-visible:border-primary-600",
          isOpen
            ? "border-primary-600 ring-2 ring-primary-600/20 shadow-card"
            : "border-stone-300 hover:border-stone-400",
          disabled && "opacity-60 cursor-not-allowed bg-subtle",
          loading && "cursor-wait"
        )}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Search className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          {isOpen ? (
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsOpen(false);
                  setSearchTerm("");
                } else if (e.key === "Enter" && filteredOptions.length > 0) {
                  e.preventDefault();
                  handleSelect(filteredOptions[0].value);
                }
              }}
              placeholder={selectedOption ? selectedOption.label : searchPlaceholder}
              className="w-full text-base sm:text-sm font-medium text-ink-primary placeholder:text-ink-muted outline-none bg-transparent"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span
              className={cn(
                "truncate text-base sm:text-sm font-medium",
                selectedOption ? "text-ink-primary" : "text-ink-muted"
              )}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isOpen && searchTerm && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Xóa từ khóa tìm kiếm"
              className="p-1.5 rounded-md text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer"
              title="Xóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={cn(
              "w-4 h-4 text-ink-muted transition-transform duration-200",
              isOpen && "rotate-180 text-primary-600"
            )}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Dropdown Options Popup */}
      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute top-full left-0 right-0 mt-1.5 z-50 max-w-full bg-surface border border-stone-200 rounded-xl shadow-popover overflow-hidden animate-hm-fade-in"
        >
          <div className="max-h-56 sm:max-h-60 overflow-y-auto divide-y divide-stone-100 p-1">
            {loading ? (
              <div className="px-3 py-3 text-center text-xs text-ink-muted">
                Đang tải dữ liệu phường/xã...
              </div>
            ) : filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      "w-full text-left flex items-center justify-between px-3 py-2.5 text-sm rounded-lg cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                      isSelected
                        ? "bg-primary-50 font-semibold text-primary-700"
                        : "text-ink-secondary hover:bg-subtle font-medium"
                    )}
                  >
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="truncate">{opt.label}</div>
                      {opt.subLabel && (
                        <div className="text-xs text-ink-muted font-normal mt-0.5">
                          {opt.subLabel}
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-primary-600 shrink-0 ml-1.5" aria-hidden="true" />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-4 text-center text-xs text-ink-muted">
                {emptyText}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
