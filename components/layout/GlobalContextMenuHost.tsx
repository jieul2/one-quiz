"use client";

import { useEffect } from "react";

/**
 * 사이트 전역 우클릭 방지 호스트
 * - 각 도메인 객체(캘린더 띠/셀, 할일 카드, 백로그 카드, 캔버스, 마인드맵 등)가 자체 우클릭 메뉴를 처리하지 않은 빈 공간에서 브라우저 기본 우클릭 메뉴를 방지
 * - 입력창(<input>, <textarea>, <select>, contentEditable)이나 텍스트 드래그 선택 시에는 브라우저 기본 복사/붙여넣기 메뉴를 허용
 */
export function GlobalContextMenuHost() {
  useEffect(() => {
    const handleGlobalContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tagName = target.tagName;
        if (
          tagName === "INPUT" ||
          tagName === "TEXTAREA" ||
          tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest("[data-native-context='true']")
        ) {
          return;
        }
      }

      // 사용자가 텍스트를 드래그해 선택한 상태라면 기본 복사 메뉴 유지
      const selectionText = window.getSelection()?.toString().trim();
      if (selectionText) return;

      e.preventDefault();
    };

    window.addEventListener("contextmenu", handleGlobalContextMenu);
    return () => {
      window.removeEventListener("contextmenu", handleGlobalContextMenu);
    };
  }, []);

  return null;
}
