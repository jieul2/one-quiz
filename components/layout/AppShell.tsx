"use client";

import React, { useState, useEffect, Suspense } from "react";
import { Sidebar, SidebarMode } from "./Sidebar";
import { FeedbackModal } from "@/components/feedback/FeedbackModal";
import { GlobalContextMenuHost } from "./GlobalContextMenuHost";
import { Menu, PanelLeft, PanelLeftOpen } from "lucide-react";

interface AppShellProps {
  children: React.ReactNode;
}

// 🌟 클라이언트 전역 캐시 및 하이드레이션 상태 관리
// 1) hasAppHydrated: 최초 SSR 하이드레이션 일치 검증 통과 여부
// 2) cachedSidebarMode: 페이지 간 이동(라우팅) 시 사이드바 모드가 "full"로 커졌다가 "icon"으로 줄어드는 깜빡임/시각적 지터 100% 방지
let hasAppHydrated = false;
let cachedSidebarMode: SidebarMode = "full";
if (typeof window !== "undefined") {
  try {
    const savedMode = localStorage.getItem("onequiz_sidebar_mode");
    if (savedMode === "hidden" || savedMode === "icon" || savedMode === "full") {
      cachedSidebarMode = savedMode;
    } else if (localStorage.getItem("onequiz_sidebar_collapsed") === "true") {
      cachedSidebarMode = "icon";
    }
  } catch {}
}

export function AppShell({ children }: AppShellProps) {
  // 1. 사이드바 반응형 상태 (3단계 모드: "hidden"(아예 없음) | "icon"(아이콘만) | "full"(아이콘+글씨))
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [navAlarmCount, setNavAlarmCount] = useState(0);

  useEffect(() => {
    const handleAlarmCount = (e: Event) => {
      const detail = (e as CustomEvent<{ total?: number }>).detail;
      if (typeof detail?.total === "number") {
        setNavAlarmCount(detail.total);
      }
    };
    window.addEventListener("onequiz:nav-alarm-count", handleAlarmCount);
    return () => {
      window.removeEventListener("onequiz:nav-alarm-count", handleAlarmCount);
    };
  }, []);

  // 최초 하이드레이션 시점(!hasAppHydrated)에는 SSR pre-render 결과("full")와 100% 일치시켜 Hydration Mismatch 방지
  // 이미 하이드레이션이 완료된 이후의 페이지 라우팅(CSR) 시점에는 cachedSidebarMode로 즉시 초기화하여 깜빡임/지터 방지
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(() => {
    if (!hasAppHydrated) {
      return "full";
    }
    return cachedSidebarMode;
  });

  // 최초 마운트·라우트 전환 직후에는 너비 애니메이션을 비활성화해 깜빡임/점프를 차단하고, 안정화 후 사용자 토글용 트랜지션 활성화
  const [enableTransitions, setEnableTransitions] = useState(false);

  // 초기 마운트 시 로컬스토리지 최신 설정 동기화
  useEffect(() => {
    hasAppHydrated = true;
    const syncTimer = setTimeout(() => {
      try {
        const savedMode = localStorage.getItem("onequiz_sidebar_mode");
        if (savedMode === "hidden" || savedMode === "icon" || savedMode === "full") {
          cachedSidebarMode = savedMode;
          setSidebarMode(savedMode);
          document.documentElement.dataset.sidebarMode = savedMode;
        } else if (localStorage.getItem("onequiz_sidebar_collapsed") === "true") {
          cachedSidebarMode = "icon";
          setSidebarMode("icon");
          document.documentElement.dataset.sidebarMode = "icon";
        }
      } catch {}
    }, 0);

    const transitionTimer = setTimeout(() => {
      setEnableTransitions(true);
    }, 80);
    return () => {
      clearTimeout(syncTimer);
      clearTimeout(transitionTimer);
    };
  }, []);

  // 🌟 전역 드래그 시작 시 기존 텍스트 선택(드래그) 영역 자동 해제 (잔상 방지)
  useEffect(() => {
    const handleGlobalDragStart = () => {
      if (typeof window !== "undefined") {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          sel.removeAllRanges();
        }
      }
    };

    window.addEventListener("dragstart", handleGlobalDragStart, { capture: true });
    return () => {
      window.removeEventListener("dragstart", handleGlobalDragStart, { capture: true });
    };
  }, []);

  // 🌟 화면 너비 반응형 자동 감지: 화면이 줄어들면(768px <= width < 1150px) 자동으로 아이콘 모드로 축소 반응
  const [isNarrowDesktop, setIsNarrowDesktop] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== "undefined") {
        const width = window.innerWidth;
        setIsNarrowDesktop(width >= 768 && width < 1150);
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 유효 사이드바 모드: 화면이 좁아질 때 full 모드라면 작업공간 확보를 위해 자동으로 컴팩트 아이콘 모드(72px)로 스마트 축소
  const effectiveSidebarMode: SidebarMode =
    isNarrowDesktop && sidebarMode === "full" ? "icon" : sidebarMode;

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.sidebarMode = effectiveSidebarMode;
    }
  }, [effectiveSidebarMode]);

  const handleChangeSidebarMode = (mode: SidebarMode) => {
    cachedSidebarMode = mode;
    setSidebarMode(mode);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.sidebarMode =
        isNarrowDesktop && mode === "full" ? "icon" : mode;
    }
    if (typeof window !== "undefined") {
      localStorage.setItem("onequiz_sidebar_mode", mode);
      localStorage.setItem("onequiz_sidebar_collapsed", String(mode === "icon"));
    }
  };

  const handleCycleSidebarMode = () => {
    setSidebarMode((prev) => {
      const next: SidebarMode =
        prev === "full" ? "icon" : prev === "icon" ? "hidden" : "full";
      cachedSidebarMode = next;
      if (typeof document !== "undefined") {
        document.documentElement.dataset.sidebarMode =
          isNarrowDesktop && next === "full" ? "icon" : next;
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("onequiz_sidebar_mode", next);
        localStorage.setItem("onequiz_sidebar_collapsed", String(next === "icon"));
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col font-sans transition-colors duration-200">
      {/* 1. 반응형 사이드바 (3단계: 완전 숨김 / 아이콘만 / 아이콘+글씨) */}
      <Suspense fallback={null}>
        <Sidebar
          mode={effectiveSidebarMode}
          onChangeMode={handleChangeSidebarMode}
          onCycleMode={handleCycleSidebarMode}
          isMobileOpen={isMobileNavOpen}
          onCloseMobile={() => setIsMobileNavOpen(false)}
          enableTransitions={enableTransitions}
        />
      </Suspense>

      {/* 2. 모바일 전용 하단 플로팅 메뉴 버튼 (헤더 제목 가림 원천 차단 & 한손 엄지 조작 편의성 극대화) */}
      {!isMobileNavOpen && (
        <div
          className="fixed left-4 z-40 md:hidden pointer-events-auto"
          style={{ bottom: "max(1.25rem, calc(env(safe-area-inset-bottom, 0px) + 0.75rem))" }}
        >
          <button
            onClick={() => setIsMobileNavOpen(true)}
            className="relative flex items-center gap-1.5 px-3.5 py-2.5 bg-surface-container-lowest/95 backdrop-blur-md border border-outline-variant rounded-xl shadow-md text-on-surface hover:text-primary active:scale-95 transition-all cursor-pointer"
            title="사이드바 메뉴 열기"
          >
            <Menu size={18} className="text-primary shrink-0" />
            <span className="text-xs font-bold text-on-surface">메뉴</span>
            {navAlarmCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error text-[10px] font-extrabold flex items-center justify-center leading-none tabular-nums">
                {navAlarmCount > 99 ? "99+" : navAlarmCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* 2-1. PC 데스크톱에서 사이드바가 아예 없을 때(hidden) 즉시 꺼낼 수 있는 플로팅 토글러 */}
      {effectiveSidebarMode === "hidden" && (
        <div className="fixed top-3.5 left-3.5 z-40 hidden md:flex items-center gap-1.5 bg-surface-container-lowest border border-outline-variant rounded-xl p-1 shadow-xs transition-colors hover:border-primary/50">
          <button
            onClick={() => handleChangeSidebarMode("icon")}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container text-xs font-medium cursor-pointer transition-colors"
            title="아이콘 모드로 사이드바 열기"
          >
            <PanelLeft size={15} className="text-primary" />
            <span className="text-xs">아이콘만</span>
          </button>
          <button
            onClick={() => handleChangeSidebarMode("full")}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container text-xs font-medium cursor-pointer transition-colors"
            title="전체 사이드바 펼치기 (아이콘+글씨)"
          >
            <PanelLeftOpen size={15} className="text-primary" />
            <span className="text-xs">전체 열기</span>
          </button>
          {navAlarmCount > 0 && (
            <button
              type="button"
              onClick={() => handleChangeSidebarMode("full")}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-error/10 text-error text-[11px] font-extrabold cursor-pointer tabular-nums"
              title={`미확인 알림 ${navAlarmCount}건 — 사이드바를 열어 확인하세요`}
            >
              <span>알림 {navAlarmCount > 99 ? "99+" : navAlarmCount}</span>
            </button>
          )}
        </div>
      )}

      {/* 3. 메인 컨텐츠 영역 (네브바 제외한 남은 공간을 100% 쾌적하게 활용하도록 유동적 레이아웃 적용) */}
      <div
        data-sidebar-content-offset="true"
        className={`min-h-screen ${enableTransitions ? "transition-[padding] duration-200" : ""} w-full ${
          /* 3단계 사이드바 반응형 오프셋 */
          effectiveSidebarMode === "hidden"
            ? "md:pl-0"
            : effectiveSidebarMode === "icon"
            ? "md:pl-[72px]"
            : "md:pl-60"
        }`}
      >
        <main className="p-3 sm:p-5 md:p-8 w-full flex flex-col gap-3.5 sm:gap-5 md:gap-6 transition-all duration-200">
          {children}
        </main>
      </div>

      {/* 4. 전역 플로팅 피드백 & 버그 제보 모달 */}
      <FeedbackModal />

      {/* 5. 사이트 전역 우클릭 빠른 실행 컨텍스트 메뉴 */}
      <GlobalContextMenuHost />
    </div>
  );
}
