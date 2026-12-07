"use client";

import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";

type Option = {
  id: string | number;
  name: string;
};

type ColumnFilterDropdownProps = {
  title: string;
  options: Option[];
  activeSelection: Set<string | number> | null;
  onApply: (selection: Set<string | number> | null) => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  onClose: () => void;
};

export default function ColumnFilterDropdown({
  title,
  options,
  activeSelection,
  onApply,
  triggerRef,
  isOpen,
  onClose,
}: ColumnFilterDropdownProps) {
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [localSelection, setLocalSelection] = useState<Set<string | number>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const top = rect.bottom + window.scrollY + 8;
      let left = rect.left + window.scrollX;
      const width = 240; // width of popover (w-60 is 240px)
      if (left + width > window.innerWidth) {
        left = window.innerWidth - width - 16;
      }
      setCoords({ top, left });

      // Initialize local selection
      if (activeSelection) {
        setLocalSelection(new Set(activeSelection));
      } else {
        setLocalSelection(new Set(options.map((opt) => opt.id)));
      }
      setSearchQuery("");
    }
  }, [isOpen, activeSelection, options, triggerRef]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen || !mounted || typeof document === "undefined") return null;

  const handleToggleOption = (id: string | number) => {
    setLocalSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setLocalSelection(new Set(options.map((opt) => opt.id)));
  };

  const handleClearAll = () => {
    setLocalSelection(new Set());
  };

  const handleApply = () => {
    if (localSelection.size === options.length) {
      // If all are selected, no active filtering is needed on this column
      onApply(null);
    } else {
      onApply(localSelection);
    }
    onClose();
  };

  const filteredOptions = options.filter((opt) =>
    opt.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return createPortal(
    <div
      ref={menuRef}
      className="absolute z-[9999] w-60 rounded-xl border border-border bg-card p-3 text-xs shadow-2xl overflow-hidden flex flex-col gap-2.5 text-foreground"
      style={{
        top: coords.top,
        left: coords.left,
      }}
    >
      <div className="font-semibold text-muted-foreground px-1">{title}</div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search values..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-lg border border-border bg-background pl-8 pr-2.5 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
        />
      </div>

      {/* Select All / Clear links */}
      <div className="flex gap-4 text-[11px] font-medium text-emerald-500 px-1">
        <button type="button" onClick={handleSelectAll} className="hover:underline">
          Select All
        </button>
        <button type="button" onClick={handleClearAll} className="hover:underline">
          Clear
        </button>
      </div>

      {/* Checkbox Options List */}
      <div className="max-h-40 overflow-y-auto space-y-1.5 border border-border/60 rounded-lg p-2 bg-background/50">
        {filteredOptions.length === 0 ? (
          <div className="text-muted-foreground text-center py-2">No values found</div>
        ) : (
          filteredOptions.map((opt) => {
            const isChecked = localSelection.has(opt.id);
            return (
              <label
                key={opt.id}
                className="flex items-center gap-2 cursor-pointer hover:bg-background/80 p-1 rounded transition-colors"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => handleToggleOption(opt.id)}
                  className="rounded border-border bg-background text-emerald-500 focus:ring-emerald-500/40 h-3.5 w-3.5 cursor-pointer accent-emerald-500"
                />
                <span className="truncate text-foreground/90">{opt.name}</span>
              </label>
            );
          })
        )}
      </div>

      {/* Divider */}
      <div className="border-t border-border" />

      {/* Actions */}
      <div className="flex justify-end gap-2 text-[11px]">
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground font-medium transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApply}
          className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-white font-bold transition-colors shadow-sm shadow-emerald-500/20"
        >
          Apply
        </button>
      </div>
    </div>,
    document.body
  );
}
