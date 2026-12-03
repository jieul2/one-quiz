"use client";

import { useState, useCallback } from "react";

export interface ContextMenuPoint<T = unknown> {
  x: number;
  y: number;
  data: T;
}

/**
 * 도메인별 객체/영역 우클릭 메뉴 상태 관리 훅
 */
export function useContextMenu<T = unknown>() {
  const [menuState, setMenuState] = useState<ContextMenuPoint<T> | null>(null);

  const openContextMenu = useCallback((e: React.MouseEvent, data: T) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuState({
      x: e.clientX,
      y: e.clientY,
      data,
    });
  }, []);

  const closeContextMenu = useCallback(() => {
    setMenuState(null);
  }, []);

  return {
    menuState,
    openContextMenu,
    closeContextMenu,
  };
}
