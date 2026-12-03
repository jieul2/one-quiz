"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Plus, RefreshCw, FolderPlus } from "lucide-react";
import { SaveStatusIndicator, SaveStatus } from "@/components/common/SaveStatusIndicator";
import { CalendarViewMode, DEFAULT_CATEGORIES } from "./calendarTypes";

interface CalendarHeaderProps {
  year: number;
  month: number;
  viewMode: CalendarViewMode;
  setViewMode: (mode: CalendarViewMode) => void;
  saveStatus: SaveStatus;
  savedTimeStr: string;
  isLoading: boolean;
  onRefresh: () => void;
  onCreateEvent: () => void;
  isCategoryFilterOpen: boolean;
  setIsCategoryFilterOpen: (open: boolean) => void;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (cat: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
}

export function CalendarHeader({
  year,
  month,
  viewMode,
  setViewMode,
  saveStatus,
  savedTimeStr,
  isLoading,
  onRefresh,
  onCreateEvent,
  isCategoryFilterOpen,
  setIsCategoryFilterOpen,
  selectedCategoryFilter,
  setSelectedCategoryFilter,
  onPrevMonth,
  onNextMonth,
  onToday,
}: CalendarHeaderProps) {
  return (
    <>
      {/* 1. 최상단 플랫 헤더 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-outline-variant">
        <div className="min-w-0 flex-1 w-full">
          <h1 className="ui-page-title break-keep">캘린더</h1>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scrollbar-none flex-nowrap py-0.5 max-w-full w-full md:w-auto md:shrink-0">
          <SaveStatusIndicator status={saveStatus} savedAt={savedTimeStr} />

          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="p-1.5 rounded-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer border border-outline-variant shrink-0"
            title="일정 새로고침"
          >
            <RefreshCw size={15} className={isLoading ? "animate-spin text-primary" : ""} />
          </button>

          <button
            onClick={onCreateEvent}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:opacity-90 text-on-primary font-semibold rounded-md text-sm transition-all shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus size={15} className="shrink-0" />
            <span>일정 추가</span>
          </button>
        </div>
      </div>

      {/* 2. 서브 컨트롤 툴바 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scrollbar-none flex-nowrap py-0.5 max-w-full w-full md:w-auto md:flex-1">
          <div className="relative shrink-0">
            <button
              onClick={() => setIsCategoryFilterOpen(!isCategoryFilterOpen)}
              className="px-3 py-1.5 bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant rounded-md font-medium transition-colors cursor-pointer flex items-center gap-1.5 text-sm shrink-0 whitespace-nowrap"
            >
              <FolderPlus size={15} className="text-primary shrink-0" />
              <span>
                {selectedCategoryFilter === "all"
                  ? "카테고리"
                  : DEFAULT_CATEGORIES.find((c) => c.id === selectedCategoryFilter)?.label || "카테고리"}
              </span>
            </button>

            {isCategoryFilterOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-40 bg-surface-container-lowest border border-outline-variant rounded-md shadow-lg p-1.5 z-30 space-y-0.5 text-sm">
                <button
                  onClick={() => {
                    setSelectedCategoryFilter("all");
                    setIsCategoryFilterOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs sm:text-sm font-medium transition-colors ${
                    selectedCategoryFilter === "all"
                      ? "bg-primary/10 text-primary font-bold"
                      : "hover:bg-surface-container"
                  }`}
                >
                  전체 일정 보기
                </button>
                {DEFAULT_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelectedCategoryFilter(c.id);
                      setIsCategoryFilterOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors ${
                      selectedCategoryFilter === c.id
                        ? "bg-primary/10 text-primary font-bold"
                        : "hover:bg-surface-container"
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center bg-surface-container-low rounded-md border border-outline-variant p-0.5 shrink-0 whitespace-nowrap">
            <button
              onClick={onPrevMonth}
              className="p-1 hover:bg-surface-container rounded transition-colors cursor-pointer text-on-surface shrink-0"
              title="이전 달"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={onNextMonth}
              className="p-1 hover:bg-surface-container rounded transition-colors cursor-pointer text-on-surface shrink-0"
              title="다음 달"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            onClick={onToday}
            className="px-3 py-1.5 bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant rounded-md font-medium transition-colors cursor-pointer text-sm shrink-0 whitespace-nowrap"
          >
            오늘
          </button>
        </div>

        <div className="text-center shrink-0 whitespace-nowrap">
          <h2 className="ui-section-title font-mono">
            {year}년 {month + 1}월
          </h2>
        </div>

        <div className="flex items-center bg-surface-container-low p-0.5 rounded-md border border-outline-variant self-start md:self-auto shrink-0 whitespace-nowrap overflow-x-auto no-scrollbar scrollbar-none">
          {(["month", "week", "day", "list"] as CalendarViewMode[]).map((mode) => {
            const labels: Record<CalendarViewMode, string> = {
              month: "월",
              week: "주",
              day: "일",
              list: "목록",
            };
            return (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded text-sm transition-colors cursor-pointer ${
                  viewMode === mode
                    ? "bg-surface-container text-on-surface font-semibold"
                    : "text-on-surface-variant hover:text-on-surface font-light"
                }`}
              >
                {labels[mode]}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
