"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { useMounted } from "@/lib/hooks/useMounted";

export interface ContextMenuMetaChip {
  label: string;
  value: string;
}

export interface ContextMenuHeader {
  title: string;
  subtitle?: string;
  badge?: string;
  dotColor?: string;
  metaChips?: ContextMenuMetaChip[];
}

export interface ContextMenuActionItem {
  type?: "action";
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  variant?: "default" | "primary" | "danger";
  disabled?: boolean;
  onClick: () => void;
}

export interface ContextMenuSwatchesItem {
  type: "swatches";
  id: string;
  label: string;
  activeId?: string;
  options: {
    id: string;
    label: string;
    color: string;
    onSelect: () => void;
  }[];
}

export interface ContextMenuPillsItem {
  type: "pills";
  id: string;
  label: string;
  activeId?: string;
  options: {
    id: string;
    label: string;
    onSelect: () => void;
  }[];
}

export interface ContextMenuInfoItem {
  type: "info";
  id: string;
  label: string;
  value: string;
}

export type ContextMenuEntry =
  | ContextMenuActionItem
  | ContextMenuSwatchesItem
  | ContextMenuPillsItem
  | ContextMenuInfoItem;

export interface ContextMenuSection {
  id: string;
  title?: string;
  items: ContextMenuEntry[];
}

export interface ContextMenuProps {
  isOpen: boolean;
  x: number;
  y: number;
  onClose: () => void;
  header?: ContextMenuHeader;
  sections: ContextMenuSection[];
  minWidth?: number;
}

/**
 * 사이트 전역 유저 친화적 우클릭 컨텍스트 메뉴
 * - 뷰포트 가장자리 자동 보정 (잘림 방지)
 * - 객체 속성 요약 헤더, 색상 팔레트, 상태 전환 칩, 단축키 힌트 지원
 */
export function ContextMenu({
  isOpen,
  x,
  y,
  onClose,
  header,
  sections,
  minWidth = 236,
}: ContextMenuProps) {
  const mounted = useMounted();
  const menuRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!isOpen || !menuRef.current) return;
    const el = menuRef.current;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    const rect = el.getBoundingClientRect();
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let nextLeft = x;
    let nextTop = y;

    if (nextLeft + rect.width + margin > vw) {
      nextLeft = Math.max(margin, vw - rect.width - margin);
    }
    if (nextTop + rect.height + margin > vh) {
      nextTop = Math.max(margin, vh - rect.height - margin);
    }

    el.style.left = `${nextLeft}px`;
    el.style.top = `${nextTop}px`;
  }, [isOpen, x, y, sections, header]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClose = () => onClose();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener("mousedown", handleMouseDown, { capture: true });
    window.addEventListener("scroll", handleClose, { capture: true });
    window.addEventListener("resize", handleClose);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("mousedown", handleMouseDown, { capture: true });
      window.removeEventListener("scroll", handleClose, { capture: true });
      window.removeEventListener("resize", handleClose);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        minWidth: `${minWidth}px`,
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-[999999] max-w-[320px] bg-surface-container-lowest/95 backdrop-blur-md border border-outline-variant rounded-xl shadow-2xl p-1.5 text-on-surface select-none"
    >
      {/* 객체 속성 요약 헤더 */}
      {header && (
        <div className="px-2.5 py-2 mb-1 rounded-lg bg-surface-container-low/80 border border-outline-variant/60 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {header.dotColor && (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                  style={{ backgroundColor: header.dotColor }}
                />
              )}
              <span className="text-xs font-bold text-on-surface truncate">
                {header.title}
              </span>
            </div>
            {header.badge && (
              <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold shrink-0">
                {header.badge}
              </span>
            )}
          </div>

          {header.subtitle && (
            <p className="text-[11px] text-on-surface-variant leading-snug line-clamp-2">
              {header.subtitle}
            </p>
          )}

          {header.metaChips && header.metaChips.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {header.metaChips.map((chip) => (
                <span
                  key={`${chip.label}-${chip.value}`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-container text-[10px] text-on-surface-variant border border-outline-variant/50"
                >
                  <span className="opacity-75">{chip.label}:</span>
                  <span className="font-semibold text-on-surface">{chip.value}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 섹션 목록 */}
      <div className="space-y-1">
        {sections.map((section, sIdx) => (
          <div key={section.id} className="space-y-0.5">
            {sIdx > 0 && <div className="h-px bg-outline-variant/60 my-1 mx-1" />}
            {section.title && (
              <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold text-on-surface-variant/80 tracking-wide">
                {section.title}
              </div>
            )}

            {section.items.map((item) => {
              if (item.type === "info") {
                return (
                  <div
                    key={item.id}
                    className="px-2.5 py-1 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="text-on-surface-variant">{item.label}</span>
                    <span className="font-semibold text-on-surface truncate max-w-[160px]">
                      {item.value}
                    </span>
                  </div>
                );
              }

              if (item.type === "swatches") {
                return (
                  <div key={item.id} className="px-2.5 py-1.5 space-y-1.5">
                    <span className="block text-[10px] font-semibold text-on-surface-variant">
                      {item.label}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.options.map((opt) => {
                        const isActive = item.activeId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              opt.onSelect();
                              onClose();
                            }}
                            title={opt.label}
                            style={{ backgroundColor: opt.color }}
                            className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform cursor-pointer hover:scale-115 shadow-xs ${
                              isActive
                                ? "ring-2 ring-offset-1 ring-primary ring-offset-surface-container-lowest scale-110"
                                : "ring-1 ring-black/15"
                            }`}
                          >
                            {isActive && <Check size={11} className="text-white drop-shadow" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              if (item.type === "pills") {
                return (
                  <div key={item.id} className="px-2.5 py-1.5 space-y-1.5">
                    <span className="block text-[10px] font-semibold text-on-surface-variant">
                      {item.label}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {item.options.map((opt) => {
                        const isActive = item.activeId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              opt.onSelect();
                              onClose();
                            }}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer border ${
                              isActive
                                ? "bg-primary text-on-primary border-primary shadow-2xs"
                                : "bg-surface-container-low text-on-surface-variant border-outline-variant hover:bg-surface-container hover:text-on-surface"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              const action = item as ContextMenuActionItem;
              const toneClass =
                action.variant === "danger"
                  ? "text-error hover:bg-error/12"
                  : action.variant === "primary"
                  ? "text-primary hover:bg-primary/10 font-semibold"
                  : "text-on-surface hover:bg-surface-container";

              return (
                <button
                  key={action.id}
                  type="button"
                  disabled={action.disabled}
                  onClick={() => {
                    if (action.disabled) return;
                    action.onClick();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${toneClass}`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {action.icon && <span className="shrink-0 flex items-center">{action.icon}</span>}
                    <span className="truncate">{action.label}</span>
                  </span>
                  {action.shortcut && (
                    <span className="text-[10px] font-mono text-on-surface-variant/75 shrink-0">
                      {action.shortcut}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
