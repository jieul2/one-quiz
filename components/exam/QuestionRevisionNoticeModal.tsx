"use client";

import React from "react";
import Link from "next/link";
import { FileEdit, X, CheckCircle2, Info, CalendarClock, Megaphone } from "lucide-react";
import { QuestionItem } from "@/lib/questionsClient";

interface QuestionRevisionNoticeModalProps {
  isOpen: boolean;
  questions: QuestionItem[];
  onConfirm: () => void;
}

/**
 * 응시하는 시험 세트에 최근 수정된 문항이 포함된 경우 1회성으로 수정 내용과 사유를 안내하는 모달
 */
export function QuestionRevisionNoticeModal({
  isOpen,
  questions,
  onConfirm,
}: QuestionRevisionNoticeModalProps) {
  if (!isOpen || questions.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* 헤더 */}
        <div className="px-5 py-4 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/25">
              <FileEdit size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="ui-section-title text-on-surface truncate">
                출제 문항 수정 안내 ({questions.length}문항)
              </h3>
              <p className="ui-caption text-on-surface-variant">
                이번 시험에 포함된 문제 중 최근 수정된 내역이 있어 1회 안내해 드립니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onConfirm}
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer shrink-0"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>

        {/* 수정 문항 리스트 */}
        <div className="p-5 overflow-y-auto space-y-3">
          <div className="flex items-start gap-2 rounded-xl bg-primary/8 border border-primary/20 px-3.5 py-2.5 ui-caption text-on-surface">
            <Info size={15} className="text-primary shrink-0 mt-0.5" />
            <span>
              더 정확한 학습을 위해 문항 오류·해설·정답 등이 수정되었습니다. 확인 후에는 같은
              수정 내역에 대해 다시 표시되지 않습니다.
            </span>
          </div>

          {questions.map((q) => {
            const rev = q.latestRevision;
            if (!rev) return null;
            const formattedDate = rev.updatedAt
              ? new Date(rev.updatedAt).toLocaleString("ko-KR", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "";
            const plainTitle = q.title.replace(/[#*`>_~\[\]()]/g, "").trim();
            const titleSnippet =
              plainTitle.length > 72 ? `${plainTitle.slice(0, 72)}...` : plainTitle;

            return (
              <div
                key={q._id}
                className="rounded-xl border border-outline-variant bg-surface-container-low p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary ui-badge font-bold">
                      {q.subject || "과목"}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-surface-container text-on-surface-variant ui-badge font-medium border border-outline-variant/60">
                      {q.examType} · #{q.questionNumber}번
                    </span>
                  </div>
                  {formattedDate && (
                    <span className="flex items-center gap-1 ui-badge text-on-surface-variant">
                      <CalendarClock size={12} />
                      <span>{formattedDate}</span>
                    </span>
                  )}
                </div>

                {titleSnippet && (
                  <p className="ui-caption text-on-surface-variant line-clamp-2">{titleSnippet}</p>
                )}

                <div className="rounded-lg bg-surface-container-lowest border border-outline-variant/70 p-3 space-y-1.5">
                  <div>
                    <span className="ui-badge font-bold text-amber-600 dark:text-amber-400">
                      수정 내용
                    </span>
                    <p className="ui-body text-on-surface font-semibold mt-0.5 whitespace-pre-wrap">
                      {rev.summary}
                    </p>
                  </div>
                  <div className="pt-1 border-t border-outline-variant/50">
                    <span className="ui-badge font-bold text-primary">수정 이유</span>
                    <p className="ui-caption text-on-surface-variant mt-0.5 whitespace-pre-wrap leading-relaxed">
                      {rev.reason}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 푸터 */}
        <div className="px-5 py-3.5 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/board?category=%EA%B3%B5%EC%A7%80"
            onClick={onConfirm}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high text-on-surface ui-caption font-semibold transition-colors"
          >
            <Megaphone size={14} className="text-primary" />
            <span>커뮤니티 수정 공지 보기</span>
          </Link>

          <button
            type="button"
            onClick={onConfirm}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:opacity-90 text-on-primary ui-button font-bold transition-opacity shadow-xs cursor-pointer"
          >
            <CheckCircle2 size={15} />
            <span>확인했습니다 (다시 보지 않기)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
