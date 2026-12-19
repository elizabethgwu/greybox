"use client";

import { useState, useEffect } from "react";
import { ConceptCard } from "@/lib/types";
import { Chevron } from "@/components/NodeGlyph";
import CodeBlock from "@/components/CodeBlock";

interface ConceptsSidebarProps {
  panelId: string;
  concepts: ConceptCard[];
  isOpen: boolean;
  onToggle: () => void;
  width: number;
  onDragStart: (e: React.MouseEvent) => void;
  selectedNodeId?: string | null;
  onNodeSelect?: (nodeId: string | null) => void;
  onScrollRequest?: () => void;
  onCardExpand?: () => void;
  onPanelDragStart: (id: string) => void;
  onPanelDragOver: (id: string) => void;
  onPanelDrop: () => void;
  isTray?: boolean;
}

type FilterLevel = "all" | "beginner" | "intermediate" | "advanced";

const LEVELS: { value: FilterLevel; label: string }[] = [
  { value: "all", label: "All" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const MAX_SNIPPET_LINES = 8;

function CodeSnippet({
  code,
  language,
  nodeId,
  isActive,
  onNodeSelect,
  onScrollRequest,
}: {
  code: string;
  language?: string;
  nodeId: string;
  isActive: boolean;
  onNodeSelect?: (nodeId: string | null) => void;
  onScrollRequest?: () => void;
}) {

  return (
    <button
      className={`w-full text-left rounded border transition-colors group ${
        isActive
          ? "border-edge bg-raised"
          : "border-line bg-canvas hover:border-edge hover:bg-raised"
      }`}
      onClick={() => { onNodeSelect?.(nodeId); onScrollRequest?.(); }}
      title="Jump to in code"
    >
      {/* snippet header */}
      <div className={`flex items-center justify-between px-2.5 py-1.5 border-b ${isActive ? "border-edge" : "border-line group-hover:border-line"}`}>
        <span className="text-[14px] text-mute">In this code</span>
        <span className={`text-[14px] transition-colors ${isActive ? "text-soft" : "text-mute group-hover:text-ink"}`}>
          {isActive ? "Selected" : "Show in code"}
        </span>
      </div>

      {/* code lines */}
      <div className="px-2.5 py-2">
        <CodeBlock
          code={code}
          language={language}
          maxLines={MAX_SNIPPET_LINES}
        />
      </div>
    </button>
  );
}

function ConceptCardItem({
  concept,
  selectedNodeId,
  onNodeSelect,
  onScrollRequest,
  onCardExpand,
  panelOpen,
}: {
  concept: ConceptCard;
  selectedNodeId?: string | null;
  onNodeSelect?: (nodeId: string | null) => void;
  onScrollRequest?: () => void;
  onCardExpand?: () => void;
  panelOpen: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { if (!panelOpen) setExpanded(false); }, [panelOpen]);

  return (
    <div className="border-b border-line">
      {/* Header — always visible, clicking expands */}
      <button
        className="w-full text-left px-4 pt-3.5 pb-2 flex items-start justify-between gap-2 hover:bg-raised transition-colors"
        onClick={() => { const next = !expanded; setExpanded(next); if (next) onCardExpand?.(); }}
      >
        <h4 className="text-[15px] font-bold text-ink leading-[21px]">{concept.title}</h4>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[14px] text-mute">
            {concept.difficulty[0].toUpperCase() + concept.difficulty.slice(1)}
          </span>
          <a
            href={`https://www.google.com/search?q=${encodeURIComponent(concept.title + " examples")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-mute transition-colors"
            onMouseEnter={(e) => (e.currentTarget.style.color = "var(--accent-process)")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "")}
            onClick={(e) => e.stopPropagation()}
            title={`Search "${concept.title} examples"`}
          >
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <circle cx="5" cy="5" r="3.5" stroke="currentColor" strokeWidth="1.3"/>
              <line x1="7.8" y1="7.8" x2="11" y2="11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
            </svg>
          </a>
          <span className="text-mute text-[12px]"><Chevron open={expanded} /></span>
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <>
          {/* Principle */}
          <div className="px-4 pb-3.5">
            <p className="text-[14px] font-semibold text-mute mb-0.5">Principle</p>
            <p className="text-[14px] text-soft leading-[21px]">{concept.principle}</p>
          </div>

          {/* Relevance + code snippet — darker footer */}
          <div className="px-4 pb-4 space-y-2.5">
            <div className="flex gap-2">
              <span className="mt-0.5 shrink-0 text-mute">
                <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                  <path d="M6 1L6 11M1 6L11 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="6" cy="6" r="2.5" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </span>
              <p className="text-[14px] text-mute leading-[21px]">{concept.relevance}</p>
            </div>

            {concept.codeSnippet && concept.nodeId && (
              <CodeSnippet
                code={concept.codeSnippet}
                language={concept.language}
                nodeId={concept.nodeId}
                isActive={selectedNodeId === concept.nodeId}
                onNodeSelect={onNodeSelect}
                onScrollRequest={onScrollRequest}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function ConceptsSidebar({
  panelId,
  concepts,
  isOpen,
  onToggle,
  width,
  onDragStart,
  selectedNodeId,
  onNodeSelect,
  onScrollRequest,
  onCardExpand,
  onPanelDragStart,
  onPanelDragOver,
  onPanelDrop,
  isTray,
}: ConceptsSidebarProps) {
  const [filter, setFilter] = useState<FilterLevel>("all");

  const filtered = filter === "all" ? concepts : concepts.filter((c) => c.difficulty === filter);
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
          title={isOpen ? "Collapse concepts" : "Expand concepts"}
        >
          <span style={isOpen ? undefined : { writingMode: "vertical-rl" }}>Concepts</span>
        </button>
      )}

      {contentOpen && (
        <>
          {/* Segmented control — only shown when there are concepts */}
          {concepts.length > 0 && (
            <div className="p-3 border-b border-line shrink-0">
              <div role="group" aria-label="Filter by difficulty" className="flex flex-wrap gap-1.5">
                {LEVELS.map(({ value, label }) => {
                  const count =
                    value === "all"
                      ? concepts.length
                      : concepts.filter((c) => c.difficulty === value).length;
                  const active = filter === value;
                  return (
                    <button
                      key={value}
                      onClick={() => setFilter(value)}
                      aria-pressed={active}
                      className={`min-h-[36px] px-2.5 rounded border text-[14px] transition-colors ${
                        active ? "bg-ink border-ink text-canvas" : "border-edge text-soft hover:text-ink"
                      }`}
                    >
                      {label}
                      {count > 0 && (
                        <span className="ml-1">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="overflow-y-auto flex-1">
            {concepts.length === 0 ? (
              <p className="text-[14px] text-mute text-center px-4 py-8">
                Concepts will appear here as you analyze code
              </p>
            ) : filtered.length === 0 ? (
              <p className="text-[14px] text-mute text-center px-4 py-8">
                No {filter} concepts yet
              </p>
            ) : (
              filtered.map((concept) => (
                <ConceptCardItem
                  key={concept.id}
                  concept={concept}
                  selectedNodeId={selectedNodeId}
                  onNodeSelect={onNodeSelect}
                  onScrollRequest={onScrollRequest}
                  onCardExpand={onCardExpand}
                  panelOpen={contentOpen}
                />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );

  if (isTray) return innerContent;

  return (
    <div className="shrink-0 flex">
      {/* Drag handle — always visible so it can be grabbed even when collapsed */}
      <div
        className="resize-handle"
        onMouseDown={onDragStart}
      />
      {innerContent}
    </div>
  );
}
