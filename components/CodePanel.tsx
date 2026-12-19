"use client";

import { useEffect, useRef } from "react";
import { AnalysisResult, NODE_CONFIG, CodeNode, NodeType } from "@/lib/types";
import { NodeIcon } from "@/components/NodeGlyph";

declare global {
  interface Window {
    Prism: {
      highlight: (code: string, grammar: unknown, language: string) => string;
      languages: Record<string, unknown>;
    };
  }
}

interface CodePanelProps {
  submittedCode: string | null;
  analysis: AnalysisResult | null;
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string | null) => void;
  highlightedVariable?: string | null;
  colorblindMode?: boolean;
  scrollTrigger?: number;
  scrollToNodeId?: string | null;
}

function getLanguageAlias(lang: string): string {
  const map: Record<string, string> = {
    javascript: "javascript", typescript: "typescript", python: "python",
    py: "python", js: "javascript", ts: "typescript", rust: "rust",
    go: "go", java: "java", cpp: "cpp", "c++": "cpp", c: "c",
    css: "css", html: "html", bash: "bash", sh: "bash", json: "json", sql: "sql",
  };
  return map[lang?.toLowerCase()] || lang?.toLowerCase() || "javascript";
}

const typeName = (type: NodeType) => type[0].toUpperCase() + type.slice(1);

/** A plain-language note shown above the first line of a block. */
function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pl-12 pr-4 pb-1 font-sans text-[14px] leading-5 text-soft">
      <strong className="font-semibold text-ink">{title}:</strong> {children}
    </div>
  );
}

function HighlightedLine({ code, language }: { code: string; language: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ref.current && typeof window !== "undefined" && window.Prism) {
      const grammar = window.Prism.languages[language];
      if (grammar) {
        ref.current.innerHTML = window.Prism.highlight(code || " ", grammar, language);
      } else {
        ref.current.textContent = code || " ";
      }
    }
  }, [code, language]);
  return <code ref={ref} className={`language-${language}`}>{code || " "}</code>;
}

export default function CodePanel({ submittedCode, analysis, selectedNodeId, onNodeSelect, highlightedVariable, colorblindMode, scrollTrigger, scrollToNodeId }: CodePanelProps) {
  const code = submittedCode ?? "";
  const language = analysis?.language ? getLanguageAlias(analysis.language) : "javascript";
  const lines = code.split("\n");
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Scroll to the selected node whenever selectedNodeId or scrollTrigger changes
  useEffect(() => {
    if (!selectedNodeId || !analysis) return;
    const node = analysis.nodes.find((n) => n.id === selectedNodeId);
    if (!node) return;
    const el = scrollContainerRef.current?.querySelector(`[data-line="${node.codeRange.startLine}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [selectedNodeId, analysis, scrollTrigger]);

  // Scroll to the first line containing the highlighted variable within the selected node
  useEffect(() => {
    if (!highlightedVariable || !analysis || !selectedNodeId) return;
    const node = analysis.nodes.find((n) => n.id === selectedNodeId);
    if (!node) return;
    const relIdx = lines
      .slice(node.codeRange.startLine - 1, node.codeRange.endLine)
      .findIndex((l) => l.includes(highlightedVariable));
    if (relIdx === -1) return;
    const lineNum = node.codeRange.startLine + relIdx;
    const el = scrollContainerRef.current?.querySelector(`[data-line="${lineNum}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedVariable, selectedNodeId, analysis, lines]);

  const lineNodeMap = new Map<number, CodeNode[]>();
  if (analysis) {
    analysis.nodes.forEach((node) => {
      for (let i = node.codeRange.startLine; i <= node.codeRange.endLine; i++) {
        const existing = lineNodeMap.get(i) || [];
        existing.push(node);
        lineNodeMap.set(i, existing);
      }
    });
  }

  const parallelText = (node: CodeNode) => {
    const peers = analysis?.nodes.filter((n) => n.id !== node.id && n.parallelGroupId === node.parallelGroupId) ?? [];
    return peers.length ? `runs at the same time as ${peers.map((n) => n.label).join(" and ")}.` : "runs at the same time as other work.";
  };

  const getLineHighlight = (lineNum: number) => {
    const nodes = lineNodeMap.get(lineNum);
    if (!nodes || nodes.length === 0) return null;
    const type = nodes[0].type;
    const colorVar = `var(--accent-${type})`;
    return { ...NODE_CONFIG[type], colorVar };
  };

  const getNodeForLine = (lineNum: number): CodeNode | undefined => {
    return lineNodeMap.get(lineNum)?.[0];
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex flex-wrap gap-x-3 gap-y-1 px-6 pb-3 border-b border-line shrink-0 text-[14px] leading-5 text-mute">
        <span className="basis-full">
          {analysis ? analysis.language[0].toUpperCase() + analysis.language.slice(1) : "Code"}, {lines.length} {lines.length === 1 ? "line" : "lines"}
        </span>
        {analysis && (Object.keys(NODE_CONFIG) as NodeType[]).map((type) => (
          <span key={type} className="flex items-center gap-1.5">
            <span style={{ color: `var(--text-${type})` }}><NodeIcon type={type} size={13} /></span>
            {typeName(type)}
          </span>
        ))}
      </div>

      <div ref={scrollContainerRef} className="flex-1 overflow-auto font-mono text-sm leading-6">
        <div className="relative">
          {lines.map((line, i) => {
            const lineNum = i + 1;
            const highlight = getLineHighlight(lineNum);
            const node = getNodeForLine(lineNum);
            const isBlockStart = node && node.codeRange.startLine === lineNum;

            const lineNodes = lineNodeMap.get(lineNum);
            const isThisNodeSelected = selectedNodeId
              ? lineNodes?.some((n) => n.id === selectedNodeId) ?? false
              : true;
            const dimmed = !!(selectedNodeId && !isThisNodeSelected);

            // Variable highlight: glow lines in selected node's range that contain the var name
            const varHighlight =
              highlightedVariable &&
              isThisNodeSelected &&
              !dimmed &&
              line.includes(highlightedVariable);

            const rowBackground = highlight
              ? `color-mix(in srgb, ${highlight.colorVar} ${selectedNodeId && isThisNodeSelected ? 18 : 5}%, transparent)`
              : undefined;
            const rowBorder = `5px solid ${highlight ? highlight.colorVar : "transparent"}`;

            return (
              <div key={i} data-line={lineNum} style={{ opacity: dimmed ? 0.72 : 1, transition: "opacity 0.15s" }}>
                {isBlockStart && highlight && node && (
                  <div
                    className={analysis ? "cursor-pointer" : ""}
                    style={{ background: rowBackground, borderLeft: rowBorder }}
                    onClick={() => { if (analysis) onNodeSelect(node.id === selectedNodeId ? null : node.id); }}
                  >
                    <div className="flex items-center gap-2 pl-12 pr-4 pt-2 pb-0.5 font-sans text-[14px] leading-[22px]" style={{ color: `var(--text-${node.type})` }}>
                      <NodeIcon type={node.type} size={13} />
                      <span>{node.label}</span>
                      {analysis && node.secondaryNodeIds?.map((sid) => {
                        const secondary = analysis.nodes.find((n) => n.id === sid);
                        return secondary && (
                          <span key={sid} title={`Also part of ${secondary.label}`} style={{ color: `var(--text-${secondary.type})` }}>
                            <NodeIcon type={secondary.type} size={11} />
                          </span>
                        );
                      })}
                    </div>
                    {node.type === "decision" && node.decision && (
                      <Note title="Decision">{node.decision.chose}. {node.decision.because}</Note>
                    )}
                    {node.type === "process" && node.loop && (
                      <Note title="Repeats">
                        over {node.loop.iterates}. {node.loop.body}{node.loop.complexity && ` (${node.loop.complexity})`}
                      </Note>
                    )}
                    {node.parallelGroupId && (
                      <Note title="Parallel">{parallelText(node)}</Note>
                    )}
                  </div>
                )}
                <div
                  className={`flex items-start group transition-colors ${analysis ? "cursor-pointer" : ""} ${highlight ? "hover:bg-raised" : "hover:bg-raised"}`}
                  style={{
                    background: varHighlight
                      ? "color-mix(in srgb, var(--accent-decision) 34%, transparent)"
                      : rowBackground,
                    borderLeft: rowBorder,
                  }}
                  onClick={() => { if (node && analysis) onNodeSelect(node.id === selectedNodeId ? null : node.id); }}
                >
                  <span className="w-12 shrink-0 text-right pr-3 select-none text-mute text-[14px] leading-6">{lineNum}</span>
                  <pre className="flex-1 pr-4 whitespace-pre">
                    <HighlightedLine code={line} language={language} />
                  </pre>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
