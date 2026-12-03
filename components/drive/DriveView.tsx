"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  FileText,
  Table,
  PenTool,
  Plus,
  ChevronDown,
  Trash2,
  Copy,
} from "lucide-react";
import { SaveStatusIndicator, SaveStatus } from "@/components/common/SaveStatusIndicator";
import { ContextMenu } from "@/components/common/ContextMenu";
import { useContextMenu } from "@/lib/hooks/useContextMenu";
import { toast } from "@/lib/toast";
import { alertModal } from "@/lib/alert";

interface DriveDoc {
  id: string;
  name: string;
  type: "text" | "sheet" | "draw";
  updatedAt: string;
  size: string;
}

type DriveContextTarget =
  | { kind: "doc"; doc: DriveDoc }
  | { kind: "board" };

const DEFAULT_DOCS: DriveDoc[] = [];

export function DriveView() {
  const { data: session } = useSession();
  const [docs, setDocs] = useState<DriveDoc[]>(DEFAULT_DOCS);
  const [showCreateMenu, setShowCreateMenu] = useState(false);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [savedTimeStr, setSavedTimeStr] = useState<string>("");

  const markSaved = useCallback(() => {
    const now = new Date();
    setSavedTimeStr(
      `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
    );
    setSaveStatus("saved");
  }, []);

  // 1. DB 또는 localStorage 로드
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      if (session?.user?.email) {
        try {
          const res = await fetch("/api/drive");
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && isMounted) {
              setDocs(
                data.map((d: { id?: string; _id?: string; name: string; type?: "text" | "sheet" | "draw"; updatedAt?: string; size?: string }) => ({
                  id: d.id || d._id || String(Date.now()),
                  name: d.name,
                  type: d.type || "text",
                  updatedAt: d.updatedAt ? String(d.updatedAt).slice(0, 10) : "2026-11-04",
                  size: d.size || "12 KB",
                }))
              );
              markSaved();
              return;
            }
          }
        } catch (e) {
          console.warn("Drive DB fetch failed, falling back to localStorage", e);
        }
      }

      if (typeof window !== "undefined") {
        const saved = localStorage.getItem("onequiz_drive_docs");
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && isMounted) {
              setDocs(parsed);
              markSaved();
              return;
            }
          } catch {}
        }
      }

      if (isMounted) {
        setDocs([]);
        markSaved();
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [session, markSaved]);

  const persistDocs = useCallback(
    async (items: DriveDoc[]) => {
      setSaveStatus("saving");
      setDocs(items);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("onequiz_drive_docs", JSON.stringify(items));
        } catch {}
      }

      if (session?.user?.email) {
        try {
          const res = await fetch("/api/drive", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(items),
          });
          if (!res.ok) throw new Error("DB 저장 실패");
          markSaved();
        } catch {
          setSaveStatus("error");
        }
      } else {
        markSaved();
      }
    },
    [session, markSaved]
  );

  const handleCreateDoc = async (type: "text" | "sheet" | "draw") => {
    const typeNames = { text: "텍스트 문서", sheet: "스프레드시트", draw: "캔버스 다이어그램" };
    const name = prompt(`새 ${typeNames[type]} 이름을 입력하세요:`, `새 문서 ${docs.length + 1}`);
    if (!name || !name.trim()) return;

    const newDoc: DriveDoc = {
      id: Date.now().toString(),
      name: name.includes(".")
        ? name.trim()
        : `${name.trim()}.${type === "text" ? "docx" : type === "sheet" ? "xlsx" : "draw"}`,
      type,
      updatedAt: new Date().toISOString().slice(0, 10),
      size: "12 KB",
    };

    const updated = [newDoc, ...docs];
    await persistDocs(updated);
    setShowCreateMenu(false);
    toast.success("새 문서가 생성되었습니다.");
  };

  const handleDelete = async (id: string) => {
    const ok = await alertModal.confirm("이 문서를 삭제하시겠습니까?", "문서 삭제");
    if (!ok) return;
    const updated = docs.filter((d) => d.id !== id);
    await persistDocs(updated);
    toast.info("문서가 삭제되었습니다.");
  };

  const {
    menuState: driveMenuState,
    openContextMenu,
    closeContextMenu,
  } = useContextMenu<DriveContextTarget>();

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "sheet":
        return <Table className="w-5 h-5 text-emerald-500" />;
      case "draw":
        return <PenTool className="w-5 h-5 text-rose-500" />;
      default:
        return <FileText className="w-5 h-5 text-primary" />;
    }
  };

  return (
    <div className="flex flex-col w-full gap-space-lg text-on-surface">
      {/* 1. 플랫 헤더 표준 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-outline-variant">
        <div className="flex items-center gap-2 min-w-0 flex-1 w-full">
          <h1 className="ui-page-title break-keep">드라이브</h1>
          <span className="ui-badge px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-mono shrink-0">
            {docs.length}개
          </span>
        </div>

        <div className="flex items-center gap-2 relative text-sm overflow-x-auto no-scrollbar scrollbar-none flex-nowrap py-0.5 max-w-full w-full md:w-auto md:shrink-0">
          {session?.user ? (
            <SaveStatusIndicator status={saveStatus} savedAt={savedTimeStr} />
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-low text-on-surface-variant text-xs font-mono border border-outline-variant">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              <span>게스트 모드</span>
            </div>
          )}

          <button
            onClick={() => setShowCreateMenu(!showCreateMenu)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-on-primary text-sm font-semibold hover:opacity-90 shadow-xs cursor-pointer transition-opacity"
          >
            <Plus className="w-4 h-4" />
            <span>문서 생성</span>
            <ChevronDown className="w-4 h-4" />
          </button>

          {showCreateMenu && (
            <div className="absolute right-0 top-11 w-48 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-xl z-20 p-1 flex flex-col gap-0.5 text-sm">
              <button
                onClick={() => handleCreateDoc("text")}
                className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-surface-container text-sm text-on-surface text-left cursor-pointer transition-colors"
              >
                <FileText className="w-4 h-4 text-primary" />
                <span>새 텍스트 문서</span>
              </button>
              <button
                onClick={() => handleCreateDoc("sheet")}
                className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-surface-container text-sm text-on-surface text-left cursor-pointer transition-colors"
              >
                <Table className="w-4 h-4 text-emerald-500" />
                <span>새 스프레드시트</span>
              </button>
              <button
                onClick={() => handleCreateDoc("draw")}
                className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-surface-container text-sm text-on-surface text-left cursor-pointer transition-colors"
              >
                <PenTool className="w-4 h-4 text-rose-500" />
                <span>새 캔버스/그리기</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Docs List */}
      <div
        onContextMenu={(e) => openContextMenu(e, { kind: "board" })}
        className="flex flex-col gap-2"
      >
        {docs.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest/50">
            <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant mb-3">
              <FileText className="w-5 h-5 text-on-surface-variant" />
            </div>
            <p className="ui-card-title">보관된 문서가 없습니다</p>
            <p className="ui-caption mt-1 mb-4">
              문서 생성 버튼을 눌러 새 텍스트 문서, 스프레드시트, 캔버스를 만들어보세요.
            </p>
            <button
              onClick={() => setShowCreateMenu(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>문서 생성</span>
            </button>
          </div>
        ) : (
          docs.map((doc) => (
            <div
              key={doc.id}
              onContextMenu={(e) => openContextMenu(e, { kind: "doc", doc })}
              className="p-3.5 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary/50 hover:shadow-xs transition-all flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md bg-surface-container flex items-center justify-center shrink-0 border border-outline-variant">
                  {getTypeIcon(doc.type)}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold text-on-surface truncate group-hover:text-primary transition-colors">
                    {doc.name}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] text-on-surface-variant font-mono">
                    <span>{doc.updatedAt}</span>
                    <span>•</span>
                    <span>{doc.size}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleDelete(doc.id)}
                  className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1.5 text-on-surface-variant hover:text-red-500 rounded-md transition-all cursor-pointer"
                  title="문서 삭제"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {driveMenuState && driveMenuState.data.kind === "doc" && (
        <ContextMenu
          isOpen
          x={driveMenuState.x}
          y={driveMenuState.y}
          onClose={closeContextMenu}
          header={{
            title: driveMenuState.data.doc.name,
            badge:
              driveMenuState.data.doc.type === "sheet"
                ? "스프레드시트"
                : driveMenuState.data.doc.type === "draw"
                ? "캔버스"
                : "텍스트 문서",
            metaChips: [
              { label: "수정일", value: driveMenuState.data.doc.updatedAt },
              { label: "크기", value: driveMenuState.data.doc.size },
            ],
          }}
          sections={[
            {
              id: "doc-actions",
              items: [
                {
                  id: "duplicate-doc",
                  label: "문서 복제",
                  icon: <Copy size={14} className="text-primary" />,
                  onClick: async () => {
                    if (driveMenuState.data.kind !== "doc") return;
                    const d = driveMenuState.data.doc;
                    const cloned: DriveDoc = {
                      ...d,
                      id: Date.now().toString(),
                      name: `${d.name} (복사본)`,
                      updatedAt: new Date().toISOString().slice(0, 10),
                    };
                    await persistDocs([cloned, ...docs]);
                    toast.success("문서를 복제했습니다.");
                  },
                },
                {
                  id: "delete-doc",
                  label: "문서 삭제",
                  icon: <Trash2 size={14} />,
                  variant: "danger",
                  onClick: () => {
                    if (driveMenuState.data.kind !== "doc") return;
                    handleDelete(driveMenuState.data.doc.id);
                  },
                },
              ],
            },
          ]}
        />
      )}
      {driveMenuState && driveMenuState.data.kind === "board" && (
        <ContextMenu
          isOpen
          x={driveMenuState.x}
          y={driveMenuState.y}
          onClose={closeContextMenu}
          header={{
            title: "클라우드 드라이브",
            badge: `${docs.length}개`,
          }}
          sections={[
            {
              id: "doc-create",
              title: "새 문서 만들기",
              items: [
                {
                  id: "new-text-doc",
                  label: "새 텍스트 문서",
                  icon: <FileText size={14} className="text-primary" />,
                  variant: "primary",
                  onClick: () => handleCreateDoc("text"),
                },
                {
                  id: "new-sheet-doc",
                  label: "새 스프레드시트",
                  icon: <Table size={14} className="text-emerald-500" />,
                  onClick: () => handleCreateDoc("sheet"),
                },
                {
                  id: "new-draw-doc",
                  label: "새 캔버스/그리기",
                  icon: <PenTool size={14} className="text-rose-500" />,
                  onClick: () => handleCreateDoc("draw"),
                },
              ],
            },
          ]}
        />
      )}
    </div>
  );
}
