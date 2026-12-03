"use client";

import React from "react";
import {
  Plus,
  ArrowRight,
  Trash2,
  Edit2,
  FolderGit2,
  Share2,
  Copy,
} from "lucide-react";
import { BacklogItem } from "@/lib/roadmapTypes";
import { ContextMenu } from "@/components/common/ContextMenu";
import type { ContextMenuPoint } from "@/lib/hooks/useContextMenu";
import { getPriorityBadge } from "./BacklogCard";

export interface BacklogColumnDef {
  id: BacklogItem["status"];
  label: string;
  subLabel: string;
}

export type BacklogContextTarget =
  | { kind: "card"; item: BacklogItem }
  | { kind: "column"; col: BacklogColumnDef; count: number };

interface BacklogContextMenuProps {
  menuState: ContextMenuPoint<BacklogContextTarget> | null;
  columns: BacklogColumnDef[];
  onClose: () => void;
  onChangeStatus: (cardId: string, status: BacklogItem["status"], label: string) => void;
  onChangePriority: (cardId: string, priority: BacklogItem["priority"], label: string) => void;
  onEdit: (item: BacklogItem) => void;
  onShare: (item: BacklogItem) => void;
  onPromote: (item: BacklogItem) => void;
  onOpenRoadmap: (cardId: string) => void;
  onDuplicate: (item: BacklogItem) => void;
  onDelete: (cardId: string) => void;
  onCreateInColumn: (colId: BacklogItem["status"]) => void;
}

export function BacklogContextMenu({
  menuState,
  columns,
  onClose,
  onChangeStatus,
  onChangePriority,
  onEdit,
  onShare,
  onPromote,
  onOpenRoadmap,
  onDuplicate,
  onDelete,
  onCreateInColumn,
}: BacklogContextMenuProps) {
  if (!menuState) return null;

  if (menuState.data.kind === "card") {
    const item = menuState.data.item;
    const pBadge = getPriorityBadge(item.priority);
    const colInfo = columns.find((c) => c.id === item.status);

    return (
      <ContextMenu
        isOpen
        x={menuState.x}
        y={menuState.y}
        onClose={onClose}
        header={{
          title: item.title,
          subtitle: item.description || undefined,
          badge: colInfo?.label || item.status,
          metaChips: [
            { label: "우선순위", value: pBadge.text },
            { label: "담당", value: item.assignee || "미지정" },
            { label: "등록", value: item.createdAt },
          ],
        }}
        sections={[
          {
            id: "backlog-status-pills",
            items: [
              {
                type: "pills",
                id: "status-quick-change",
                label: "상태 즉시 변경",
                activeId: item.status,
                options: columns
                  .filter((c) => c.id !== "promoted")
                  .map((c) => ({
                    id: c.id,
                    label: c.label,
                    onSelect: () => onChangeStatus(item.id, c.id, c.label),
                  })),
              },
              {
                type: "pills",
                id: "priority-quick-change",
                label: "우선순위 변경",
                activeId: item.priority,
                options: [
                  { id: "urgent", label: "긴급" },
                  { id: "high", label: "높음" },
                  { id: "medium", label: "보통" },
                  { id: "low", label: "없음" },
                ].map((opt) => ({
                  id: opt.id,
                  label: opt.label,
                  onSelect: () =>
                    onChangePriority(
                      item.id,
                      opt.id as BacklogItem["priority"],
                      opt.label,
                    ),
                })),
              },
            ],
          },
          {
            id: "backlog-card-actions",
            items: [
              {
                id: "edit-backlog-card",
                label: "카드 수정",
                icon: <Edit2 size={14} className="text-primary" />,
                variant: "primary",
                onClick: () => onEdit(item),
              },
              ...(!item.isCardShared
                ? [
                    {
                      id: "share-backlog-card",
                      label: "이메일로 카드 즉시 공유",
                      icon: <Share2 size={14} className="text-emerald-500" />,
                      onClick: () => onShare(item),
                    },
                  ]
                : []),
              item.status !== "promoted"
                ? {
                    id: "promote-backlog-card",
                    label: "프로젝트 로드맵으로 전환",
                    icon: <FolderGit2 size={14} className="text-sky-500" />,
                    onClick: () => onPromote(item),
                  }
                : {
                    id: "open-roadmap-card",
                    label: "프로젝트 로드맵 열기",
                    icon: <ArrowRight size={14} className="text-primary" />,
                    onClick: () => onOpenRoadmap(item.id),
                  },
              {
                id: "duplicate-backlog-card",
                label: "카드 복제",
                icon: <Copy size={14} />,
                onClick: () => onDuplicate(item),
              },
              ...(!item.isCardShared
                ? [
                    {
                      id: "delete-backlog-card",
                      label: "카드 삭제",
                      icon: <Trash2 size={14} />,
                      variant: "danger" as const,
                      onClick: () => onDelete(item.id),
                    },
                  ]
                : []),
            ],
          },
        ]}
      />
    );
  }

  const { col, count } = menuState.data;
  return (
    <ContextMenu
      isOpen
      x={menuState.x}
      y={menuState.y}
      onClose={onClose}
      header={{
        title: col.label,
        subtitle: col.subLabel,
        badge: `${count}건`,
      }}
      sections={[
        {
          id: "col-create",
          items: [
            {
              id: "create-backlog-in-col",
              label: `'${col.label}'에 새 카드 생성`,
              icon: <Plus size={14} className="text-primary" />,
              variant: "primary",
              onClick: () => onCreateInColumn(col.id),
            },
          ],
        },
      ]}
    />
  );
}
