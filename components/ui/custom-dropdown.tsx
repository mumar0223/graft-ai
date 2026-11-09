"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, Check } from "lucide-react";

export interface DropdownOption {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: string;
}

interface CustomDropdownProps {
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
  triggerContent?: React.ReactNode;
  disabled?: boolean;
}

export function CustomDropdown({
  options,
  value,
  onChange,
  searchable = false,
  searchPlaceholder = "Search options...",
  placeholder = "Select an option",
  className = "",
  triggerClassName = "",
  triggerContent,
  disabled = false,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [coords, setCoords] = React.useState<{ top: number; left: number; width: number; flipUp: boolean }>({
    top: 0,
    left: 0,
    width: 0,
    flipUp: false,
  });

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const selectedOption = options.find((o) => o.id === value);

  // Filter options if searchable
  const filteredOptions = React.useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q))
    );
  }, [options, searchable, searchQuery]);

  // Calculate position when opening
  const updatePosition = React.useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(300, options.length * 44 + (searchable ? 50 : 20));
    const flipUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setCoords({
      top: flipUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, 280),
      flipUp,
    });
  }, [options.length, searchable]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (!isOpen) {
      updatePosition();
      setSearchQuery("");
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  // Close on outside click or escape
  React.useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  // Focus search input on open
  React.useEffect(() => {
    if (isOpen && searchable) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, searchable]);

  return (
    <div className={`relative inline-block w-full ${className}`}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        disabled={disabled}
        className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#28192D] bg-[#0E0812] hover:border-zinc-700 text-left transition-all cursor-pointer shadow-sm select-none disabled:opacity-50 ${triggerClassName}`}
      >
        {triggerContent ? (
          triggerContent
        ) : (
          <div className="flex items-center gap-3 min-w-0">
            {selectedOption?.icon && (
              <div className="shrink-0 text-[#FF2A5F]">{selectedOption.icon}</div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {selectedOption ? selectedOption.label : placeholder}
              </div>
              {selectedOption?.description && (
                <div className="text-[10.5px] text-zinc-400 truncate mt-0.5">
                  {selectedOption.description}
                </div>
              )}
            </div>
          </div>
        )}
        <ChevronDown
          className={`h-4 w-4 text-zinc-500 shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-white" : ""
          }`}
        />
      </button>

      {/* Floating Portal Menu: Zero Card Expansion */}
      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: "fixed",
              top: coords.flipUp ? undefined : `${coords.top}px`,
              bottom: coords.flipUp ? `${window.innerHeight - coords.top}px` : undefined,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 99999,
            }}
            className="rounded-xl border border-[#28192D] bg-[#110B14] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.95)] animate-in fade-in zoom-in-95 duration-150 select-none space-y-1.5"
          >
            {/* Search Input when searchable={true} */}
            {searchable && (
              <div className="relative p-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full h-8 rounded-lg border border-[#28192D] bg-[#0E0812] pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF2A5F]/60 focus:outline-none transition-colors"
                />
              </div>
            )}

            {/* Options List */}
            <div className="max-h-56 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
              {filteredOptions.length === 0 ? (
                <div className="p-3 text-center text-xs font-mono text-zinc-500">
                  No matching options found.
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.id === value;

                  return (
                    <div
                      key={opt.id}
                      onClick={() => {
                        onChange(opt.id);
                        setIsOpen(false);
                      }}
                      className={`cursor-pointer flex items-center justify-between gap-3 p-2.5 rounded-lg text-xs transition-colors ${
                        isSelected
                          ? "bg-[#FF2A5F]/20 text-white shadow-sm"
                          : "hover:bg-[#1A0E1B] text-zinc-300 hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {opt.icon && (
                          <div
                            className={`shrink-0 ${
                              isSelected ? "text-[#FF2A5F]" : "text-zinc-400"
                            }`}
                          >
                            {opt.icon}
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div
                            className={`font-bold truncate ${
                              isSelected ? "text-[#FF2A5F]" : "text-white"
                            }`}
                          >
                            {opt.label}
                          </div>
                          {opt.description && (
                            <div className="text-[10px] text-zinc-400 truncate">
                              {opt.description}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && <Check className="h-3.5 w-3.5 text-[#FF2A5F]" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

