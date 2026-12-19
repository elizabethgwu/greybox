"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { AnalysisResult, ChatMessage, ConceptCard, CodeNode } from "@/lib/types";
import ChatInput from "@/components/ChatInput";
import CodePanel from "@/components/CodePanel";
import NodeInspector from "@/components/NodeInspector";
import ConceptsSidebar from "@/components/ConceptsSidebar";
import CritiquePanel from "@/components/CritiquePanel";
import StartScreen from "@/components/StartScreen";
import { Chevron } from "@/components/NodeGlyph";
import FloatingTray from "@/components/FloatingTray";

// Dynamic import for D3 components (SSR off)
const NodeMap = dynamic(() => import("@/components/NodeMap"), { ssr: false });
const MiniMap = dynamic(() => import("@/components/MiniMap"), { ssr: false });

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [allConcepts, setAllConcepts] = useState<ConceptCard[]>([]);
  const [conceptsOpen, setConceptsOpen] = useState(false);
  const [conceptsWidth, setConceptsWidth] = useState(288);
  const [critiqueOpen, setCritiqueOpen] = useState(false);
  const [critiqueWidth, setCritiqueWidth] = useState(288);
  const [trayMode, setTrayMode] = useState(false);
  const [conceptsTrayPos, setConceptsTrayPos] = useState({ top: 80, right: 16 });
  const [critiqueTrayPos, setCritiqueTrayPos] = useState({ top: 80, right: 332 });
  const [conceptsTrayMin, setConceptsTrayMin] = useState(false);
  const [critiqueTrayMin, setCritiqueTrayMin] = useState(false);
  const [codePanelScrollTrigger, setCodePanelScrollTrigger] = useState(0);
  const [codePanelScrollNodeId, setCodePanelScrollNodeId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [lightMode, setLightMode] = useState(false);
  const [highlightedVariable, setHighlightedVariable] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const infoRef = useRef<HTMLDivElement>(null);
  const [commitsOpen, setCommitsOpen] = useState(false);
  const [commits, setCommits] = useState<{ hash: string; message: string; date: string }[]>([]);
  const commitsRef = useRef<HTMLDivElement>(null);
  const [explanationCollapsed, setExplanationCollapsed] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [panelWidth, setPanelWidth] = useState(340);
  const [mapDimensions, setMapDimensions] = useState<{ width: number; height: number } | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const isPanelDragging = useRef(false);
  const isConceptsDragging = useRef(false);
  const isCritiqueDragging = useRef(false);
  const [panelOrder, setPanelOrder] = useState<Array<'concepts' | 'critique'>>(['concepts', 'critique']);
  const panelDragIdRef = useRef<string | null>(null);
  const submittedCodeRef = useRef<string | null>(null);
  useEffect(() => { submittedCodeRef.current = submittedCode; }, [submittedCode]);

  // Measure the map container, which only exists once there are results
  const hasResults = currentAnalysis !== null;
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setMapDimensions({
          width: Math.max(entry.contentRect.width, 300),
          height: Math.max(entry.contentRect.height, 300),
        });
      }
    });
    observer.observe(mapContainerRef.current);
    return () => observer.disconnect();
  }, [hasResults]);

  useEffect(() => {
    if (!infoOpen) return;
    const handler = (e: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(e.target as Node)) {
        setInfoOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [infoOpen]);

  useEffect(() => {
    if (!commitsOpen) return;
    if (commits.length === 0) {
      fetch("/api/commits").then((r) => r.json()).then((d) => setCommits(d.commits ?? []));
    }
    const handler = (e: MouseEvent) => {
      if (commitsRef.current && !commitsRef.current.contains(e.target as Node)) {
        setCommitsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [commitsOpen, commits.length]);

  useEffect(() => {
    if (explanationCollapsed) return;
    const handler = (e: MouseEvent) => {
      if (summaryRef.current && !summaryRef.current.contains(e.target as Node)) {
        setExplanationCollapsed(true);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [explanationCollapsed]);

  useEffect(() => {
    document.documentElement.classList.toggle("colorblind", colorblindMode);
  }, [colorblindMode]);

  useEffect(() => {
    document.documentElement.classList.toggle("light", lightMode);
    const link = document.getElementById("prism-theme") as HTMLLinkElement | null;
    if (link) {
      link.href = lightMode
        ? "https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism.min.css"
        : "https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-tomorrow.min.css";
    }
  }, [lightMode]);

  const selectedNode: CodeNode | null =
    currentAnalysis?.nodes.find((n) => n.id === selectedNodeId) || null;

  const abortRef = useRef<AbortController | null>(null);
  const handleStop = useCallback(() => abortRef.current?.abort(), []);

  const handleSubmit = useCallback(async (message: string) => {
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: "user",
      content: message,
      timestamp: Date.now(),
    };
    const controller = new AbortController();
    abortRef.current = controller;
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setErrorMessage(null);
    setSelectedNodeId(null);
    setSubmittedCode(message);
    setExplanationCollapsed(false);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) throw new Error("Request failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      // Track core analysis so the enrichment handler can reference it
      let latestAnalysis: AnalysisResult | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Process all complete SSE lines from the buffer
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = JSON.parse(line.slice(6));

          if (data.generatedCode) {
            setSubmittedCode(data.generatedCode);
          } else if (data.error) {
            setErrorMessage(data.error);
            setIsLoading(false);
          } else if (data.analysis) {
            // First event: core analysis (nodes + edges). Render the graph immediately.
            const analysis = data.analysis as AnalysisResult;
            latestAnalysis = analysis;
            setCurrentAnalysis(analysis);
            setIsLoading(false);
          } else if (data.enrichment && latestAnalysis) {
            // Second event: concepts + critiques. Merge into the rendered analysis.
            const { concepts, critiques } = data.enrichment as Pick<AnalysisResult, "concepts" | "critiques">;

            setCurrentAnalysis((prev) =>
              prev ? { ...prev, concepts, critiques } : prev
            );

            // Accumulate concepts (dedup by title), attaching code snippets
            setAllConcepts((prev) => {
              const existing = new Set(prev.map((c) => c.title));
              const codeLines = (submittedCodeRef.current ?? message).split("\n");
              const newConcepts = concepts
                .filter((c) => !existing.has(c.title))
                .map((c) => {
                  if (c.nodeId) {
                    const node = latestAnalysis!.nodes.find((n) => n.id === c.nodeId);
                    if (node) {
                      c.codeSnippet = codeLines
                        .slice(node.codeRange.startLine - 1, node.codeRange.endLine)
                        .join("\n");
                      c.language = latestAnalysis!.language;
                    }
                  }
                  return c;
                });
              return [...prev, ...newConcepts];
            });

            // Add assistant message once the full picture is available
            const fullAnalysis: AnalysisResult = { ...latestAnalysis, concepts, critiques };
            const assistantMsg: ChatMessage = {
              id: `msg_${Date.now()}`,
              role: "assistant",
              content: latestAnalysis.explanation,
              analysis: fullAnalysis,
              timestamp: Date.now(),
            };
            setMessages((prev) => [...prev, assistantMsg]);
          }
        }
      }
    } catch (err) {
      if (controller.signal.aborted) return; // stopped by the user
      console.error("Fetch error:", err);
      setErrorMessage("Something went wrong. Please check your API key and try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleNodeSelect = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    setHighlightedVariable(null);
  }, []);

  const handlePanelDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isPanelDragging.current = true;
    const onMouseMove = (ev: MouseEvent) => {
      if (!isPanelDragging.current) return;
      setPanelWidth(Math.max(280, Math.min(ev.clientX, window.innerWidth - 400)));
    };
    const onMouseUp = () => {
      isPanelDragging.current = false;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, []);

  const handleConceptsDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isConceptsDragging.current = true;
    const onMouseMove = (ev: MouseEvent) => {
      if (!isConceptsDragging.current) return;
      setConceptsWidth(Math.max(240, Math.min(window.innerWidth - ev.clientX, window.innerWidth - 400)));
    };
    const onMouseUp = () => {
      isConceptsDragging.current = false;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, []);

  const handleCritiqueDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isCritiqueDragging.current = true;
    const onMouseMove = (ev: MouseEvent) => {
      if (!isCritiqueDragging.current) return;
      setCritiqueWidth(Math.max(240, Math.min(window.innerWidth - ev.clientX, window.innerWidth - 400)));
    };
    const onMouseUp = () => {
      isCritiqueDragging.current = false;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, []);

  const handlePanelReorderDragStart = useCallback((id: string) => {
    panelDragIdRef.current = id;
  }, []);

  const handlePanelReorderDragOver = useCallback((id: string) => {
    if (!panelDragIdRef.current || panelDragIdRef.current === id) return;
    setPanelOrder((prev) => {
      const from = prev.indexOf(panelDragIdRef.current as 'concepts' | 'critique');
      const to = prev.indexOf(id as 'concepts' | 'critique');
      if (from === -1 || to === -1) return prev;
      const next = [...prev];
      next.splice(from, 1);
      next.splice(to, 0, panelDragIdRef.current as 'concepts' | 'critique');
      return next;
    });
  }, []);

  const handlePanelReorderDrop = useCallback(() => {
    panelDragIdRef.current = null;
  }, []);

  const handleNew = useCallback(() => {
    setCurrentAnalysis(null);
    setSubmittedCode(null);
    setSelectedNodeId(null);
    setExplanationCollapsed(false);
    setErrorMessage(null);
  }, []);


  // First sentence of the explanation for collapsed view
  const shortExplanation = currentAnalysis?.explanation
    ? (() => {
        const first = currentAnalysis.explanation.split(/\.\s+/)[0];
        return first.endsWith(".") ? first : first + ".";
      })()
    : "";

  const parallelWith = selectedNode?.parallelGroupId
    ? currentAnalysis!.nodes
        .filter((n) => n.id !== selectedNode.id && n.parallelGroupId === selectedNode.parallelGroupId)
        .map((n) => n.label)
    : [];
  // Space the details card or trays cover on the right of the map
  const stageWidth = mapDimensions?.width ?? 0;
  const reservedRight = stageWidth < 700 ? 0 : trayMode ? 640 : 336;
  const headerButton = "flex items-center gap-2.5 min-h-[44px] px-2.5 text-[14px] text-mute hover:text-ink transition-colors";

  return (
    <div className="h-screen flex flex-col overflow-hidden max-[860px]:h-auto max-[860px]:min-h-screen max-[860px]:overflow-visible">
      {/* Top bar */}
      <header className="shrink-0 flex items-center flex-wrap justify-between gap-x-6 gap-y-1 pl-6 pr-3 py-1.5 border-b border-line bg-panel">
        <div className="flex items-baseline gap-3">
          <h1 className="m-0 text-[18px] font-bold text-ink">Greybox</h1>
          <span className="text-[14px] text-mute">Prototype</span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button type="button" role="switch" aria-checked={trayMode} onClick={() => {
              if (!trayMode) handleNodeSelect(null); // the trays open where the details card sits
              setTrayMode(!trayMode);
            }} className={headerButton}>
            Tray mode
            <span className="switch" />
          </button>
          <button type="button" onClick={() => setLightMode((v) => !v)} className={headerButton} title={lightMode ? "Switch to dark mode" : "Switch to light mode"}>
            {lightMode ? "Light mode" : "Dark mode"}
          </button>
          <button type="button" aria-pressed={colorblindMode} onClick={() => setColorblindMode((v) => !v)} className={`${headerButton} ${colorblindMode ? "!text-ink underline underline-offset-4" : ""}`}>
            Colorblind mode
          </button>

          {/* Commits button + popover */}
          <div ref={commitsRef} className="relative">
            <button type="button" aria-expanded={commitsOpen} onClick={() => setCommitsOpen((v) => !v)} className={headerButton}>
              Changelog
            </button>

            {commitsOpen && (
              <div className="absolute right-0 top-11 w-80 max-[860px]:fixed max-[860px]:inset-x-4 max-[860px]:top-4 max-[860px]:w-auto max-[860px]:max-h-[calc(100vh-2rem)] max-[860px]:overflow-y-auto bg-panel border border-line rounded-md shadow-2xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-line">
                  <p className="text-sm font-semibold text-ink">Recent changes</p>
                  <p className="text-[14px] text-mute mt-0.5">Last 5 commits</p>
                </div>
                <div className="divide-y divide-line">
                  {commits.length === 0 ? (
                    <p className="px-4 py-3 text-[14px] text-mute">Loading…</p>
                  ) : (
                    commits.map((c) => (
                      <div key={c.hash} className="px-4 py-2.5 flex items-center gap-3">
                        <span className="shrink-0 font-mono text-[14px] text-mute mt-0.5">{c.hash}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] text-ink leading-snug">{c.message}</p>
                          <p className="text-[14px] text-mute mt-0.5">{c.date}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Roadmap */}
                <div className="border-t border-line">
                  <div className="px-4 py-3 border-b border-line">
                    <p className="text-sm font-semibold text-ink">Roadmap</p>
                  </div>
                  <div className="px-4 py-2.5 space-y-2">
                    {[
                      { label: "Add other domains", done: false },
                      { label: "Writing", done: false, active: true },
                    ].map(({ label, done, active }) => (
                      <div key={label} className="flex items-center gap-2.5">
                        <span className={`shrink-0 w-1.5 h-1.5 rounded-full ${done ? "bg-accent-output" : active ? "bg-accent-decision" : "bg-raised"}`} />
                        <span className={`text-[14px] leading-none ${done ? "text-mute line-through" : active ? "text-ink" : "text-mute"}`}>{label}</span>
                        {active && <span className="text-[14px] leading-none text-[var(--text-decision)]">In progress</span>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Info button + popover */}
          <div ref={infoRef} className="relative">
          <button type="button" aria-label="How to use Greybox" aria-expanded={infoOpen} onClick={() => setInfoOpen((v) => !v)} className={`${headerButton} min-w-[44px] justify-center`}>
            ?
          </button>

          {infoOpen && (
            <div className="absolute right-0 top-11 w-80 max-[860px]:fixed max-[860px]:inset-x-4 max-[860px]:top-4 max-[860px]:w-auto max-[860px]:max-h-[calc(100vh-2rem)] max-[860px]:overflow-y-auto bg-panel border border-line rounded-md shadow-2xl z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-line">
                <p className="text-sm font-semibold text-ink">How to use Greybox</p>
                <p className="text-[14px] text-mute mt-0.5">A visual code reasoning prototype</p>
              </div>

              <div className="p-4 space-y-4">
                {[
                  {
                    step: "1",
                    title: "Submit code or a question",
                    body: "Paste any code snippet into the left panel, or describe a coding concept. Greybox will generate working code and analyze it.",
                  },
                  {
                    step: "2",
                    title: "Explore the node map",
                    body: "The center panel shows your code as a graph. Each node is a logical block — click any node to inspect its variables, assumptions, and decisions.",
                  },
                  {
                    step: "3",
                    title: "Read the annotated code",
                    body: "The left panel highlights which lines belong to which node. Colored borders show scope (◈), process (■), output (◉), and decision (⟐) blocks.",
                  },
                  {
                    step: "4",
                    title: "Review concepts",
                    body: "Open the Concepts panel on the right to see programming principles extracted from your code. Filter by difficulty and click a snippet to jump to it in the code.",
                  },
                ].map(({ step, title, body }) => (
                  <div key={step} className="flex gap-3">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-raised border border-edge flex items-center justify-center text-[14px] font-mono text-mute">
                      {step}
                    </span>
                    <div>
                      <p className="text-[14px] font-semibold text-ink mb-0.5">{title}</p>
                      <p className="text-[14px] text-mute leading-relaxed">{body}</p>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          )}
        </div>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden max-[860px]:flex-col max-[860px]:overflow-visible">

        {/* Left panel — always visible, resizable */}
        <div className="shrink-0 flex max-[860px]:!w-full max-[860px]:min-h-[420px]" style={{ width: panelWidth }}>
          <div className="flex-1 flex flex-col bg-panel overflow-hidden">
            {currentAnalysis ? (
              <>
                {/* Header */}
                <div className="flex items-center justify-between pl-6 pr-3 pt-2 shrink-0">
                  <h2 className="m-0 text-[15px] font-semibold text-ink">Your code</h2>
                  <button type="button" onClick={handleNew} className="min-h-[44px] px-3 text-[14px] text-ink underline underline-offset-2 hover:no-underline">
                    New
                  </button>
                </div>

                <CodePanel
                  submittedCode={submittedCode}
                  analysis={currentAnalysis}
                  selectedNodeId={selectedNodeId}
                  onNodeSelect={handleNodeSelect}
                  highlightedVariable={highlightedVariable}
                  colorblindMode={colorblindMode}
                  scrollTrigger={codePanelScrollTrigger}
                  scrollToNodeId={codePanelScrollNodeId}
                />
              </>
            ) : (
              <ChatInput onSubmit={handleSubmit} onStop={handleStop} isLoading={isLoading} variant="side" />
            )}
          </div>
          {/* Resize handle */}
          <div
            className="resize-handle"
            onMouseDown={handlePanelDragStart}
          />
        </div>

        {/* Main workspace */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden max-[860px]:flex-none max-[860px]:overflow-visible">
          {currentAnalysis ? (
            <div
              ref={mapContainerRef}
              className="relative flex-1 overflow-hidden bg-canvas max-[860px]:flex max-[860px]:flex-col max-[860px]:gap-3 max-[860px]:p-4"
            >
              {mapDimensions && (
                <>
                  <div className="absolute inset-0 max-[860px]:relative max-[860px]:order-1 max-[860px]:h-[560px]">
                    <NodeMap
                      nodes={currentAnalysis.nodes}
                      edges={currentAnalysis.edges}
                      selectedNodeId={selectedNodeId}
                      onNodeSelect={handleNodeSelect}
                      width={mapDimensions.width}
                      height={stageWidth < 700 ? Math.min(mapDimensions.height, 560) : mapDimensions.height}
                      reservedRight={reservedRight}
                    />
                  </div>
                  <MiniMap
                    nodes={currentAnalysis.nodes}
                    edges={currentAnalysis.edges}
                    selectedNodeId={selectedNodeId}
                    onNodeSelect={handleNodeSelect}
                    defaultCollapsed={mapDimensions.width - reservedRight < 600}
                  />
                </>
              )}

              <NodeInspector
                node={selectedNode}
                parallelWith={parallelWith}
                docked={stageWidth < 700}
                onClose={() => { setSelectedNodeId(null); setHighlightedVariable(null); }}
                onVariableClick={setHighlightedVariable}
                activeVariable={highlightedVariable}
              />

              {/* Floating trays — only in tray mode */}
              {trayMode && (
                <>
                  <FloatingTray
                    title="Concepts"
                    isMinimized={conceptsTrayMin}
                    onToggleMinimize={() => setConceptsTrayMin((v) => !v)}
                    pos={conceptsTrayPos}
                    onPosChange={setConceptsTrayPos}
                    width={300}
                  >
                    <ConceptsSidebar
                      panelId="concepts"
                      concepts={allConcepts}
                      isOpen={true}
                      onToggle={() => {}}
                      width={300}
                      onDragStart={() => {}}
                      selectedNodeId={selectedNodeId}
                      onNodeSelect={handleNodeSelect}
                      onScrollRequest={() => setCodePanelScrollTrigger((v) => v + 1)}
                      onCardExpand={() => {}}
                      onPanelDragStart={() => {}}
                      onPanelDragOver={() => {}}
                      onPanelDrop={() => {}}
                      isTray
                    />
                  </FloatingTray>

                  <FloatingTray
                    title="Critique"
                    isMinimized={critiqueTrayMin}
                    onToggleMinimize={() => setCritiqueTrayMin((v) => !v)}
                    pos={critiqueTrayPos}
                    onPosChange={setCritiqueTrayPos}
                    width={300}
                  >
                    <CritiquePanel
                      panelId="critique"
                      critiques={currentAnalysis.critiques ?? []}
                      language={currentAnalysis.language ?? "javascript"}
                      isOpen={true}
                      onToggle={() => {}}
                      width={300}
                      onDragStart={() => {}}
                      onPanelDragStart={() => {}}
                      onPanelDragOver={() => {}}
                      onPanelDrop={() => {}}
                      onSelectNode={(nodeId) => { handleNodeSelect(nodeId); setCodePanelScrollTrigger((t) => t + 1); }}
                      onExpand={() => {}}
                      isTray
                    />
                  </FloatingTray>
                </>
              )}

              {/* Collapsible explanation banner */}
              <div ref={summaryRef} className="absolute top-4 left-4 w-[200px] max-h-[calc(100%-2rem)] overflow-y-auto bg-panel border border-edge rounded-md shadow-2xl max-[860px]:static max-[860px]:w-full max-[860px]:order-0">
                <button
                  type="button"
                  aria-expanded={!explanationCollapsed}
                  onClick={() => setExplanationCollapsed((v) => !v)}
                  className="w-full min-h-[44px] px-3.5 flex items-center justify-between text-[14px] font-semibold text-ink hover:bg-raised transition-colors"
                >
                  Summary
                  <Chevron open={!explanationCollapsed} />
                </button>
                {!explanationCollapsed && (
                  <p className="m-0 px-3.5 pb-3.5 text-[14px] leading-[21px] text-soft">{shortExplanation}</p>
                )}
              </div>
            </div>
          ) : errorMessage ? (
            /* Error state */
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center max-w-sm space-y-5 animate-fade-in">
                <p className="text-[80px] font-bold leading-none tracking-tighter text-mute">500</p>
                <div>
                  <p className="text-sm font-semibold text-ink mb-1">Analysis failed</p>
                  <p className="text-[14px] text-mute leading-[21px]">{errorMessage}</p>
                </div>
                <button
                  onClick={handleNew}
                  className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded border border-edge text-[14px] text-soft hover:text-ink hover:border-edge transition-colors"
                >
                  Paste new code
                </button>
              </div>
            </div>
          ) : (
            <StartScreen isLoading={isLoading} />
          )}
        </div>

        {/* Orderable sidebars — hidden in tray mode */}
        {!trayMode && panelOrder.map((panelId) => {
          if (panelId === 'concepts') return (
            <ConceptsSidebar
              key="concepts"
              panelId="concepts"
              concepts={allConcepts}
              isOpen={conceptsOpen}
              onToggle={() => setConceptsOpen(!conceptsOpen)}
              width={conceptsWidth}
              onDragStart={handleConceptsDragStart}
              selectedNodeId={selectedNodeId}
              onNodeSelect={handleNodeSelect}
              onScrollRequest={() => setCodePanelScrollTrigger((v) => v + 1)}
              onCardExpand={() => setCritiqueOpen(false)}
              onPanelDragStart={handlePanelReorderDragStart}
              onPanelDragOver={handlePanelReorderDragOver}
              onPanelDrop={handlePanelReorderDrop}
            />
          );
          if (panelId === 'critique') return (
            <CritiquePanel
              key="critique"
              panelId="critique"
              critiques={currentAnalysis?.critiques ?? []}
              language={currentAnalysis?.language ?? "javascript"}
              isOpen={critiqueOpen}
              onToggle={() => setCritiqueOpen((v) => !v)}
              width={critiqueWidth}
              onDragStart={handleCritiqueDragStart}
              onPanelDragStart={handlePanelReorderDragStart}
              onPanelDragOver={handlePanelReorderDragOver}
              onPanelDrop={handlePanelReorderDrop}
              onSelectNode={(nodeId) => { handleNodeSelect(nodeId); setCodePanelScrollTrigger((t) => t + 1); }}
              onExpand={() => setConceptsOpen(false)}
            />
          );
          return null;
        })}
      </div>
    </div>
  );
}
