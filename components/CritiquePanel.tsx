"use client";

import { useState, useEffect } from "react";
import { CritiqueCard } from "@/lib/types";
import { Chevron } from "@/components/NodeGlyph";
import CodeBlock from "@/components/CodeBlock";

interface CritiquePanelProps {
  panelId: string;
  critiques: CritiqueCard[];
  language: string;
  isOpen: boolean;
  onToggle: () => void;
  width: number;
  onDragStart: (e: React.MouseEvent) => void;
  onPanelDragStart: (id: string) => void;
  onPanelDragOver: (id: string) => void;
  onPanelDrop: () => void;
  onSelectNode?: (nodeId: string | null) => void;
  onExpand?: () => void;
  isTray?: boolean;
}

const COMPLEXITY_LABEL: Record<CritiqueCard["complexity"], string> = {
  simpler: "Simpler",
  similar: "Similar",
  "more complex": "More complex",
};

function CritiqueCardItem({ critique, language, onSelectNode, onExpand, panelOpen }: { critique: CritiqueCard; language: string; onSelectNode?: (nodeId: string | null) => void; onExpand?: () => void; panelOpen: boolean }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { if (!panelOpen) setExpanded(false); }, [panelOpen]);

  return (
    <div className="border-b border-line">
      {/* Header — always visible, clicking expands */}
      <button
        className="w-full text-left px-4 pt-3.5 pb-2 flex items-start justify-between gap-2 hover:bg-raised transition-colors"
        onClick={() => { const expanding = !expanded; setExpanded(expanding); if (expanding) onExpand?.(); }}
      >
        <h4 className="text-[15px] font-bold text-ink leading-[21px]">{critique.title}</h4>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[14px] text-mute">
            {COMPLEXITY_LABEL[critique.complexity]}
          </span>
          <span className="text-mute text-[12px]"><Chevron open={expanded} /></span>
        </div>
      </button>

      {/* Summary — always visible */}
      <div className="px-4 pb-3.5">
        <p className="text-[14px] text-soft leading-[21px]">{critique.summary}</p>
      </div>

      {/* Expanded content — darker footer matching concepts panel */}
      {expanded && (
        <div className="px-4 pb-4 space-y-2.5">
          {/* How it works */}
          <div>
            <p className="text-[14px] font-semibold text-mute mb-0.5">How it works</p>
            <p className="text-[14px] text-soft leading-[21px]">{critique.explanation}</p>
          </div>

          {/* Code example */}
          {critique.codeExample && (
            <div
              className={`rounded border border-line overflow-hidden group ${onSelectNode && critique.nodeId ? "cursor-pointer hover:border-edge transition-colors" : ""}`}
              onClick={() => { if (critique.nodeId) onSelectNode?.(critique.nodeId); }}
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-line">
                <span className="text-[14px] text-mute">Example</span>
                {critique.nodeId && (
                  <span className="text-[14px] text-mute group-hover:text-ink transition-colors">Show in code</span>
                )}
              </div>
              <div className="px-2.5 py-2">
                <CodeBlock code={critique.codeExample} language={language} maxLines={20} />
              </div>
            </div>
          )}

          {/* Upside / Downside */}
          <div className="space-y-1.5">
            <div className="flex gap-2">
              <span className="mt-0.5 shrink-0 text-mute">
                <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                  <path d="M6 1L6 11M1 6L11 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </span>
              <p className="text-[14px] text-soft leading-[21px]"><span className="font-semibold">Upside:</span> {critique.upside}</p>
            </div>
            <div className="flex gap-2">
              <span className="mt-0.5 shrink-0 text-mute">
                <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                  <path d="M1 6L11 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </span>
              <p className="text-[14px] text-soft leading-[21px]"><span className="font-semibold">Downside:</span> {critique.downside}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CritiquePanel({
  panelId,
  critiques,
  language,
  isOpen,
  onToggle,
  width,
  onDragStart,
  onPanelDragStart,
  onPanelDragOver,
  onPanelDrop,
  onSelectNode,
  onExpand,
  isTray,
}: CritiquePanelProps) {
  const contentOpen = isTray ? true : isOpen;

  const innerContent = (
    <div
      className={`flex flex-col overflow-hidden ${
        isTray
          ? ""
          : `border-l border-line bg-panel transition-[width] duration-300 ${isOpen ? "max-[860px]:!w-full" : "w-11 max-[860px]:w-full"}`
      }`}
      style={!isTray && isOpen ? { width } : undefined}
    >
      {/* Toggle / drag header — sidebar only */}
      {!isTray && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          draggable
          onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onPanelDragStart(panelId); }}
          onDragOver={(e) => { e.preventDefault(); onPanelDragOver(panelId); }}
          onDrop={(e) => { e.preventDefault(); onPanelDrop(); }}
          className={`w-full flex text-mute hover:text-ink transition-colors cursor-grab active:cursor-grabbing ${isOpen ? "items-center min-h-[48px] px-4 shrink-0 text-[15px] font-semibold text-ink border-b border-line" : "justify-center items-start py-4 flex-1 text-[14px]"}`}
          title={isOpen ? "Collapse critique" : "Expand critique"}
        >
          <span style={isOpen ? undefined : { writingMode: "vertical-rl" }}>Critique</span>
        </button>
      )}

      {contentOpen && (
        <div className="overflow-y-auto flex-1">
          {critiques.length === 0 ? (
            <p className="text-[14px] text-mute text-center px-4 py-8">
              Analyze code to see alternative approaches
            </p>
          ) : (
            critiques.map((c) => (
              <CritiqueCardItem key={c.id} critique={c} language={language} onSelectNode={onSelectNode} onExpand={onExpand} panelOpen={contentOpen} />
            ))
          )}
        </div>
      )}
    </div>
  );

  if (isTray) return innerContent;

  return (
    <div className="shrink-0 flex">
      {/* Drag handle */}
      <div
        className="resize-handle"
        onMouseDown={onDragStart}
      />
      {innerContent}
    </div>
  );
}
