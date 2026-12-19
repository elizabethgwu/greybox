"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as d3 from "d3";
import { CodeNode, CodeEdge, NODE_CONFIG, NodeType } from "@/lib/types";

interface NodeMapProps {
  nodes: CodeNode[];
  edges: CodeEdge[];
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string | null) => void;
  width: number;
  height: number;
  /** Space on the right covered by the details card or trays, kept clear when fitting. */
  reservedRight?: number;
}

interface LayoutNode extends CodeNode {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
}

interface Band { left: number; right: number; top: number; bottom: number; labelX: number }
interface Layer { ids: string[]; top: number; bottom: number }
interface Layout {
  nodes: LayoutNode[];
  layers: Layer[];
  layerOf: Map<string, number>;
  bands: Band[];
  left: number;
  right: number;
  bottom: number;
}

const DEPTH = 10;       // thickness of a block's underside
const LAYER_GAP = 60;
const NODE_GAP = 60;
const LOOP_SPACE = 90;      // room beside a block for its "Repeats" label
const MAX_EDGE_LABEL = 230;
const FONT = '"DM Sans", system-ui, sans-serif';
const SUMMARY_SPACE = 232; // top-left area covered by the summary

let measureCtx: CanvasRenderingContext2D | null = null;
function textWidth(text: string, font: string): number {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return text.length * 9;
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
}

/** Breaks a label into at most two lines so long names stay readable. */
function wrapLabel(label: string): string[] {
  const clip = (s: string) => (s.length > 24 ? s.slice(0, 23).trimEnd() + "…" : s);
  if (label.length <= 18) return [label];
  const words = label.split(/\s+/);
  let best = 0;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  if (!best) return [clip(label)];
  return [clip(words.slice(0, best).join(" ")), clip(words.slice(best).join(" "))];
}

function measureNode(node: CodeNode): { w: number; h: number; lines: string[] } {
  const lines = wrapLabel(node.label);
  const text = Math.max(...lines.map((l) => textWidth(l, `700 16px ${FONT}`))) + 22;
  const extra = (lines.length - 1) * 20;
  if (node.type === "decision") return { lines, w: Math.max(250, Math.ceil(text + 130)), h: 108 + extra * 2 };
  return { lines, w: Math.max(200, Math.ceil(text + 56)), h: 60 + extra };
}

function computeLayout(nodes: CodeNode[], edges: CodeEdge[]): Layout {
  const ids = new Set(nodes.map((n) => n.id));
  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();
  nodes.forEach((n) => { adj.set(n.id, []); inDeg.set(n.id, 0); });
  edges.forEach((e) => {
    if (!ids.has(e.source) || !ids.has(e.target)) return;
    adj.get(e.source)!.push(e.target);
    inDeg.set(e.target, inDeg.get(e.target)! + 1);
  });

  const order: string[][] = [];
  const visited = new Set<string>();
  let queue = nodes.filter((n) => !inDeg.get(n.id)).map((n) => n.id);
  while (queue.length > 0) {
    order.push(queue);
    queue.forEach((id) => visited.add(id));
    const next: string[] = [];
    queue.forEach((id) => adj.get(id)!.forEach((target) => {
      if (visited.has(target)) return;
      inDeg.set(target, inDeg.get(target)! - 1);
      if (inDeg.get(target) === 0) next.push(target);
    }));
    queue = next;
  }
  nodes.forEach((n) => { if (!visited.has(n.id)) order.push([n.id]); });

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const placed: LayoutNode[] = [];
  const layers: Layer[] = [];
  const layerOf = new Map<string, number>();
  const bands: Band[] = [];
  let y = 0;

  order.forEach((layerIds, li) => {
    // Keep blocks that run in parallel next to each other
    const firstSeen = new Map<string, number>();
    layerIds.forEach((id, i) => {
      const key = byId.get(id)!.parallelGroupId ?? id;
      if (!firstSeen.has(key)) firstSeen.set(key, i);
    });
    const sorted = layerIds
      .map((id) => ({ ...byId.get(id)!, ...measureNode(byId.get(id)!) }))
      .sort((a, b) => firstSeen.get(a.parallelGroupId ?? a.id)! - firstSeen.get(b.parallelGroupId ?? b.id)!);

    const groups = d3.group(sorted.filter((n) => n.parallelGroupId), (n) => n.parallelGroupId!);
    const banded = Array.from(groups.values()).filter((g) => g.length > 1);
    const padTop = banded.length ? 40 : 0;
    const padBottom = banded.length ? 18 : 0;
    const rowHeight = Math.max(...sorted.map((n) => n.h)) + DEPTH;
    const centerY = y + padTop + (rowHeight - DEPTH) / 2;

    const gapAfter = (n: CodeNode) => NODE_GAP + (n.loop ? LOOP_SPACE : 0);
    const rowWidth = d3.sum(sorted, (n, i) => n.w + (i < sorted.length - 1 ? gapAfter(n) : 0));
    let x = -rowWidth / 2;
    const row = sorted.map((n): LayoutNode => {
      const item = { ...n, x: x + n.w / 2, y: centerY };
      x += n.w + gapAfter(n);
      return item;
    });
    banded.forEach((group) => {
      const members = row.filter((n) => group.some((g) => g.id === n.id));
      const first = members[0];
      const last = members[members.length - 1];
      bands.push({
        left: first.x - first.w / 2 - 24, right: last.x + last.w / 2 + 24 + (last.loop ? LOOP_SPACE : 0),
        top: y, bottom: y + padTop + rowHeight + padBottom,
        labelX: (first.x + first.w / 2 + members[1].x - members[1].w / 2) / 2,
      });
    });

    const bottom = y + padTop + rowHeight + padBottom;
    layers.push({ ids: layerIds, top: y, bottom });
    layerIds.forEach((id) => layerOf.set(id, li));
    placed.push(...row);
    y = bottom + LAYER_GAP;
  });

  const hasSkips = edges.some((e) => (layerOf.get(e.target) ?? 0) - (layerOf.get(e.source) ?? 0) > 1);
  return {
    nodes: placed, layers, layerOf, bands,
    left: Math.min(...placed.map((n) => n.x - n.w / 2), ...bands.map((b) => b.left)),
    right: Math.max(...placed.map((n) => n.x + n.w / 2 + (n.loop ? LOOP_SPACE : 0)), ...bands.map((b) => b.right)) + (hasSkips ? 48 : 0),
    bottom: y - LAYER_GAP,
  };
}

function shapePath(type: NodeType, w: number, h: number): string {
  const a = w / 2;
  const b = h / 2;
  switch (NODE_CONFIG[type].shape) {
    case "hexagon": return `M${-a} 0L${-a + 22} ${-b}H${a - 22}L${a} 0L${a - 22} ${b}H${-a + 22}Z`;
    case "diamond": return `M${-a} 0L0 ${-b}L${a} 0L0 ${b}Z`;
    case "rectangle": return `M${-a} ${-b}H${a}V${b}H${-a}Z`;
    case "rounded-rect": return `M${-a + b} ${-b}H${a - b}A${b} ${b} 0 0 1 ${a - b} ${b}H${-a + b}A${b} ${b} 0 0 1 ${-a + b} ${-b}Z`;
  }
}

function undersidePath(type: NodeType, w: number, h: number): string {
  const a = w / 2;
  const b = h / 2;
  const t = DEPTH;
  switch (NODE_CONFIG[type].shape) {
    case "hexagon": return `M${-a} 0V${t}L${-a + 22} ${b + t}H${a - 22}L${a} ${t}V0Z`;
    case "diamond": return `M${-a} 0V${t}L0 ${b + t}L${a} ${t}V0Z`;
    case "rectangle": return `M${-a} 0V${b + t}H${a}V0Z`;
    case "rounded-rect": return `M${-a} 0V${t}A${b} ${b} 0 0 0 ${-a + b} ${b + t}H${a - b}A${b} ${b} 0 0 0 ${a} ${t}V0Z`;
  }
}

type Group = d3.Selection<SVGGElement, unknown, null, undefined>;

function drawIcon(g: Group, type: NodeType) {
  if (type === "process") { g.append("path").attr("d", "M3 3H17V17H3Z").attr("fill", "currentColor"); return; }
  if (type === "output") {
    g.append("circle").attr("cx", 10).attr("cy", 10).attr("r", 8).attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", 1.8);
    g.append("circle").attr("cx", 10).attr("cy", 10).attr("r", 4.4).attr("fill", "currentColor");
    return;
  }
  g.append("path").attr("d", "M10 1.5L18.5 10L10 18.5L1.5 10Z").attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", 1.8);
  if (type === "scope") g.append("path").attr("d", "M10 6L14 10L10 14L6 10Z").attr("fill", "currentColor");
  else g.append("circle").attr("cx", 10).attr("cy", 10).attr("r", 2.2).attr("fill", "currentColor");
}

const clipTo = (text: string, max: number, font: string) => {
  if (textWidth(text, font) <= max) return text;
  let cut = text;
  while (cut.length > 1 && textWidth(cut + "…", font) > max) cut = cut.slice(0, -1);
  return cut.trimEnd() + "…";
};

export default function NodeMap({
  nodes, edges, selectedNodeId, onNodeSelect, width, height, reservedRight = 0,
}: NodeMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const userMovedRef = useRef(false);
  const refocusRef = useRef<string | null>(null);

  // Enrichment replaces the analysis object but keeps these arrays, so the layout is stable.
  const layout = useMemo(() => (nodes.length ? computeLayout(nodes, edges) : null), [nodes, edges]);

  const fitTransform = useCallback(() => {
    if (!layout) return d3.zoomIdentity;
    const mapWidth = layout.right - layout.left;
    const free = Math.max(width - reservedRight, Math.min(width, 440));
    const scale = Math.max(0.7, Math.min(1, (free - 32) / mapWidth, (height - 90) / layout.bottom));
    let left = Math.max(16, (free - mapWidth * scale) / 2);
    // Nudge the map right so its first row clears the summary, or start below it if there's no room
    const first = layout.nodes.filter((n) => layout.layerOf.get(n.id) === 0);
    const firstOffset = (Math.min(...first.map((n) => n.x - n.w / 2)) - layout.left) * scale;
    const room = Math.max(0, free - 8 - (left + mapWidth * scale));
    if (width > 700) left += Math.min(room, Math.max(0, SUMMARY_SPACE - (left + firstOffset)));
    const belowSummary = width > 700 && left + firstOffset < SUMMARY_SPACE - 12;
    const y = belowSummary ? 156 : Math.max(40, Math.min(64, (height - layout.bottom * scale) / 2));
    return d3.zoomIdentity.translate(left - layout.left * scale, y).scale(scale);
  }, [layout, width, height, reservedRight]);

  // Pan and zoom
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 3])
      .on("zoom", (event) => {
        if (event.sourceEvent) userMovedRef.current = true;
        svg.select(".world").attr("transform", event.transform.toString());
      });
    svg.call(zoom);
    zoomRef.current = zoom;
    return () => { svg.on(".zoom", null); };
  }, []);

  useEffect(() => { userMovedRef.current = false; }, [layout]);

  useEffect(() => {
    if (!svgRef.current || !zoomRef.current || userMovedRef.current) return;
    d3.select(svgRef.current).call(zoomRef.current.transform, fitTransform());
  }, [fitTransform]);

  const zoomBy = (factor: number) => {
    if (!svgRef.current || !zoomRef.current) return;
    userMovedRef.current = true;
    d3.select(svgRef.current).call(zoomRef.current.scaleBy, factor);
  };
  const fit = () => {
    if (!svgRef.current || !zoomRef.current) return;
    userMovedRef.current = false;
    d3.select(svgRef.current).call(zoomRef.current.transform, fitTransform());
  };

  useEffect(() => {
    if (!svgRef.current || !layout) return;
    const world = d3.select(svgRef.current).select<SVGGElement>(".world");
    world.selectAll("*").remove();
    const nodeMap = new Map(layout.nodes.map((n) => [n.id, n]));

    // Parallel bands sit behind everything
    layout.bands.forEach((b) => {
      world.append("rect")
        .attr("x", b.left).attr("y", b.top).attr("width", b.right - b.left).attr("height", b.bottom - b.top).attr("rx", 6)
        .attr("stroke-width", 1.5).attr("stroke-dasharray", "6 4")
        .style("fill", "color-mix(in srgb, var(--accent-process) 7%, transparent)").style("stroke", "var(--text-process)");
    });

    // ── Arrows ────────────────────────────────────────────────────
    const valid = edges.filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target) && e.source !== e.target);
    const outDeg = d3.rollup(valid, (v) => v.length, (e) => e.source);
    const inDeg = d3.rollup(valid, (v) => v.length, (e) => e.target);
    let lanes = 0;
    const labelFont = `400 14px ${FONT}`;
    // How far right a block reaches, counting its loop label and the arrow labels above it
    const reach = (n: LayoutNode) => Math.max(
      n.x + n.w / 2 + (n.loop ? LOOP_SPACE : 0),
      n.x + 12 + Math.min(MAX_EDGE_LABEL, textWidth(valid.filter((e) => e.target === n.id && e.label).map((e) => e.label).join(", "), labelFont)),
    );
    const routes = valid.map((edge) => {
      const s = nodeMap.get(edge.source)!;
      const t = nodeMap.get(edge.target)!;
      const sl = layout.layerOf.get(s.id)!;
      const tl = layout.layerOf.get(t.id)!;
      const y1 = s.y + s.h / 2 + DEPTH + 2;
      const y2 = t.y - t.h / 2 - 4;
      let d: string;
      if (tl === sl + 1) {
        const mid = (layout.layers[sl].bottom + layout.layers[tl].top) / 2;
        d = Math.abs(s.x - t.x) < 1 ? `M${s.x} ${y1}V${y2 - 8}` : `M${s.x} ${y1}V${mid}H${t.x}V${y2 - 8}`;
      } else {
        // Skips layers: go around the side instead of passing behind other blocks
        const between = layout.nodes.filter((n) => {
          const l = layout.layerOf.get(n.id)!;
          return l >= Math.min(sl, tl) && l <= Math.max(sl, tl);
        });
        const lane = Math.max(...between.map(reach), ...layout.bands.map((b) => b.right)) + 24 + lanes++ * 14;
        d = `M${s.x} ${y1}V${layout.layers[sl].bottom + 14}H${lane}V${layout.layers[tl].top - 30}H${t.x}V${y2 - 8}`;
      }
      const connected = !!selectedNodeId && (edge.source === selectedNodeId || edge.target === selectedNodeId);
      return { edge, s, t, sl, tl, y2, d, connected };
    });

    const arrowsG = world.append("g").attr("pointer-events", "none");
    routes.slice().sort((a, b) => +a.connected - +b.connected).forEach(({ t, y2, d, connected }) => {
      const color = connected ? "var(--wire-on)" : "var(--wire)";
      arrowsG.append("path").attr("d", d).attr("fill", "none").attr("stroke-width", 2)
        .attr("stroke-dasharray", connected ? null : "6 4").style("stroke", color);
      arrowsG.append("path").attr("d", `M${t.x - 6} ${y2 - 10}L${t.x} ${y2}L${t.x + 6} ${y2 - 10}Z`).style("fill", color);
    });

    // Labels sit beside the arrow: at the target, or at the source when the target has several arrows
    const labels = new Map<string, { x: number; y: number; texts: string[] }>();
    routes.forEach(({ edge, s, t, sl, tl }) => {
      if (!edge.label) return;
      const atSource = inDeg.get(t.id)! > 1 && outDeg.get(s.id) === 1;
      const key = atSource ? `s:${s.id}` : `t:${t.id}`;
      const place = atSource
        ? { x: s.x + 12, y: layout.layers[sl].bottom + 14 }
        : { x: t.x + 12, y: layout.layers[tl].top - 15 };
      const entry = labels.get(key) ?? { ...place, texts: [] };
      if (!entry.texts.includes(edge.label)) entry.texts.push(edge.label);
      labels.set(key, entry);
    });
    const labelsG = world.append("g").attr("pointer-events", "none");
    labels.forEach(({ x, y, texts }) => {
      const full = texts.join(", ");
      const text = labelsG.append("text").attr("x", x).attr("y", y).attr("dominant-baseline", "central")
        .attr("font-size", 14).attr("font-family", FONT).style("fill", "var(--soft)")
        .style("stroke", "var(--canvas)").attr("stroke-width", 5).attr("stroke-linejoin", "round").attr("paint-order", "stroke")
        .text(clipTo(full, MAX_EDGE_LABEL, labelFont));
      text.append("title").text(full);
    });

    layout.bands.forEach((b) => {
      world.append("text").attr("x", b.labelX).attr("y", b.top + 22).attr("text-anchor", "middle")
        .attr("font-size", 14).attr("font-family", FONT).attr("pointer-events", "none")
        .style("fill", "var(--text-process)").text("Runs at the same time");
    });

    // ── Blocks ────────────────────────────────────────────────────
    layout.nodes.forEach((node) => {
      const selected = node.id === selectedNodeId;
      const color = `var(--accent-${node.type})`;
      const toggle = () => onNodeSelect(selected ? null : node.id);
      const g = world.append("g")
        .attr("class", "map-node").attr("data-node", node.id)
        .attr("transform", `translate(${node.x}, ${node.y})`)
        .attr("role", "button").attr("tabindex", 0).attr("aria-pressed", String(selected))
        .attr("aria-label", `${node.label}, ${NODE_CONFIG[node.type].label.toLowerCase()}${node.loop ? ", repeats" : ""}`)
        .on("click", (event) => { event.stopPropagation(); toggle(); })
        .on("keydown", (event: KeyboardEvent) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          refocusRef.current = node.id;
          toggle();
        });

      g.append("path").attr("d", undersidePath(node.type, node.w, node.h))
        .style("fill", `color-mix(in srgb, ${color} var(--depth), black)`);
      g.append("path").attr("class", "node-face").attr("d", shapePath(node.type, node.w, node.h))
        .attr("stroke-width", 3).attr("stroke-linejoin", "round")
        .style("fill", color).style("stroke", selected ? "var(--wire-on)" : "transparent");

      const textG = g.append("g").attr("pointer-events", "none").style("color", "var(--on-accent)");
      const top = -((node.lines.length * 20 + 18) / 2) + 10;
      node.lines.forEach((line, i) => {
        const lineY = top + i * 20;
        const lineW = textWidth(line, `700 16px ${FONT}`);
        const iconSpace = i === 0 ? 22 : 0;
        if (i === 0) {
          drawIcon(textG.append("g").attr("transform", `translate(${-(lineW + iconSpace) / 2}, ${lineY - 7.5}) scale(0.75)`), node.type);
        }
        textG.append("text").attr("x", iconSpace / 2).attr("y", lineY).attr("text-anchor", "middle").attr("dominant-baseline", "central")
          .attr("font-size", 16).attr("font-weight", 700).attr("font-family", FONT).attr("fill", "currentColor").text(line);
      });
      const typeName = NODE_CONFIG[node.type].label;
      textG.append("text").attr("y", top + node.lines.length * 20 - 1).attr("text-anchor", "middle").attr("dominant-baseline", "central")
        .attr("font-size", 14).attr("font-family", FONT).attr("fill", "currentColor")
        .text(typeName[0] + typeName.slice(1).toLowerCase());
      g.append("title").text(node.label);

      if (node.loop) {
        const loopG = g.append("g").attr("pointer-events", "none").attr("transform", `translate(${node.w / 2 + 18}, 0)`).style("color", "var(--text-process)");
        loopG.append("path").attr("d", "M6.5 -4A8 8 0 1 0 8 0").attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", 2);
        loopG.append("path").attr("d", "M9.5 -10V-2.5H2Z").attr("fill", "currentColor");
        loopG.append("text").attr("x", 16).attr("dominant-baseline", "central").attr("font-size", 14).attr("font-family", FONT).attr("fill", "currentColor").text("Repeats");
      }
      if (refocusRef.current === node.id) {
        refocusRef.current = null;
        g.node()?.focus();
      }
    });
  }, [layout, edges, selectedNodeId, onNodeSelect]);

  const zoomButton = "min-w-[44px] h-11 px-2 text-[16px] text-soft hover:text-ink hover:bg-raised transition-colors";
  return (
    <>
      <svg
        ref={svgRef} width="100%" height="100%" className="block cursor-grab active:cursor-grabbing"
        role="group" aria-label="Map of your code" onClick={() => onNodeSelect(null)}
      >
        <g className="world" />
      </svg>
      <div className="absolute bottom-4 right-4 flex bg-panel border border-edge rounded-md overflow-hidden">
        <button type="button" aria-label="Zoom out" className={zoomButton} onClick={() => zoomBy(1 / 1.2)}>−</button>
        <button type="button" aria-label="Fit map" className={zoomButton} onClick={fit}>Fit</button>
        <button type="button" aria-label="Zoom in" className={zoomButton} onClick={() => zoomBy(1.2)}>+</button>
      </div>
    </>
  );
}
