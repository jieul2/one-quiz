"use client";

import React from "react";
import Link from "next/link";
import {
  Calendar,
  ArrowRight,
  CheckCircle2,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronUp,
  CheckCheck,
  Share2,
} from "lucide-react";
import type { BacklogItem } from "@/lib/roadmapTypes";

export function getPriorityBadge(p: BacklogItem["priority"]) {
  switch (p) {
    case "urgent":
      return { text: "긴급", className: "bg-red-500/15 text-red-500 border-red-500/30" };
    case "high":
      return { text: "높음", className: "bg-amber-500/15 text-amber-500 border-amber-500/30" };
    case "medium":
      return { text: "보통", className: "bg-blue-500/15 text-blue-500 border-blue-500/30" };
    case "low":
    default:
      return {
        text: "없음",
        className: "bg-surface-container-high text-on-surface-variant border-outline-variant",
      };
  }
}

export function GhostBacklogCard({ item }: { item: BacklogItem }) {
  const badge = getPriorityBadge(item.priority);

  return (
    <div className="border border-dashed border-outline-variant bg-surface-container-low/70 rounded-md p-3 space-y-1.5 opacity-80 pointer-events-none transition-colors">
      <div className="flex items-center justify-between">
        <span className={`px-2 py-0.5 rounded text-xs font-medium border ${badge.className}`}>
          {badge.text}
        </span>
        <span className="text-[11px] font-mono text-on-surface-variant font-medium">이동 예정 위치</span>
      </div>
      <h4 className="font-semibold text-sm text-on-surface line-clamp-1">{item.title}</h4>
      {item.description && (
        <p className="text-xs text-on-surface-variant font-light line-clamp-1">
          {item.description}
        </p>
      )}
    </div>
  );
}

interface BacklogCardProps {
  item: BacklogItem;
  colId: BacklogItem["status"];
  index: number;
  isDragging: boolean;
  isExpanded: boolean;
  onDragStart: (e: React.DragEvent, id: string) => void;
  onDragOver: (e: React.DragEvent, colId: BacklogItem["status"], idx: number) => void;
  onToggleExpand: (id: string) => void;
  onShareClick: (id: string) => void;
  onEditClick: (item: BacklogItem) => void;
  onDeleteClick: (id: string) => void;
  onPromoteClick: (item: BacklogItem) => void;
  onCompleteClick: (item: BacklogItem) => void;
  onContextMenu: (e: React.MouseEvent, item: BacklogItem) => void;
}

export function BacklogCard({
  item,
  colId,
  index,
  isDragging,
  isExpanded,
  onDragStart,
  onDragOver,
  onToggleExpand,
  onShareClick,
  onEditClick,
  onDeleteClick,
  onPromoteClick,
  onCompleteClick,
  onContextMenu,
}: BacklogCardProps) {
  const badge = getPriorityBadge(item.priority);

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, item.id)}
      onDragOver={(e) => onDragOver(e, colId, index)}
      onContextMenu={(e) => onContextMenu(e, item)}
      className={`bg-surface-container-low hover:bg-surface-container border border-outline-variant rounded-md p-3 space-y-2 transition-all group cursor-grab active:cursor-grabbing ${
        isDragging ? "opacity-30 border-dashed" : "opacity-100"
      }`}
    >
      {/* 카드 상단 배지 & 액션 */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`px-2 py-0.5 rounded text-xs font-medium border ${badge.className}`}>
            {badge.text}
          </span>
          {item.status === "promoted" && (
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-surface-container text-secondary border border-outline-variant flex items-center gap-1">
              <CheckCircle2 size={12} />
              <span>로드맵 반영됨</span>
            </span>
          )}
          {item.isCardShared ? (
            <span
              className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
              title={`공유자: ${item.authorEmail || ""}`}
            >
              공유받음
            </span>
          ) : (item.sharedWithEmails?.length || 0) > 0 ? (
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/25">
              공유 {item.sharedWithEmails?.length}명
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
          {!item.isCardShared && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShareClick(item.id);
              }}
              className="p-1 text-on-surface-variant hover:text-primary rounded cursor-pointer"
              title="이 카드만 이메일로 즉시 공유"
            >
              <Share2 size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onEditClick(item)}
            className="p-1 text-on-surface-variant hover:text-on-surface rounded cursor-pointer"
            title="수정"
          >
            <Edit2 size={12} />
          </button>
          {!item.isCardShared && (
            <button
              type="button"
              onClick={() => onDeleteClick(item.id)}
              className="p-1 text-on-surface-variant hover:text-destructive rounded cursor-pointer"
              title="삭제"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      {/* 카드 제목 */}
      <h4 className="font-bold text-sm sm:text-base text-on-surface leading-snug">{item.title}</h4>

      {/* 카드 설명 */}
      {item.description && (
        <div className="space-y-1">
          <p
            className={`text-xs sm:text-sm text-on-surface-variant font-light leading-relaxed transition-all ${
              isExpanded ? "" : "line-clamp-2"
            }`}
          >
            {item.description}
          </p>
          {item.description.length > 55 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand(item.id);
              }}
              className="text-xs text-primary hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <span>접기</span>
                  <ChevronUp size={11} />
                </>
              ) : (
                <>
                  <span>더보기</span>
                  <ChevronDown size={11} />
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* 태그 목록 */}
      {Array.isArray(item.tags) && item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {item.tags.slice(0, 3).map((t) => (
            <span
              key={t}
              className="text-xs px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-light"
            >
              #{t}
            </span>
          ))}
          {item.tags.length > 3 && (
            <span className="text-xs px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-mono">
              +{item.tags.length - 3}
            </span>
          )}
        </div>
      )}

      {/* 카드 하단 메타 & 프로젝트 전환 버튼 */}
      <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-xs">
        <span className="text-on-surface-variant font-mono text-xs font-light">
          {item.createdAt}
        </span>

        {item.status !== "promoted" ? (
          <button
            onClick={() => onPromoteClick(item)}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-primary font-medium text-xs transition-colors cursor-pointer"
            title="프로젝트 로드맵으로 등록합니다"
          >
            <Calendar size={12} />
            <span>프로젝트로 전환</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCompleteClick(item);
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-xs transition-colors cursor-pointer"
              title="프로젝트를 완료 처리하고 '끝난 보관함'으로 이동합니다"
            >
              <CheckCheck size={12} />
              <span>종료</span>
            </button>
            <Link
              href={`/projects?id=${item.id}`}
              onClick={() => {
                if (typeof window !== "undefined") {
                  localStorage.setItem("onequiz_selected_project_id", item.id);
                }
              }}
              className="flex items-center gap-0.5 text-on-surface-variant hover:text-primary font-medium text-xs transition-colors"
              title="프로젝트 로드맵 화면으로 이동"
            >
              <span>로드맵</span>
              <ArrowRight size={11} />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
