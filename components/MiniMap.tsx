"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as d3 from "d3";
import { CodeNode, CodeEdge } from "@/lib/types";
import { Chevron, MINI_SHAPE } from "@/components/NodeGlyph";

interface MiniMapProps {
  nodes: CodeNode[];
  edges: CodeEdge[];
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string) => void;
  defaultCollapsed?: boolean;
}

export default function MiniMap({ nodes, edges, selectedNodeId, onNodeSelect, defaultCollapsed = false }: MiniMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 200;
  const H = 132;

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  // Fold away when the map gets too narrow for both, and come back when there is room
  useEffect(() => setCollapsed(defaultCollapsed), [defaultCollapsed]);

  // Drag state — default to bottom-left so it doesn't clash with NodeInspector on the right
  const [pos, setPos] = useState({ bottom: 16, left: 16 });
  const isDragging = useRef(false);
  const dragStart = useRef({ mouseX: 0, mouseY: 0, bottom: 16, left: 16 });

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    dragStart.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      bottom: pos.bottom,
      left: pos.left,
    };
  }, [pos]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const dx = e.clientX - dragStart.current.mouseX;
      const dy = e.clientY - dragStart.current.mouseY;
      setPos({
        left: Math.max(0, dragStart.current.left + dx),
        bottom: Math.max(0, dragStart.current.bottom - dy),
      });
    };
    const onMouseUp = () => { isDragging.current = false; };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // Simple layout: vertical layers
    const adj = new Map<string, string[]>();
    const inDeg = new Map<string, number>();
    nodes.forEach((n) => { adj.set(n.id, []); inDeg.set(n.id, 0); });
    edges.forEach((e) => {
      adj.get(e.source)?.push(e.target);
      inDeg.set(e.target, (inDeg.get(e.target) || 0) + 1);
    });

    const layers: string[][] = [];
    let queue = nodes.filter((n) => (inDeg.get(n.id) || 0) === 0).map((n) => n.id);
    const visited = new Set<string>();

    while (queue.length > 0) {
      layers.push([...queue]);
      queue.forEach((id) => visited.add(id));
      const next: string[] = [];
      queue.forEach((id) => {
        (adj.get(id) || []).forEach((t) => {
          if (!visited.has(t)) {
            inDeg.set(t, (inDeg.get(t) || 0) - 1);
            if (inDeg.get(t) === 0) next.push(t);
          }
        });
      });
      queue = next;
    }
    nodes.forEach((n) => { if (!visited.has(n.id)) { layers.push([n.id]); visited.add(n.id); } });

    const nodePositions = new Map<string, { x: number; y: number }>();
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const padX = 30, padY = 18;
    const gapY = layers.length > 1 ? (H - padY * 2) / (layers.length - 1) : 0;

    layers.forEach((layer, li) => {
      const gapX = layer.length > 1 ? (W - padX * 2) / (layer.length - 1) : 0;
      layer.forEach((id, ni) => {
        nodePositions.set(id, {
          x: layer.length === 1 ? W / 2 : padX + ni * gapX,
          y: layers.length === 1 ? H / 2 : padY + li * gapY,
        });
      });
    });

    // Edges
    edges.forEach((e) => {
      const s = nodePositions.get(e.source);
      const t = nodePositions.get(e.target);
      if (!s || !t) return;
      svg.append("line")
        .attr("x1", s.x).attr("y1", s.y)
        .attr("x2", t.x).attr("y2", t.y)
        .style("stroke", "var(--wire)")
        .attr("stroke-width", 1.5);
    });

    // Nodes
    nodePositions.forEach((pos, id) => {
      const node = nodeMap.get(id);
      if (!node) return;
      const isSelected = id === selectedNodeId;
      const g = svg.append("g").attr("transform", `translate(${pos.x}, ${pos.y})`)
        .attr("cursor", "pointer").attr("role", "button").attr("aria-label", `Select ${node.label}`)
        .on("click", () => onNodeSelect(id));
      g.append("rect").attr("x", -14).attr("y", -12).attr("width", 28).attr("height", 24).attr("fill", "transparent");
      g.append("path").attr("class", `block-face ${isSelected ? "is-selected" : ""}`).attr("d", MINI_SHAPE[node.type]).attr("transform", "scale(0.5) translate(-22, -13)")
        .style("--face", `var(--accent-${node.type})`).style("--rim", 2).style("--rim-on", 4);
    });
  }, [nodes, edges, selectedNodeId, onNodeSelect]);

  if (nodes.length === 0) return null;

  return (
    <div
      className="absolute rounded-md overflow-hidden border border-edge bg-panel shadow-2xl select-none max-[860px]:hidden"
      style={{ bottom: pos.bottom, left: pos.left }}
    >
      <div
        className="pl-3.5 bg-raised flex items-center justify-between cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
      >
        <span className="text-[14px] font-semibold text-ink">Minimap</span>
        <button
          type="button"
          aria-expanded={!collapsed}
          className="w-11 h-11 flex items-center justify-center text-soft hover:text-ink"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand minimap" : "Collapse minimap"}
        >
          <Chevron open={!collapsed} />
        </button>
      </div>
      <svg ref={svgRef} width={W} height={H} style={{ display: collapsed ? "none" : "block" }} />
    </div>
  );
}
