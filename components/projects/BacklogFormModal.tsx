"use client";

import React from "react";
import { X } from "lucide-react";
import type { BacklogItem } from "@/lib/roadmapTypes";

interface BacklogFormModalProps {
  isOpen: boolean;
  isEditing: boolean;
  title: string;
  setTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  status: BacklogItem["status"];
  setStatus: (v: BacklogItem["status"]) => void;
  priority: BacklogItem["priority"];
  setPriority: (v: BacklogItem["priority"]) => void;
  tagsStr: string;
  setTagsStr: (v: string) => void;
  assignee: string;
  setAssignee: (v: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function BacklogFormModal({
  isOpen,
  isEditing,
  title,
  setTitle,
  description,
  setDescription,
  status,
  setStatus,
  priority,
  setPriority,
  tagsStr,
  setTagsStr,
  assignee,
  setAssignee,
  onClose,
  onSubmit,
}: BacklogFormModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 sm:p-6 w-full max-w-md space-y-4 text-on-surface">
        <div className="flex justify-between items-center border-b border-outline-variant pb-3">
          <h3 className="font-semibold text-base text-on-surface">
            {isEditing ? "백로그 항목 수정" : "새 백로그 등록"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="block font-medium text-on-surface mb-1 text-sm">
              제목 <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 기출문제 오답노트 PDF 내보내기"
              className="w-full p-2.5 bg-surface-container-low border border-outline-variant rounded-md text-on-surface focus:outline-none focus:border-primary font-light text-sm"
              required
              autoFocus
            />
          </div>

          <div>
            <label className="block font-medium text-on-surface mb-1 text-sm">상세 설명</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="아이디어에 대한 세부 요구사항이나 배경을 작성합니다."
              rows={3}
              className="w-full p-2.5 bg-surface-container-low border border-outline-variant rounded-md text-on-surface focus:outline-none focus:border-primary font-light text-sm resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-on-surface mb-1 text-sm">상태</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BacklogItem["status"])}
                className="w-full p-2 bg-surface-container-low border border-outline-variant rounded-md font-medium text-sm text-on-surface"
              >
                <option value="idea">아이디어</option>
                <option value="review">검토 중</option>
                <option value="approved">진행 확정</option>
                <option value="promoted">프로젝트 전환 완료</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-on-surface mb-1 text-sm">우선순위</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as BacklogItem["priority"])}
                className="w-full p-2 bg-surface-container-low border border-outline-variant rounded-md font-medium text-sm text-on-surface"
              >
                <option value="urgent">긴급 (Urgent)</option>
                <option value="high">높음 (High)</option>
                <option value="medium">보통 (Medium)</option>
                <option value="low">없음 (None)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-on-surface mb-1 text-sm">
              태그 (쉼표 구분)
            </label>
            <input
              type="text"
              value={tagsStr}
              onChange={(e) => setTagsStr(e.target.value)}
              placeholder="UIUX, 기출, 모듈화"
              className="w-full p-2 bg-surface-container-low border border-outline-variant rounded-md font-light text-sm text-on-surface"
            />
          </div>

          <div>
            <label className="block font-medium text-on-surface mb-1 text-sm">담당자</label>
            <input
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="예: 홍길동, 개발자 A"
              className="w-full p-2 bg-surface-container-low border border-outline-variant rounded-md font-light text-sm text-on-surface"
            />
          </div>

          <div className="flex gap-2 pt-3 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 bg-surface-container-low hover:bg-surface-container rounded-md font-medium text-sm cursor-pointer transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 py-2 bg-primary text-on-primary font-semibold rounded-md text-sm cursor-pointer hover:opacity-90 transition-opacity"
            >
              {isEditing ? "수정 완료" : "등록"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
