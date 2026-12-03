"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useMounted } from "@/lib/hooks/useMounted";
import {
  Trophy,
  CheckCircle,
  XCircle,
  RefreshCw,
  Settings2,
  Info,
  AlertCircle,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  X,
  ListOrdered,
  Maximize2,
  } from "lucide-react";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { useTheme } from "next-themes";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { MarkdownRenderer } from "@/components/common/MarkdownRenderer";
import {
  getQuestions,
  updateCachedQuestionHistory,
  invalidateQuestionsCache,
  QuestionItem as QuestionType,
} from "@/lib/questionsClient";
import { toast } from "@/lib/toast";
import { alertModal } from "@/lib/alert";
import { AppShell } from "@/components/layout/AppShell";
import { QuestionRevisionNoticeModal } from "@/components/exam/QuestionRevisionNoticeModal";

const getSecureRandomInt = (maxExclusive: number): number => {
  if (maxExclusive <= 1) return 0;
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    let rand = 0;
    do {
      window.crypto.getRandomValues(buf);
      rand = buf[0];
    } while (rand >= limit);
    return rand % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
};

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = getSecureRandomInt(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

interface ShuffledOptionItem {
  text: string;
  originalIndex: number;
}

/**
 * 보기 선지가 원문 순서 그대로 남거나 직전 풀이와 동일한 순서로 반복되지 않도록 충분히 셔플
 * - 4개 이상 선지에서는 최대 1개 위치만 기존 슬롯에 남도록(완전 동일/단순 2개 맞바꿈 배제) 보장하면서 슬롯 대칭성 유지
 */
const shuffleOptionsThoroughly = (
  items: ShuffledOptionItem[],
  lastOrderSignature?: string,
): ShuffledOptionItem[] => {
  if (items.length <= 1) return [...items];

  let candidate = shuffleArray(items);
  for (let attempt = 0; attempt < 16; attempt++) {
    candidate = shuffleArray(items);
    const signature = candidate.map((item) => item.originalIndex).join(",");
    const fixedCount = candidate.filter((item, idx) => item.originalIndex === idx + 1).length;
    const isIdentity = fixedCount === items.length;
    const isWeakMix = items.length >= 4 && fixedCount >= items.length - 1;
    const isRepeatedFromLast =
      Boolean(lastOrderSignature) && items.length >= 3 && signature === lastOrderSignature;

    if (!isIdentity && !isWeakMix && !isRepeatedFromLast) {
      return candidate;
    }
  }

  // 최후 수단: 원문과 동일한 순서라면 1칸 회전
  if (candidate.every((item, idx) => item.originalIndex === idx + 1)) {
    return [...candidate.slice(1), candidate[0]];
  }
  return candidate;
};

function ExamContent() {
  const searchParams = useSearchParams();
  const paramSubject = searchParams.get("subject") || "All";
  const paramExamType = searchParams.get("examType") || "All";
  const { data: session, status: sessionStatus } = useSession();

  const [rawQuestions, setRawQuestions] = useState<QuestionType[]>([]);
  const [displayQuestions, setDisplayQuestions] = useState<QuestionType[]>([]);

  // 사용자 답안 및 채점 결과
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [showExplanation, setShowExplanation] = useState<Record<string, boolean>>({});

  // 셔플된 보기 및 변환된 정답을 저장하는 매핑 상태
  const [shuffledOptionsMap, setShuffledOptionsMap] = useState<
    Record<
      string,
      {
        options: string[];
        newCorrectAnswer: string[] | string;
      }
    >
  >({});

  // 문제별 풀이 기록 툴팁 열림 상태 관리
  const [openHistoryId, setOpenHistoryId] = useState<string | null>(null);

  // 상단 컨트롤 바 설정 상태 (기본값: 20문제, 개인설정 연동)
  const [pendingCountMode, setPendingCountMode] = useState<"10" | "20" | "30" | "all">("20");
  const [pendingUnsolved, setPendingUnsolved] = useState(false);
  const [pendingSequential, setPendingSequential] = useState(false);

  // 실제 적용된 설정 상태 (기본값: 20문제)
  const [appliedCountMode, setAppliedCountMode] = useState<"10" | "20" | "30" | "all">("20");
  const [appliedUnsolved, setAppliedUnsolved] = useState(false);
  const [appliedSequential, setAppliedSequential] = useState(false);

  const [isSettingOpen, setIsSettingOpen] = useState(false);
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(true);
  // 화면이 줄어들었을 때(xl 미만) 문제번호 바로가기 팝업/바텀시트 상태
  const [isQuickNavModalOpen, setIsQuickNavModalOpen] = useState(false);
  // 최근 수정된 문항 1회성 안내 모달 상태 (계정별 DB 연동)
  const [revisionNoticeQuestions, setRevisionNoticeQuestions] = useState<QuestionType[]>([]);
  const [isRevisionNoticeOpen, setIsRevisionNoticeOpen] = useState(false);
  const [dbSeenRevisionKeys, setDbSeenRevisionKeys] = useState<string[] | null>(null);
  // 문제 이미지 확대 라이트박스 상태
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);
  const { theme } = useTheme();
  const mounted = useMounted();
  const mainScrollRef = useRef<HTMLDivElement>(null);

  // 불필요한 마킹 localStorage 키 정리
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const uEmail = session?.user?.email || "guest";
        localStorage.removeItem(`onequiz_exam_marked_${uEmail}`);
      } catch {
        // ignore
      }
    }
  }, [session?.user?.email]);

  // 개인설정(localStorage)에 저장된 사용자 기본 설정 동기화
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedCount = localStorage.getItem("onequiz_default_question_count") as
        | "10"
        | "20"
        | "30"
        | "all"
        | null;
      const savedUnsolved = localStorage.getItem("onequiz_default_unsolved_only") === "true";
      const savedSequential = localStorage.getItem("onequiz_default_sequential") === "true";

      const count =
        savedCount && ["10", "20", "30", "all"].includes(savedCount) ? savedCount : "20";
      setPendingCountMode(count);
      setAppliedCountMode(count);
      setPendingUnsolved(savedUnsolved);
      setAppliedUnsolved(savedUnsolved);
      setPendingSequential(savedSequential);
      setAppliedSequential(savedSequential);
    }
  }, []);

  // 변경사항 감지
  const hasSettingsChanged =
    pendingCountMode !== appliedCountMode ||
    pendingUnsolved !== appliedUnsolved ||
    pendingSequential !== appliedSequential;

  // 2. 필터링 및 문제 뽑기 함수
  const filterAndSelectQuestions = useCallback(
    (
      sourceQuestions: QuestionType[],
      countMode: "10" | "20" | "30" | "all",
      unsolvedOnly: boolean,
      sequential: boolean,
    ) => {
      let filtered = sourceQuestions.filter((q) => q.isActive !== false);

      // 과목 필터링
      if (paramSubject !== "All") {
        const subjects = paramSubject.split(",").map((s) => decodeURIComponent(s));
        filtered = filtered.filter((q) => subjects.includes(q.subject));
      }

      // 회차 필터링
      if (paramExamType !== "All") {
        const examTypes = paramExamType.split(",").map((t) => decodeURIComponent(t));
        filtered = filtered.filter((q) => examTypes.includes(q.examType));
      }

      // 안 푼 문제만 보기 (풀이 이력이 전혀 없는 문항만 필터링)
      if (unsolvedOnly) {
        filtered = filtered.filter((q) => !q.history || q.history.length === 0);
      }

      // 순서 정렬 및 세션 중복 방지 문제 뽑기
      if (sequential) {
        filtered.sort((a, b) => (a.questionNumber || 0) - (b.questionNumber || 0));
        if (countMode !== "all") {
          const limit = parseInt(countMode, 10);
          filtered = filtered.slice(0, limit);
        }
      } else if (countMode !== "all") {
        const limit = parseInt(countMode, 10);
        const recentStorageKey = `onequiz_exam_recent_${encodeURIComponent(paramSubject)}_${encodeURIComponent(paramExamType)}`;
        let recentIds: string[] = [];
        try {
          const rawRecent = sessionStorage.getItem(recentStorageKey);
          const parsedRecent = rawRecent ? JSON.parse(rawRecent) : [];
          if (Array.isArray(parsedRecent)) recentIds = parsedRecent;
        } catch {
          recentIds = [];
        }

        const recentSet = new Set(recentIds);
        const freshPool = shuffleArray(filtered.filter((q) => !recentSet.has(q._id)));
        const seenPool = shuffleArray(filtered.filter((q) => recentSet.has(q._id)));

        const picked = [...freshPool, ...seenPool].slice(0, limit);
        const pickedIds = picked.map((q) => q._id);

        try {
          // 아직 안 뽑힌 문항 풀을 소진했으면 새 사이클로 회전, 아니면 누적
          const nextRecent =
            freshPool.length <= limit
              ? pickedIds
              : Array.from(new Set([...recentIds, ...pickedIds]));
          sessionStorage.setItem(recentStorageKey, JSON.stringify(nextRecent));
        } catch {
          // ignore sessionStorage error
        }

        filtered = picked;
      } else {
        filtered = shuffleArray(filtered);
      }

      setDisplayQuestions(filtered);

      // 보기 무작위 셔플 생성 (직전 보기 순서 기억 및 완전 셔플 보장)
      const optOrdersKey = "onequiz_exam_opt_orders";
      let savedOptOrders: Record<string, string> = {};
      try {
        const rawOrders = sessionStorage.getItem(optOrdersKey);
        const parsedOrders = rawOrders ? JSON.parse(rawOrders) : {};
        if (parsedOrders && typeof parsedOrders === "object") {
          savedOptOrders = parsedOrders;
        }
      } catch {
        savedOptOrders = {};
      }
      const nextOptOrders: Record<string, string> = { ...savedOptOrders };

      const newShuffleMap: Record<
        string,
        {
          options: string[];
          newCorrectAnswer: string[] | string;
        }
      > = {};

      filtered.forEach((q) => {
        if (q.options && q.options.length > 0 && q.options[0] !== "") {
          const originalWithIndex = q.options.map((opt, idx) => ({
            text: opt,
            originalIndex: idx + 1,
          }));

          const shuffled = sequential
            ? [...originalWithIndex]
            : shuffleOptionsThoroughly(originalWithIndex, savedOptOrders[q._id]);

          if (!sequential) {
            nextOptOrders[q._id] = shuffled.map((item) => item.originalIndex).join(",");
          }

          const newOptions = shuffled.map((item) => item.text);

          let newCorrect: string[] | string;
          if (Array.isArray(q.correctAnswer)) {
            newCorrect = q.correctAnswer.map((ans) => {
              const numAns = parseInt(ans, 10);
              const foundIdx = shuffled.findIndex((item) => item.originalIndex === numAns);
              return foundIdx !== -1 ? String(foundIdx + 1) : ans;
            });
          } else {
            const numAns = parseInt(q.correctAnswer, 10);
            const foundIdx = shuffled.findIndex((item) => item.originalIndex === numAns);
            newCorrect = foundIdx !== -1 ? String(foundIdx + 1) : q.correctAnswer;
          }

          newShuffleMap[q._id] = {
            options: newOptions,
            newCorrectAnswer: newCorrect,
          };
        }
      });

      if (!sequential) {
        try {
          sessionStorage.setItem(optOrdersKey, JSON.stringify(nextOptOrders));
        } catch {
          // ignore
        }
      }

      setShuffledOptionsMap(newShuffleMap);
      setUserAnswers({});
      setResults({});
      setShowExplanation({});
    },
    [paramSubject, paramExamType],
  );

  const userEmail = session?.user?.email;

  // 1. 문제 리스트 로드 (사용자 계정 상태에 따라 캐시 무효화 및 유저별 독립 풀이 이력 로드)
  useEffect(() => {
    let ignore = false;
    async function loadData() {
      try {
        invalidateQuestionsCache();
        const data = await getQuestions(true);
        if (!ignore) {
          setRawQuestions(data);
          filterAndSelectQuestions(data, appliedCountMode, appliedUnsolved, appliedSequential);
        }
      } catch (e) {
        console.error(e);
      }
    }
    loadData();
    return () => {
      ignore = true;
    };
  }, [filterAndSelectQuestions, appliedCountMode, appliedUnsolved, appliedSequential, userEmail]);

  // 1-2. 출제 문항 중 미확인 수정 내역이 있는 문항 계정별(DB + 로컬) 1회성 안내 감지
  const getRevisionStorageKey = useCallback(
    () => `onequiz_seen_question_revisions_${userEmail || "guest"}`,
    [userEmail],
  );

  // 로그인 계정의 확인済み 수정 이력 DB 조회 (다른 PC/브라우저에서 접속해도 1회성 유지)
  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (sessionStatus !== "authenticated" || !userEmail) {
      const t = setTimeout(() => setDbSeenRevisionKeys([]), 0);
      return () => clearTimeout(t);
    }

    let ignore = false;
    fetch("/api/questions/revisions/seen", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { seenKeys: [] }))
      .then((data) => {
        if (!ignore) {
          setDbSeenRevisionKeys(Array.isArray(data?.seenKeys) ? data.seenKeys : []);
        }
      })
      .catch(() => {
        if (!ignore) setDbSeenRevisionKeys([]);
      });

    return () => {
      ignore = true;
    };
  }, [sessionStatus, userEmail]);

  useEffect(() => {
    if (
      sessionStatus === "loading" ||
      dbSeenRevisionKeys === null ||
      displayQuestions.length === 0 ||
      isRevisionNoticeOpen
    ) {
      return;
    }
    const timer = setTimeout(() => {
      try {
        const rawSeen = localStorage.getItem(getRevisionStorageKey());
        const parsedSeen = rawSeen ? JSON.parse(rawSeen) : [];
        const seenSet = new Set<string>([
          ...(Array.isArray(parsedSeen) ? parsedSeen : []),
          ...dbSeenRevisionKeys,
        ]);

        const unseenRevised = displayQuestions.filter((q) => {
          if (!q.latestRevision) return false;
          const hasText = Boolean(
            q.latestRevision.summary?.trim() || q.latestRevision.reason?.trim(),
          );
          if (!hasText || !q.latestRevision.updatedAt) return false;
          const fp = `${q._id}::${new Date(q.latestRevision.updatedAt).toISOString()}`;
          return !seenSet.has(fp);
        });

        if (unseenRevised.length > 0) {
          setRevisionNoticeQuestions(unseenRevised);
          setIsRevisionNoticeOpen(true);
        }
      } catch {
        // ignore storage errors
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [displayQuestions, sessionStatus, dbSeenRevisionKeys, getRevisionStorageKey, isRevisionNoticeOpen]);

  const handleConfirmRevisionNotice = () => {
    const newlyConfirmedKeys = revisionNoticeQuestions
      .filter((q) => q.latestRevision?.updatedAt)
      .map((q) => `${q._id}::${new Date(q.latestRevision!.updatedAt).toISOString()}`);

    try {
      const storageKey = getRevisionStorageKey();
      const rawSeen = localStorage.getItem(storageKey);
      const parsedSeen = rawSeen ? JSON.parse(rawSeen) : [];
      const seenSet = new Set<string>([
        ...(Array.isArray(parsedSeen) ? parsedSeen : []),
        ...newlyConfirmedKeys,
      ]);
      localStorage.setItem(storageKey, JSON.stringify(Array.from(seenSet)));
    } catch {
      // ignore
    }

    if (newlyConfirmedKeys.length > 0) {
      setDbSeenRevisionKeys((prev) =>
        Array.from(new Set([...(prev || []), ...newlyConfirmedKeys])),
      );
      if (sessionStatus === "authenticated" && userEmail) {
        fetch("/api/questions/revisions/seen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keys: newlyConfirmedKeys }),
        }).catch(() => {});
      }
    }

    setIsRevisionNoticeOpen(false);
    setRevisionNoticeQuestions([]);
  };

  const handleApplyNewSet = () => {
    setAppliedCountMode(pendingCountMode);
    setAppliedUnsolved(pendingUnsolved);
    setAppliedSequential(pendingSequential);
    filterAndSelectQuestions(rawQuestions, pendingCountMode, pendingUnsolved, pendingSequential);
    setIsSettingOpen(false);
  };

  const handleOptionSelect = (qId: string, optionNumber: string) => {
    setUserAnswers((prev) => ({ ...prev, [qId]: optionNumber }));
  };

  // 보기 번호(또는 옵션) 더블클릭 시: 해당 번호 선택과 동시에 즉시 정답 확인(채점 및 기록 저장) 수행
  const handleOptionDoubleClick = async (
    qId: string,
    question: QuestionType,
    optionNumber: string
  ) => {
    if (results[qId] !== undefined) return;
    await handleSubmit(qId, question, optionNumber);
  };

  const handleTextChange = (qId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    setUserAnswers((prev) => ({ ...prev, [qId]: e.target.value }));
  };

  const handleSubmit = async (
    qId: string,
    question: QuestionType,
    explicitAnswer?: string
  ) => {
    const targetAnswer = explicitAnswer !== undefined ? explicitAnswer : userAnswers[qId];
    const rawAnswer = targetAnswer?.trim() || "";
    const userAnswer = rawAnswer.toLowerCase();
    if (!userAnswer) return;

    if (explicitAnswer !== undefined) {
      setUserAnswers((prev) => ({ ...prev, [qId]: explicitAnswer }));
    }

    const activeCorrectAnswer =
      shuffledOptionsMap[qId]?.newCorrectAnswer ?? question.correctAnswer;

    let isCorrect = false;
    if (Array.isArray(activeCorrectAnswer)) {
      isCorrect = activeCorrectAnswer.some((ans) => ans.trim().toLowerCase() === userAnswer);
    } else {
      isCorrect = String(activeCorrectAnswer).trim().toLowerCase() === userAnswer;
    }

    setResults((prev) => ({ ...prev, [qId]: isCorrect }));
    setShowExplanation((prev) => ({ ...prev, [qId]: true }));

    // 캐시, 현재 화면 상태 및 DB 업데이트 (유저별 독립 이력 즉시 반영)
    const newAttempt = { isCorrect, timestamp: new Date().toISOString() };
    const updatedHistory = [...(question.history || []), newAttempt];
    updateCachedQuestionHistory(qId, updatedHistory);
    setRawQuestions((prev) =>
      prev.map((qItem) => (qItem._id === qId ? { ...qItem, history: updatedHistory } : qItem)),
    );
    setDisplayQuestions((prev) =>
      prev.map((qItem) => (qItem._id === qId ? { ...qItem, history: updatedHistory } : qItem)),
    );

    try {
      const res = await fetch(`/api/questions/${qId}/history`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCorrect, userAnswer: rawAnswer }),
      });
      if (res.status === 401) {
        toast.info("로그인하면 문제 풀이 기록과 정답률이 나만의 계정에 안전하게 저장됩니다.");
      } else if (res.ok) {
        const resData = await res.json();
        if (Array.isArray(resData.history)) {
          updateCachedQuestionHistory(qId, resData.history);
          setRawQuestions((prev) =>
            prev.map((qItem) =>
              qItem._id === qId ? { ...qItem, history: resData.history } : qItem,
            ),
          );
          setDisplayQuestions((prev) =>
            prev.map((qItem) =>
              qItem._id === qId ? { ...qItem, history: resData.history } : qItem,
            ),
          );
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const scrollToQuestion = (qId: string) => {
    const el = document.getElementById(`question-${qId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const correctCount = displayQuestions.filter((q) => results[q._id]).length;
  const answeredCount = displayQuestions.filter((q) => results[q._id] !== undefined).length;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  if (!mounted) return null;

  return (
    <div className="w-full flex flex-col xl:flex-row gap-5 text-on-surface items-start relative">
      {/* 메인 문제 풀이 영역 */}
      <main ref={mainScrollRef} className="flex-1 min-w-0 space-y-5 w-full">
        {/* 상단 통합 컨트롤 툴바 (라운딩 박스 없이 플랫 헤더) */}
        <div className="pb-3 border-b border-outline-variant space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-on-surface truncate">
              <span className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight mr-1">
                기출 풀이
              </span>
              <span className="px-2.5 py-0.5 bg-surface-container rounded-full font-medium text-xs text-on-surface">
                {paramSubject}
              </span>
              <span className="px-2.5 py-0.5 bg-secondary/10 rounded-full font-medium text-xs text-secondary">
                {paramExamType}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* 1) 화면이 클 때(xl 이상): 우측 사이드 패널 열기/닫기 토글 버튼 */}
              <button
                type="button"
                onClick={() => setIsSidePanelOpen(!isSidePanelOpen)}
                className={`hidden xl:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border font-medium transition-colors cursor-pointer ${
                  isSidePanelOpen
                    ? "bg-primary text-on-primary border-primary shadow-xs font-semibold"
                    : "bg-surface-container-low text-on-surface hover:bg-surface-container border-outline-variant"
                }`}
                title="실시간 현황 & 바로가기 패널 열기/닫기"
              >
                <Trophy size={13} />
                <span>정답률 {accuracy}%</span>
                {isSidePanelOpen ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
              </button>

              {/* 2) 화면이 줄어들었을 때(xl 미만): 문제번호 바로가기 팝업 버튼 */}
              <button
                type="button"
                onClick={() => setIsQuickNavModalOpen(true)}
                className="xl:hidden flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-primary/40 bg-primary/10 text-primary font-bold transition-colors cursor-pointer hover:bg-primary/20 shadow-xs"
                title="문제 번호 바로가기 및 실시간 정답률 확인"
              >
                <ListOrdered size={13} />
                <span>문제 번호</span>
                <span className="px-1.5 py-0.2 rounded bg-primary text-on-primary text-[10px] font-mono">
                  {accuracy}%
                </span>
              </button>

              <button
                onClick={() => setIsSettingOpen(!isSettingOpen)}
                className="lg:hidden flex items-center gap-1.5 text-xs bg-surface-container-low px-3 py-1.5 rounded-md border border-outline-variant text-on-surface shrink-0 cursor-pointer"
              >
                <Settings2 size={13} /> 설정변경
              </button>
            </div>
          </div>

          {/* 세부 필터 및 다시 뽑기 툴바 */}
          <div
            className={`flex-wrap lg:flex-row gap-2.5 items-center w-full pt-1.5 ${
              isSettingOpen ? "flex" : "hidden lg:flex"
            }`}
          >
            <select
              value={pendingCountMode}
              onChange={(e) => setPendingCountMode(e.target.value as "10" | "20" | "30" | "all")}
              className="bg-surface-container-low border border-outline-variant rounded-md px-3 py-1.5 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer font-medium"
            >
              <option value="10">10문제</option>
              <option value="20">20문제</option>
              <option value="30">30문제</option>
              <option value="all">전체 문제</option>
            </select>

            <label
              className="flex items-center gap-2 cursor-pointer bg-surface-container-low border border-outline-variant px-3 py-1.5 rounded-md text-xs sm:text-sm text-on-surface select-none font-medium"
              title="아직 한 번도 풀지 않은 문제만 필터링합니다"
            >
              <input
                type="checkbox"
                checked={pendingUnsolved}
                onChange={(e) => setPendingUnsolved(e.target.checked)}
                className="accent-primary w-3.5 h-3.5 cursor-pointer"
              />
              <span>안 푼 문제만 보기</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer bg-surface-container-low border border-outline-variant px-3 py-1.5 rounded-md text-xs sm:text-sm text-on-surface select-none font-medium">
              <input
                type="checkbox"
                checked={pendingSequential}
                onChange={(e) => setPendingSequential(e.target.checked)}
                className="accent-primary w-3.5 h-3.5 cursor-pointer"
              />
              <span>순차적 보기 (번호순)</span>
            </label>

            <button
              onClick={handleApplyNewSet}
              className="w-full sm:w-auto sm:ml-auto justify-center flex items-center gap-1.5 bg-primary hover:opacity-90 text-on-primary font-medium rounded-md px-3.5 py-1.5 text-xs sm:text-sm transition-all cursor-pointer"
            >
              <RefreshCw size={13} /> <span>새로 뽑기</span>
            </button>
          </div>

          {hasSettingsChanged && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/30 text-primary px-3 py-1.5 rounded-xl text-xs">
              <AlertCircle size={14} className="shrink-0" />
              <span>
                설정이 변경되었습니다. 적용하려면 <strong>[새로 뽑기]</strong> 버튼을 눌러주세요!
              </span>
            </div>
          )}
        </div>

        {/* 문제 카드 목록 */}
        <div className="space-y-6 pb-20">
          {displayQuestions.length === 0 ? (
            <div className="text-center py-20 bg-surface-container-lowest border border-outline-variant rounded-2xl p-8 text-on-surface-variant text-sm">
              해당 조건에 맞는 문제가 없습니다. 이전 단계에서 과목과 회차를 다시 선택해주세요.
            </div>
          ) : (
            displayQuestions.map((q, idx) => {
              const isSubmitted = results[q._id] !== undefined;

              const currentOptions = shuffledOptionsMap[q._id]?.options || q.options;
              const activeCorrectAnswer: string[] | string =
                shuffledOptionsMap[q._id]?.newCorrectAnswer ?? q.correctAnswer;

              const isMultipleChoice =
                q.questionType === "multiple-choice" ||
                (Array.isArray(currentOptions) &&
                  currentOptions.length > 0 &&
                  currentOptions[0] !== "");

              const attemptCount = q.history?.length || 0;
              const correctCount = q.history?.filter((h) => h.isCorrect).length || 0;
              const isHistoryOpen = openHistoryId === q._id;

              return (
                <div
                  key={q._id}
                  id={`question-${q._id}`}
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant overflow-hidden shadow-xs"
                >
                  {/* 카드 상단 배지 헤더 */}
                  <div className="bg-surface-container-low px-3.5 sm:px-5 py-2.5 sm:py-3 text-on-surface text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 border-b border-outline-variant flex-wrap">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 break-words min-w-0">
                      <span className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0">
                        기출
                      </span>
                      <span className="font-bold text-on-surface truncate">{q.examType}</span>
                      <span className="opacity-30 hidden sm:inline">•</span>
                      <span className="text-on-surface-variant font-medium truncate">
                        {q.subject}
                      </span>
                    </div>

                    <div className="relative shrink-0">
                      <button
                        onClick={() => setOpenHistoryId(isHistoryOpen ? null : q._id)}
                        className="flex items-center gap-1.5 text-on-surface-variant text-[11px] sm:text-xs bg-surface-container-lowest px-2.5 sm:px-3 py-1 rounded-xl shadow-2xs border border-outline-variant cursor-pointer font-bold transition-colors hover:text-on-surface"
                      >
                        <span>
                          Q. {idx + 1} / {displayQuestions.length}
                        </span>
                        <Info size={13} className="text-primary" />
                      </button>

                      <div
                        className={`absolute right-0 top-full mt-2 w-52 bg-surface-container-lowest text-on-surface text-xs rounded-xl p-3.5 transition-all z-50 shadow-xl border border-outline-variant ${
                          isHistoryOpen
                            ? "opacity-100 visible"
                            : "opacity-0 invisible sm:group-hover:opacity-100 sm:group-hover:visible"
                        }`}
                      >
                        <div className="font-bold mb-2 border-b border-outline-variant pb-1.5 flex justify-between items-center text-primary">
                          <span>나의 풀이 기록</span>
                          <span>({attemptCount}회)</span>
                        </div>
                        <div className="flex justify-between mb-1">
                          <span className="text-on-surface-variant">누적 정답:</span>{" "}
                          <span className="text-emerald-500 font-bold">{correctCount}회</span>
                        </div>
                        <div className="flex justify-between mb-2">
                          <span className="text-on-surface-variant">누적 오답:</span>{" "}
                          <span className="text-red-600 dark:text-red-400 font-bold">
                            {attemptCount - correctCount}회
                          </span>
                        </div>

                        {q.history && q.history.length > 0 ? (
                          <div className="space-y-1 mt-2 border-t border-outline-variant pt-2 max-h-32 overflow-y-auto scrollbar-thin">
                            {q.history.map((h, i) => (
                              <div
                                key={i}
                                className="flex justify-between text-[11px] text-on-surface-variant"
                              >
                                <span>{i + 1}회차:</span>
                                <span
                                  className={
                                    h.isCorrect
                                      ? "text-emerald-500 font-bold"
                                      : "text-red-600 dark:text-red-400 font-bold"
                                  }
                                >
                                  {h.isCorrect ? "정답" : "오답"}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] text-on-surface-variant italic text-center mt-1">
                            아직 풀이 기록이 없습니다.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 본문 문제 영역 */}
                  <div className="p-5 sm:p-6 md:p-8">
                    <div className="flex gap-3 sm:gap-4 mb-4 sm:mb-6 items-start">
                      <span
                        onDoubleClick={(e) => {
                          e.preventDefault();
                          if (!isSubmitted) {
                            if (userAnswers[q._id] && userAnswers[q._id].trim() !== "") {
                              handleSubmit(q._id, q);
                            } else {
                              toast.info("먼저 보기를 선택해주세요.");
                            }
                          }
                        }}
                        title={
                          !isSubmitted
                            ? userAnswers[q._id]
                              ? "더블클릭: 즉시 정답 확인"
                              : "더블클릭으로 정답 확인 (보기를 먼저 선택해주세요)"
                            : "문제 번호"
                        }
                        className="font-black text-xl sm:text-2xl text-primary shrink-0 select-none cursor-pointer"
                      >
                        {q.questionNumber || idx + 1}.
                      </span>
                      <div className="text-base sm:text-lg font-bold text-on-surface leading-relaxed prose dark:prose-invert max-w-none flex-1">
                        <MarkdownRenderer content={q.title} currentTheme={theme} />
                      </div>
                    </div>

                    {q.codeSnippet && (
                      <div className="bg-surface-container-low rounded-xl border border-outline-variant overflow-hidden mb-6 sm:mb-8 ml-0 sm:ml-10 shadow-inner p-4 prose dark:prose-invert max-w-none">
                        <MarkdownRenderer content={q.codeSnippet} currentTheme={theme} />
                      </div>
                    )}

                    {q.imageUrl && (
                      <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-outline-variant bg-surface-container-low mb-6 sm:mb-8 shadow-xs group">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.imageUrl}
                          alt={`${q.subject || "문항"} #${q.questionNumber || idx + 1} 첨부 이미지`}
                          onClick={() => setZoomedImageUrl(q.imageUrl || null)}
                          className="w-full h-full object-cover cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.01]"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomedImageUrl(q.imageUrl || null)}
                          className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/65 hover:bg-black/80 text-white text-[11px] font-semibold backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
                          title="이미지 크게 보기"
                        >
                          <Maximize2 size={12} />
                          <span>원본 보기</span>
                        </button>
                      </div>
                    )}

                    <div className="ml-0 sm:ml-10">
                      {isMultipleChoice ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
                          {currentOptions?.map((option, oIdx) => {
                            const optionNum = String(oIdx + 1);
                            const isSelected = userAnswers[q._id] === optionNum;

                            let buttonClass =
                              "bg-surface-container-low border-outline-variant hover:bg-surface-container text-on-surface";
                            if (isSelected)
                              buttonClass =
                                "bg-primary/10 border-primary text-primary shadow-xs ring-1 ring-primary";

                            if (isSubmitted) {
                              const isOptCorrect = Array.isArray(activeCorrectAnswer)
                                ? activeCorrectAnswer.includes(optionNum)
                                : activeCorrectAnswer === optionNum;

                              if (isOptCorrect)
                                buttonClass =
                                  "bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500 z-10";
                              else if (isSelected && !isOptCorrect)
                                buttonClass =
                                  "bg-red-500/15 border-red-500 text-red-600 dark:text-red-400 ring-1 ring-red-500";
                              else
                                buttonClass =
                                  "bg-surface-container-low border-outline-variant text-on-surface-variant opacity-50 cursor-not-allowed";
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => !isSubmitted && handleOptionSelect(q._id, optionNum)}
                                onDoubleClick={(e) => {
                                  e.preventDefault();
                                  if (!isSubmitted) {
                                    handleOptionDoubleClick(q._id, q, optionNum);
                                  }
                                }}
                                disabled={isSubmitted}
                                title={!isSubmitted ? "클릭: 보기 선택 | 더블클릭: 즉시 정답 확인" : undefined}
                                className={`w-full text-left p-3.5 sm:p-4 rounded-xl border transition-all flex items-center gap-3 sm:gap-4 ${buttonClass} cursor-pointer select-none`}
                              >
                                <span
                                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold shrink-0 shadow-xs ${
                                    isSubmitted &&
                                    (Array.isArray(activeCorrectAnswer)
                                      ? activeCorrectAnswer.includes(optionNum)
                                      : activeCorrectAnswer === optionNum)
                                      ? "bg-emerald-500 text-white"
                                      : isSubmitted && isSelected
                                        ? "bg-red-500 text-white"
                                        : isSelected
                                          ? "bg-primary text-on-primary"
                                          : "bg-surface-container text-on-surface-variant border border-outline-variant"
                                  }`}
                                >
                                  {optionNum}
                                </span>
                                <span className="text-sm font-medium leading-snug break-keep min-w-0 flex-1">
                                  {option}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-2 sm:mt-4">
                          <input
                            type="text"
                            value={userAnswers[q._id] || ""}
                            onChange={(e) => handleTextChange(q._id, e)}
                            disabled={isSubmitted}
                            onKeyDown={(e) => { if (e.key === "Enter" && !isSubmitted && userAnswers[q._id]?.trim()) { handleSubmit(q._id, q); } }} placeholder="주관식 정답을 입력하세요 (Enter: 정답 확인)"
                            className={`w-full max-w-md bg-surface-container-low border rounded-xl px-4 py-3 sm:py-3.5 text-sm sm:text-base text-on-surface focus:outline-none focus:border-primary disabled:opacity-80 transition-colors ${
                              isSubmitted
                                ? results[q._id]
                                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold"
                                  : "border-red-500 bg-red-500/10 text-red-600 dark:text-red-400 font-semibold"
                                : "border-outline-variant"
                            }`}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 정답 제출 및 해설 영역 */}
                  <div className="bg-surface-container-low p-4 sm:p-5 border-t border-outline-variant">
                    {!isSubmitted ? (
                      <div className="flex justify-end">
                        <button
                          onClick={() => handleSubmit(q._id, q)}
                          disabled={!userAnswers[q._id] || userAnswers[q._id].trim() === ""}
                          className="w-full sm:w-auto bg-primary hover:opacity-90 disabled:opacity-30 text-on-primary font-bold py-3 sm:py-2.5 px-6 sm:px-8 rounded-xl transition-all shadow-xs text-sm cursor-pointer"
                        >
                          정답 확인
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div
                          className={`p-3.5 sm:p-4 rounded-xl flex items-center gap-2 sm:gap-3 font-bold text-sm sm:text-base shadow-xs ${
                            results[q._id]
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                              : "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20"
                          }`}
                        >
                          {results[q._id] ? (
                            <CheckCircle size={20} className="shrink-0 text-emerald-500" />
                          ) : (
                            <XCircle size={20} className="shrink-0 text-red-500" />
                          )}
                          <span>{results[q._id] ? "정답입니다!" : "오답입니다."}</span>
                        </div>

                        {showExplanation[q._id] && (
                          <div className="p-4 sm:p-5 bg-surface-container-lowest rounded-xl border border-outline-variant shadow-xs space-y-3">
                            <div className="text-sm sm:text-base font-bold text-primary mb-2 sm:mb-3">
                              정답:{" "}
                              {Array.isArray(activeCorrectAnswer)
                                ? activeCorrectAnswer.join(", ")
                                : activeCorrectAnswer}
                            </div>
                            {q.explanation ? (
                              <div className="text-on-surface text-xs sm:text-sm leading-relaxed bg-surface-container-low p-3 sm:p-4 rounded-xl border border-outline-variant prose dark:prose-invert max-w-none">
                                <span className="font-bold text-on-surface-variant block mb-1 sm:mb-2">
                                  해설
                                </span>
                                <MarkdownRenderer content={q.explanation} currentTheme={theme} />
                              </div>
                            ) : (
                              <div className="text-on-surface-variant text-xs sm:text-sm italic">
                                등록된 해설이 없습니다.
                              </div>
                            )}

                            <div className="flex justify-end pt-2 border-t border-outline-variant">
                              <button
                                onClick={async () => {
                                  const reason = prompt(
                                    "어떤 부분이 잘못되었나요? (예: 정답이 틀렸어요, 오탈자가 있어요)",
                                  );
                                  if (!reason) return;
                                  try {
                                    const res = await fetch("/api/admin/reports", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        questionId: q._id,
                                        subject: q.subject,
                                        examType: q.examType,
                                        questionNumber: q.questionNumber,
                                        questionText: q.title,
                                        userEmail: session?.user?.email || "anonymous",
                                        reportReason: reason,
                                      }),
                                    });
                                    if (res.ok) {
                                      alertModal.success(
                                        "관리자에게 문제 오류 신고가 접수되었습니다. 검토 후 신속히 반영하겠습니다!",
                                        "신고 접수 완료",
                                      );
                                    } else {
                                      alertModal.error("신고 접수 중 오류가 발생했습니다.");
                                    }
                                  } catch (e) {
                                    console.error(e);
                                    alertModal.error("서버 통신 중 오류가 발생했습니다.");
                                  }
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-destructive/10 hover:bg-destructive/20 text-destructive text-xs font-bold rounded-lg transition-colors cursor-pointer"
                              >
                                <AlertCircle size={14} /> 문제 오류 신고하기
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>

      {/* 우측 사이드 패널: 실시간 정답률 & 문제 바로가기 (xl 이상 대화면에서만 고정 사이드바로 노출) */}
      {isSidePanelOpen && (
        <aside className="hidden xl:flex xl:w-72 bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xs p-4 sm:p-5 flex-col gap-4 shrink-0 sticky top-6">
          {/* 상단 성적 위젯 */}
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-on-surface">
                <Trophy size={16} className="text-primary" />
                <span>실시간 정답률</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black text-primary font-mono">{accuracy}%</span>
                <button
                  type="button"
                  onClick={() => setIsSidePanelOpen(false)}
                  className="p-1 rounded-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
                  title="패널 닫기"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* 프로그레스 바 */}
            <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300 rounded-full"
                style={{ width: `${accuracy}%` }}
              />
            </div>

            <div className="flex justify-between items-center text-[11px] text-on-surface-variant font-medium pt-1">
              <span>
                푼 문제: {answeredCount} / {displayQuestions.length}
              </span>
              <span className="font-bold text-primary">{correctCount}개 정답</span>
            </div>
          </div>

          {/* 문제 바로가기 번호 그리드 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-on-surface-variant px-1">
              <span>문제 번호 바로가기</span>
              <span className="text-[11px] font-mono">총 {displayQuestions.length}문항</span>
            </div>

            <ScrollArea orientation="vertical" maxHeight="320px" className="pr-1">
              <ul className="grid grid-cols-5 gap-1.5">
                {displayQuestions.map((q, idx) => {
                  const isSubmitted = results[q._id] !== undefined;
                  const isCorrect = results[q._id];
                  let btnClass =
                    "bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant";
                  if (isSubmitted) {
                    btnClass = isCorrect
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-extrabold"
                      : "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30 font-extrabold ring-1 ring-red-500/30";
                  }
                  return (
                    <li key={q._id} className="shrink-0 relative">
                      <button
                        onClick={() => scrollToQuestion(q._id)}
                        className={`w-full aspect-square flex items-center justify-center rounded-xl text-xs font-bold transition-all shadow-2xs ${btnClass} cursor-pointer relative`}
                      >
                        
                        {idx + 1}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          </div>
        </aside>
      )}

      {/* 🌟 화면이 줄어들었을 때(xl 미만) 문제 번호 바로가기 플로팅 버튼 */}
      <button
        type="button"
        onClick={() => setIsQuickNavModalOpen(true)}
        className="fixed bottom-20 right-6 z-30 xl:hidden px-3.5 py-2.5 bg-primary text-on-primary rounded-full shadow-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer flex items-center gap-2 text-xs font-bold"
        title="문제 번호 바로가기 및 정답률 확인"
      >
        <ListOrdered size={16} />
        <span>문제 번호</span>
        <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-mono font-bold">
          {answeredCount}/{displayQuestions.length}
        </span>
      </button>

      {/* 🌟 화면이 줄어들었을 때(xl 미만) 문제 번호 바로가기 팝업 모달 */}
      {isQuickNavModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 xl:hidden flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setIsQuickNavModalOpen(false)}
        >
          <div
            className="bg-surface-container-lowest border border-outline-variant rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[85vh] p-5 shadow-2xl flex flex-col gap-4 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 상단 헤더 & 정답률 */}
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <ListOrdered size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-on-surface">문제 번호 바로가기</h3>
                  <span className="text-[11px] text-on-surface-variant font-mono">
                    총 {displayQuestions.length}문항 중 {answeredCount}문제 완료
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-low border border-outline-variant">
                  <Trophy size={13} className="text-primary" />
                  <span className="text-xs font-bold text-primary font-mono">{accuracy}%</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQuickNavModalOpen(false)}
                  className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
                  title="닫기"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* 정답률 프로그레스 바 */}
            <div className="space-y-1.5 bg-surface-container-low p-3 rounded-xl border border-outline-variant">
              <div className="flex justify-between items-center text-xs font-medium text-on-surface-variant">
                <span>실시간 풀이 현황</span>
                <span className="font-bold text-primary">
                  정답 {correctCount} / 오답 {answeredCount - correctCount}
                </span>
              </div>
              <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300 rounded-full"
                  style={{ width: `${accuracy}%` }}
                />
              </div>
            </div>

            {/* 문제 번호 그리드 */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-on-surface-variant block">
                문제를 선택하면 해당 위치로 바로 이동합니다
              </span>
              <ScrollArea orientation="vertical" maxHeight="300px" className="pr-1">
                <ul className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                  {displayQuestions.map((q, idx) => {
                    const isSubmitted = results[q._id] !== undefined;
                    const isCorrect = results[q._id];
                    let btnClass =
                      "bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant";
                    if (isSubmitted) {
                      btnClass = isCorrect
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-extrabold ring-1 ring-emerald-500/50"
                        : "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30 font-extrabold ring-1 ring-red-500/50";
                    }
                    return (
                      <li key={q._id} className="shrink-0 relative">
                        <button
                          type="button"
                          onClick={() => {
                            scrollToQuestion(q._id);
                            setIsQuickNavModalOpen(false);
                          }}
                          className={`w-full aspect-square flex items-center justify-center rounded-xl text-xs sm:text-sm font-bold transition-all shadow-2xs ${btnClass} cursor-pointer active:scale-95 relative`}
                        >
                          
                          {idx + 1}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </ScrollArea>
            </div>

            {/* 하단 닫기 버튼 */}
            <div className="pt-2 border-t border-outline-variant flex justify-end">
              <button
                type="button"
                onClick={() => setIsQuickNavModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-bold transition-colors cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 출제 문항 수정 내역 1회성 안내 모달 */}
      <QuestionRevisionNoticeModal
        isOpen={isRevisionNoticeOpen}
        questions={revisionNoticeQuestions}
        onConfirm={handleConfirmRevisionNotice}
      />

      {/* 🌟 문제 첨부 이미지 확대 라이트박스 */}
      {zoomedImageUrl && (
        <div
          onClick={() => setZoomedImageUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4 animate-fade-in cursor-zoom-out"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl w-full rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomedImageUrl(null)}
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
              aria-label="닫기"
            >
              <X size={18} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomedImageUrl}
              alt="문제 첨부 이미지 확대"
              className="w-full max-h-[85vh] object-contain"
            />
          </div>
        </div>
      )}

      {/* 🌟 최상단으로 이동 플로팅 버튼 */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="fixed bottom-6 right-6 z-30 p-3 bg-surface-container-lowest/90 backdrop-blur-md border border-outline-variant hover:border-primary text-on-surface hover:text-primary rounded-full shadow-lg transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold group"
        title="최상단으로 이동"
      >
        <ArrowUp size={16} className="group-hover:-translate-y-0.5 transition-transform" />
        <span className="hidden sm:inline">TOP</span>
      </button>
    </div>
  );
}

export default function ExamPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="min-h-[60vh] flex items-center justify-center text-on-surface-variant text-sm">
            시험 문제를 불러오는 중...
          </div>
        }
      >
        <ExamContent />
      </Suspense>
    </AppShell>
  );
}
