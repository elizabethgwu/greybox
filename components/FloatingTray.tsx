"use client";

import { useEffect, useRef, useCallback } from "react";
import { Chevron } from "@/components/NodeGlyph";

interface FloatingTrayProps {
  title: string;
  isMinimized: boolean;
  onToggleMinimize: () => void;
  pos: { top: number; right: number };
  onPosChange: (pos: { top: number; right: number }) => void;
  width?: number;
  maxHeight?: number;
  children: React.ReactNode;
}

export default function FloatingTray({
  title,
  isMinimized,
  onToggleMinimize,
  pos,
  onPosChange,
  width = 300,
  maxHeight = 480,
  children,
}: FloatingTrayProps) {
  const isDragging = useRef(false);
  const dragStart = useRef({ mouseX: 0, mouseY: 0, top: 0, right: 0 });

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      isDragging.current = true;
      dragStart.current = {
        mouseX: e.clientX,
        mouseY: e.clientY,
        top: pos.top,
        right: pos.right,
      };
    },
    [pos]
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const dx = e.clientX - dragStart.current.mouseX;
      const dy = e.clientY - dragStart.current.mouseY;
      onPosChange({
        top: Math.max(0, dragStart.current.top + dy),
        right: Math.max(0, dragStart.current.right - dx),
      });
    };
    const onMouseUp = () => {
      isDragging.current = false;
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [onPosChange]);

  return (
    <div
      className="absolute z-30 rounded-md border border-edge bg-panel shadow-2xl overflow-hidden max-[860px]:!static max-[860px]:!w-full"
      style={{ top: pos.top, right: pos.right, width }}
    >
      {/* Title bar — drag handle */}
      <div
        className="bg-raised cursor-grab active:cursor-grabbing flex items-center justify-between pl-3.5 select-none"
        onMouseDown={handleMouseDown}
      >
        <span className="text-[14px] font-semibold text-ink">
          {title}
        </span>
        <button
          className="w-11 h-11 flex items-center justify-center text-soft hover:text-ink transition-colors"
          type="button"
          aria-expanded={!isMinimized}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={onToggleMinimize}
          aria-label={isMinimized ? `Expand ${title}` : `Minimize ${title}`}
        >
          <Chevron open={!isMinimized} />
        </button>
      </div>

      {/* Content */}
      {!isMinimized && (
        <div className="overflow-y-auto" style={{ maxHeight: maxHeight - 36 }}>
          {children}
        </div>
      )}
    </div>
  );
}
