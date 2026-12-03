"use client";

import React from "react";
import {
  CalendarEvent,
  CalendarViewMode,
  DayCellData,
  getEventColorStyles,
  getLocalDateKey,
} from "./calendarTypes";

interface CalendarAgendaViewsProps {
  viewMode: Exclude<CalendarViewMode, "month">;
  weekDays: DayCellData[];
  eventsByDate: Map<string, CalendarEvent[]>;
  filteredEvents: CalendarEvent[];
  todayKey: string;
  isDark: boolean;
  onSelectDayCell: (day: DayCellData, elem: HTMLElement) => void;
  onOpenCreateModal: (date?: Date) => void;
  onOpenEditModal: (event: CalendarEvent) => void;
  onContextMenuEvent: (e: React.MouseEvent, event: CalendarEvent) => void;
  onContextMenuDay: (e: React.MouseEvent, date: Date, dateKey: string) => void;
}

export function CalendarAgendaViews({
  viewMode,
  weekDays,
  eventsByDate,
  filteredEvents,
  todayKey,
  isDark,
  onSelectDayCell,
  onOpenCreateModal,
  onOpenEditModal,
  onContextMenuEvent,
  onContextMenuDay,
}: CalendarAgendaViewsProps) {
  if (viewMode === "week") {
    const days = ["월", "화", "수", "목", "금", "토", "일"];
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 space-y-3">
        <div className="text-xs text-on-surface-variant font-light">
          이번 주 핵심 일정 브리핑 ({weekDays[0] ? `${weekDays[0].dateKey} ~ ${weekDays[6].dateKey}` : ""})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const dayEvents = eventsByDate.get(day.dateKey) || [];
            const isToday = day.dateKey === todayKey;

            return (
              <div
                key={day.dateKey}
                onClick={(e) => onSelectDayCell(day, e.currentTarget)}
                onContextMenu={(e) => onContextMenuDay(e, day.date, day.dateKey)}
                className="bg-surface-container-low border border-outline-variant rounded-md p-2.5 min-h-[160px] flex flex-col justify-between cursor-pointer hover:border-primary/50 transition-colors"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-outline-variant text-xs">
                  <span className="font-semibold">{days[day.dayOfWeek]}</span>
                  <span className={`font-mono ${isToday ? "text-primary font-bold" : ""}`}>
                    {day.dayNumber}일
                  </span>
                </div>

                <div className="space-y-1 my-2 flex-1 overflow-y-auto">
                  {dayEvents.map((evt) => {
                    const styles = getEventColorStyles(evt.color, isDark);
                    return (
                      <div
                        key={evt._id || evt.title}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenEditModal(evt);
                        }}
                        onContextMenu={(e) => onContextMenuEvent(e, evt)}
                        className="px-2 py-1 rounded-md text-[11px] truncate border border-l-[3px] font-semibold transition-all hover:brightness-105 shadow-2xs"
                        style={{
                          backgroundColor: styles.bgRgba,
                          borderColor: styles.borderRgba,
                          borderLeftColor: styles.accentColor,
                          color: styles.textColor,
                        }}
                      >
                        {evt.title}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (viewMode === "day") {
    return (
      <div
        onContextMenu={(e) => onContextMenuDay(e, new Date(), todayKey)}
        className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-outline-variant pb-2">
          <h3 className="font-bold text-sm text-on-surface font-mono">
            {todayKey} 오늘의 일정
          </h3>
          <button
            onClick={() => onOpenCreateModal(new Date())}
            className="text-xs text-primary hover:underline font-medium cursor-pointer"
          >
            + 이 날에 추가
          </button>
        </div>

        <div className="space-y-2">
          {(eventsByDate.get(todayKey) || []).map((evt) => {
            const styles = getEventColorStyles(evt.color, isDark);
            return (
              <div
                key={evt._id || evt.title}
                onClick={() => onOpenEditModal(evt)}
                onContextMenu={(e) => onContextMenuEvent(e, evt)}
                style={{
                  backgroundColor: styles.bgRgba,
                  borderColor: styles.borderRgba,
                  color: styles.textColor,
                }}
                className="p-3 rounded-lg border flex items-center justify-between cursor-pointer hover:brightness-105 transition-colors shadow-2xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: styles.accentColor }}
                  />
                  <span className="font-semibold text-xs sm:text-sm">{evt.title}</span>
                </div>
                <span className="text-[11px] font-mono opacity-80">
                  {(getLocalDateKey(evt?.startDate) || "").slice(5)} ~{" "}
                  {(getLocalDateKey(evt?.endDate) || "").slice(5)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 space-y-2">
      <div className="text-xs text-on-surface-variant font-light pb-2 border-b border-outline-variant">
        전체 일정 목록 ({filteredEvents.length}개)
      </div>
      <div className="space-y-1.5">
        {filteredEvents.map((evt) => {
          const styles = getEventColorStyles(evt.color, isDark);
          return (
            <div
              key={evt._id || evt.title}
              onClick={() => onOpenEditModal(evt)}
              onContextMenu={(e) => onContextMenuEvent(e, evt)}
              className="flex items-center justify-between p-2.5 rounded-lg hover:bg-surface-container-low border border-outline-variant text-xs cursor-pointer transition-colors shadow-2xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                  style={{ backgroundColor: styles.accentColor }}
                />
                <span className="font-medium text-on-surface truncate">{evt.title}</span>
              </div>
              <span className="text-[11px] font-mono text-on-surface-variant shrink-0">
                {(getLocalDateKey(evt?.startDate) || "").slice(5)} ~{" "}
                {(getLocalDateKey(evt?.endDate) || "").slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
