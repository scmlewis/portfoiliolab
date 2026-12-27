"use client";

import React, { useId, useState } from "react";
import { Info } from "@phosphor-icons/react";

interface MetricInfoProps {
  label: string;
  description: string;
  benchmark?: string;
  align?: "left" | "center" | "right";
}

export function MetricInfo({
  label,
  description,
  benchmark,
  align = "center",
}: MetricInfoProps) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  const alignClasses =
    align === "left"
      ? "left-0"
      : align === "right"
      ? "right-0"
      : "left-1/2 -translate-x-1/2";

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`About ${label}`}
        aria-describedby={open ? tooltipId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        className="inline-flex items-center justify-center p-0.5 rounded-full text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
      >
        <Info size={13} weight="duotone" />
      </button>

      {open && (
        <div
          id={tooltipId}
          role="tooltip"
          className={`surface-elevated absolute bottom-full mb-2 ${alignClasses} z-40 w-60 rounded-xl p-3 text-left pointer-events-none`}
        >
          <div className="text-[11px] font-bold text-slate-900 dark:text-slate-50">
            {label}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 font-normal">
            {description}
          </p>
          {benchmark && (
            <div className="mt-2 pt-1.5 border-t border-[var(--border-subtle)] text-[10px] font-mono font-medium text-blue-600 dark:text-blue-400">
              {benchmark}
            </div>
          )}
        </div>
      )}
    </span>
  );
}
