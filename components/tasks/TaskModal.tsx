"use client";

import React from "react";
import { X } from "lucide-react";
import type { CategoryItem } from "./types";

interface TaskModalProps {
  isOpen: boolean;
  isEditing: boolean;
  categories: CategoryItem[];
  title: string;
  setTitle: (v: string) => void;
  categoryId: string;
  setCategoryId: (v: string) => void;
  hasDueDate: boolean;
  setHasDueDate: (v: boolean) => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  memo: string;
  setMemo: (v: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function TaskModal({
  isOpen,
  isEditing,
  categories,
  title,
  setTitle,
  categoryId,
  setCategoryId,
  hasDueDate,
  setHasDueDate,
  dueDate,
  setDueDate,
  memo,
  setMemo,
  onClose,
  onSubmit,
}: TaskModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 w-full max-w-sm shadow-xl space-y-4 text-on-surface">
        <div className="flex justify-between items-center border-b border-outline-variant pb-2.5">
          <h2 className="text-base font-semibold text-on-surface">
            {isEditing ? "할일 수정" : "새 할일 추가"}
          </h2>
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
            <label className="block font-medium text-on-surface mb-1">내용</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 기출문제 20문제 풀이"
              className="w-full p-2.5 bg-surface-container-low border border-outline-variant rounded-md text-on-surface focus:outline-none focus:border-primary font-normal text-sm"
              required
              autoFocus
            />
          </div>

          <div>
            <label className="block font-medium text-on-surface mb-1">카테고리</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full p-2.5 bg-surface-container-low border border-outline-variant rounded-md text-on-surface font-normal text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-medium text-on-surface">마감 기한</label>
              <label className="flex items-center gap-1 cursor-pointer text-xs text-on-surface-variant font-light">
                <input
                  type="checkbox"
                  checked={!hasDueDate}
                  onChange={(e) => setHasDueDate(!e.target.checked)}
                  className="accent-primary w-3.5 h-3.5"
                />
                <span>기한 없음</span>
              </label>
            </div>
            {hasDueDate && (
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full p-2.5 bg-surface-container-low border border-outline-variant rounded-md text-on-surface text-sm font-mono"
              />
            )}
          </div>

          <div>
            <label className="block font-medium text-on-surface mb-1">메모 (선택)</label>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="참고 링크나 세부 메모를 적어보세요"
              rows={2}
              className="w-full p-2.5 bg-surface-container-low border border-outline-variant rounded-md text-on-surface resize-none font-light text-sm"
            />
          </div>

          <div className="flex gap-2 pt-2 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 bg-surface-container-low hover:bg-surface-container text-on-surface font-medium rounded-md text-sm cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 py-2 bg-primary text-on-primary font-semibold rounded-md text-sm cursor-pointer hover:opacity-90 transition-opacity"
            >
              {isEditing ? "수정 완료" : "추가"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
