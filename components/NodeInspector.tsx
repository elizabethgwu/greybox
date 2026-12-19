"use client";

import { CodeNode } from "@/lib/types";
import { NodeIcon } from "@/components/NodeGlyph";

interface NodeInspectorProps {
  node: CodeNode | null;
  /** Names of the blocks that run at the same time as this one. */
  parallelWith?: string[];
  /** Sit along the bottom when the map is too narrow for a side card. */
  docked?: boolean;
  onClose: () => void;
  onVariableClick?: (name: string | null) => void;
  activeVariable?: string | null;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="px-[18px] py-3.5 border-t border-line">
      <h3 className="m-0 mb-1.5 text-[14px] leading-5 font-semibold text-mute">{title}</h3>
      <div className="flex flex-col gap-1.5 text-[14px] leading-[21px] text-soft">{children}</div>
    </section>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <strong className="font-semibold text-ink">{name}:</strong> {children}
    </div>
  );
}

export default function NodeInspector({ node, parallelWith = [], docked = false, onClose, onVariableClick, activeVariable }: NodeInspectorProps) {
  if (!node) return null;

  const color = `var(--accent-${node.type})`;
  const textColor = `var(--text-${node.type})`;
  const { startLine, endLine } = node.codeRange;

  return (
    <aside
      aria-label={`Details: ${node.label}`}
      className={`absolute z-40 right-4 ${docked ? "left-4 bottom-20 max-h-[42%]" : "top-4 w-80 max-h-[calc(100%-92px)]"} overflow-y-auto rounded-md border bg-panel shadow-2xl max-[860px]:static max-[860px]:w-full max-[860px]:max-h-none max-[860px]:order-2`}
      style={{ borderColor: color }}
    >
      <div className="flex items-start gap-3 pl-[18px] pr-1.5 py-3.5">
        <span
          className="shrink-0 w-9 h-9 rounded flex items-center justify-center"
          style={{ color: textColor, background: `color-mix(in srgb, ${color} 18%, transparent)` }}
        >
          <NodeIcon type={node.type} size={18} />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="m-0 text-[17px] leading-[22px] font-bold text-ink">{node.label}</h2>
          <div className="text-[14px] leading-5" style={{ color: textColor }}>
            {node.type[0].toUpperCase() + node.type.slice(1)}, {startLine === endLine ? `line ${startLine}` : `lines ${startLine} to ${endLine}`}
          </div>
        </div>
        <button
          type="button"
          aria-label="Close details"
          onClick={onClose}
          className="shrink-0 w-11 h-11 -mt-1 rounded flex items-center justify-center text-soft hover:text-ink hover:bg-raised transition-colors"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2">
            <path d="M2 2L12 12M12 2L2 12" />
          </svg>
        </button>
      </div>

      <p className="m-0 px-[18px] pb-3.5 text-[15px] leading-[23px] text-ink">{node.description}</p>

      {node.variables.length > 0 && (
        <Section title="Variables at this point">
          {node.variables.map((v) => {
            const active = activeVariable === v.name;
            return (
              <button
                key={v.name}
                type="button"
                aria-pressed={active}
                title="Highlight in code"
                onClick={() => onVariableClick?.(active ? null : v.name)}
                className="-mx-2 px-2 py-1 min-h-[32px] flex flex-wrap items-baseline gap-x-2 rounded border text-left hover:bg-raised transition-colors"
                style={{
                  borderColor: active ? "var(--accent-decision)" : "transparent",
                  background: active ? "color-mix(in srgb, var(--accent-decision) 22%, transparent)" : undefined,
                }}
              >
                <code className="break-all" style={{ color: textColor }}>{v.name}</code>
                <span className="break-all">{v.type}{v.value && ` = ${v.value}`}</span>
              </button>
            );
          })}
        </Section>
      )}

      {node.decision && (
        <Section title="Decision made">
          <Fact name="Chose">{node.decision.chose}</Fact>
          <Fact name="Because">{node.decision.because}</Fact>
          {node.decision.alternatives?.map((alt) => (
            <Fact key={alt.option} name="Instead">{alt.option}. {alt.tradeoff}</Fact>
          ))}
        </Section>
      )}

      {node.loop && (
        <Section title="Repeats">
          <Fact name="Pattern">{node.loop.pattern}</Fact>
          <Fact name="Goes over">{node.loop.iterates}</Fact>
          <Fact name="Each pass">{node.loop.body}</Fact>
          {node.loop.complexity && <Fact name="Cost">{node.loop.complexity}</Fact>}
        </Section>
      )}

      {node.parallelGroupId && (
        <Section title="Runs at the same time">
          <div>{parallelWith.length ? `Alongside ${parallelWith.join(" and ")}.` : "Alongside other work in this code."}</div>
        </Section>
      )}

      {node.assumptions.length > 0 && (
        <Section title="Assumptions">
          {node.assumptions.map((a) => (
            <div key={a.text}>
              <div className="text-ink">{a.text}</div>
              {a.reason && <div>{a.reason}</div>}
              {a.alternative && <div>{a.alternative}</div>}
            </div>
          ))}
        </Section>
      )}
    </aside>
  );
}
