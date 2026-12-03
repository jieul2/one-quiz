"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { X, Upload, ZoomIn, ZoomOut, RotateCcw, Crop, Loader2, Info } from "lucide-react";
import { toast } from "@/lib/toast";

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "";
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "";

interface ImageCropUploadModalProps {
  isOpen: boolean;
  file: File | null;
  onClose: () => void;
  onUploaded: (secureUrl: string) => void;
  aspectRatio?: number; // 기본 16:9
  outputWidth?: number; // 기본 1200px
}

/**
 * 업로드 전 고정 비율(기본 16:9 · 1200×675)로 이미지를 크롭한 뒤 Cloudinary에 업로드하는 모달
 */
export function ImageCropUploadModal({
  isOpen,
  file,
  onClose,
  onUploaded,
  aspectRatio = 16 / 9,
  outputWidth = 1200,
}: ImageCropUploadModalProps) {
  const outputHeight = Math.round(outputWidth / aspectRatio);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isUploading, setIsUploading] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const offsetStartRef = useRef({ x: 0, y: 0 });

  // 뷰포트 캔버스 크기 (내부 해상도)
  const previewWidth = 640;
  const previewHeight = Math.round(previewWidth / aspectRatio);

  // 선택된 파일 로드
  useEffect(() => {
    if (!isOpen || !file) return;
    let revoked = false;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!revoked) {
        setImageEl(img);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      }
    };
    img.onerror = () => {
      if (!revoked) {
        toast.error("이미지 파일을 불러올 수 없습니다.");
        onClose();
      }
    };
    img.src = objectUrl;

    return () => {
      revoked = true;
      URL.revokeObjectURL(objectUrl);
      setImageEl(null);
    };
  }, [isOpen, file, onClose]);

  // 이미지가 크롭 박스를 항상 빈 공간 없이 채우도록 오프셋/배율 계산
  const computeDrawMetrics = useCallback(
    (img: HTMLImageElement, targetW: number, targetH: number, currentZoom: number, currentOffset: { x: number; y: number }) => {
      const baseScale = Math.max(targetW / img.width, targetH / img.height);
      const scale = baseScale * currentZoom;
      const drawW = img.width * scale;
      const drawH = img.height * scale;

      const maxOffsetX = Math.max(0, (drawW - targetW) / 2);
      const maxOffsetY = Math.max(0, (drawH - targetH) / 2);

      const clampedX = Math.min(maxOffsetX, Math.max(-maxOffsetX, currentOffset.x));
      const clampedY = Math.min(maxOffsetY, Math.max(-maxOffsetY, currentOffset.y));

      const dx = (targetW - drawW) / 2 + clampedX;
      const dy = (targetH - drawH) / 2 + clampedY;

      return { dx, dy, drawW, drawH, clampedX, clampedY };
    },
    [],
  );

  // 미리보기 캔버스 렌더링
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !imageEl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, previewWidth, previewHeight);
    const { dx, dy, drawW, drawH } = computeDrawMetrics(
      imageEl,
      previewWidth,
      previewHeight,
      zoom,
      offset,
    );

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(imageEl, dx, dy, drawW, drawH);

    // 3분할 가이드라인
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      const x = (previewWidth / 3) * i;
      const y = (previewHeight / 3) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, previewHeight);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(previewWidth, y);
      ctx.stroke();
    }
    ctx.restore();
  }, [imageEl, zoom, offset, previewWidth, previewHeight, computeDrawMetrics]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!imageEl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    offsetStartRef.current = { ...offset };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current || !imageEl || !previewCanvasRef.current) return;
    const rect = previewCanvasRef.current.getBoundingClientRect();
    const scaleFactor = rect.width > 0 ? previewWidth / rect.width : 1;
    const deltaX = (e.clientX - dragStartRef.current.x) * scaleFactor;
    const deltaY = (e.clientY - dragStartRef.current.y) * scaleFactor;

    const { clampedX, clampedY } = computeDrawMetrics(
      imageEl,
      previewWidth,
      previewHeight,
      zoom,
      {
        x: offsetStartRef.current.x + deltaX,
        y: offsetStartRef.current.y + deltaY,
      },
    );
    setOffset({ x: clampedX, y: clampedY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    if (!imageEl) {
      setZoom(nextZoom);
      return;
    }
    const { clampedX, clampedY } = computeDrawMetrics(
      imageEl,
      previewWidth,
      previewHeight,
      nextZoom,
      offset,
    );
    setZoom(nextZoom);
    setOffset({ x: clampedX, y: clampedY });
  };

  const handleCropAndUpload = async () => {
    if (!imageEl) return;
    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      toast.warning("Cloudinary 환경 변수가 설정되지 않았습니다.");
      return;
    }

    setIsUploading(true);
    try {
      const offscreen = document.createElement("canvas");
      offscreen.width = outputWidth;
      offscreen.height = outputHeight;
      const ctx = offscreen.getContext("2d");
      if (!ctx) throw new Error("Canvas 초기화 실패");

      // 미리보기(previewWidth 기준) 오프셋을 실제 출력 해상도(outputWidth 기준)로 비례 환산
      const ratio = outputWidth / previewWidth;
      const { dx, dy, drawW, drawH } = computeDrawMetrics(
        imageEl,
        outputWidth,
        outputHeight,
        zoom,
        { x: offset.x * ratio, y: offset.y * ratio },
      );

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outputWidth, outputHeight);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(imageEl, dx, dy, drawW, drawH);

      const blob = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob((b) => resolve(b), "image/jpeg", 0.92),
      );
      if (!blob) throw new Error("이미지 자르기 변환 실패");

      const formData = new FormData();
      formData.append("file", blob, `question_${Date.now()}.jpg`);
      formData.append("upload_preset", UPLOAD_PRESET);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Cloudinary 업로드에 실패했습니다.");
      }

      const data = await res.json();
      if (!data.secure_url) {
        throw new Error("업로드된 이미지 URL을 받지 못했습니다.");
      }

      toast.success("고정 비율(16:9)로 이미지를 잘라 업로드했습니다.");
      onUploaded(data.secure_url);
      onClose();
    } catch (err) {
      console.error("Crop & Cloudinary upload error:", err);
      toast.error("이미지 업로드 중 오류가 발생했습니다.");
    } finally {
      setIsUploading(false);
    }
  };

  if (!isOpen || !file) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-fade-in">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="px-5 py-4 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Crop size={17} />
            </div>
            <div>
              <h3 className="ui-section-title text-on-surface">
                문제 카드 이미지 자르기 (16:9 고정)
              </h3>
              <p className="ui-caption text-on-surface-variant">
                출력 크기 {outputWidth}×{outputHeight}px · Cloudinary 업로드 전 비율 고정
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* 안내 및 크롭 캔버스 */}
        <div className="p-5 space-y-4">
          <div className="flex items-start gap-2 rounded-xl bg-primary/8 border border-primary/20 px-3.5 py-2.5 ui-caption text-on-surface">
            <Info size={15} className="text-primary shrink-0 mt-0.5" />
            <span>
              문제 카드 너비에 꽉 차도록 <strong>16:9 고정 크기</strong>로 자른 뒤 업로드됩니다.
              이미지를 드래그하여 위치를 맞추고 아래 슬라이더로 확대/축소하세요.
            </span>
          </div>

          <div className="relative w-full aspect-video rounded-xl overflow-hidden border-2 border-primary/50 bg-neutral-900 shadow-inner select-none">
            <canvas
              ref={previewCanvasRef}
              width={previewWidth}
              height={previewHeight}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
            />
            {!imageEl && (
              <div className="absolute inset-0 flex items-center justify-center text-white/70 text-xs">
                이미지 불러오는 중...
              </div>
            )}
          </div>

          {/* 확대/축소 컨트롤 */}
          <div className="flex flex-wrap items-center gap-3 bg-surface-container-low border border-outline-variant rounded-xl px-4 py-2.5">
            <button
              type="button"
              onClick={() => handleZoomChange(Math.max(1, Number((zoom - 0.1).toFixed(2))))}
              className="p-1 rounded-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
              title="축소"
            >
              <ZoomOut size={16} />
            </button>

            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
              className="flex-1 accent-primary cursor-pointer"
            />

            <button
              type="button"
              onClick={() => handleZoomChange(Math.min(3, Number((zoom + 0.1).toFixed(2))))}
              className="p-1 rounded-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
              title="확대"
            >
              <ZoomIn size={16} />
            </button>

            <span className="font-mono text-xs font-bold text-primary w-12 text-right">
              {zoom.toFixed(1)}x
            </span>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold border border-outline-variant cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>초기화</span>
            </button>
          </div>
        </div>

        {/* 푸터 */}
        <div className="px-5 py-3.5 border-t border-outline-variant bg-surface-container-low flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="px-4 py-2 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high text-on-surface ui-button font-semibold cursor-pointer disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleCropAndUpload}
            disabled={isUploading || !imageEl}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:opacity-90 text-on-primary ui-button font-bold transition-opacity shadow-xs cursor-pointer disabled:opacity-50"
          >
            {isUploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            <span>{isUploading ? "Cloudinary 업로드 중..." : "자르기 & 업로드 적용"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
