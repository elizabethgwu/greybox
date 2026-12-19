"use client";

import { NodeType } from "@/lib/types";
import CatLoader from "@/components/CatLoader";
import { MiniShape, NodeIcon } from "@/components/NodeGlyph";

type Point = [number, number];

const VIEW_TOP = 40;
const CENTER_X = 205;
const THICKNESS = 22;

const BLOCKS: { type: NodeType; y: number; edge: number; name: string; meaning: string; code: string }[] = [
  { type: "scope", y: 124, edge: 345, name: "Scope", meaning: "Sets things up", code: "cart = load(user)" },
  { type: "process", y: 248, edge: 345, name: "Process", meaning: "Does the work", code: "total = sum(cart)" },
  { type: "decision", y: 372, edge: 357, name: "Decision", meaning: "Makes a choice", code: "if not cart:" },
  { type: "output", y: 496, edge: 347, name: "Output", meaning: "Gives the result", code: "return total" },
];

// Rounded end caps, traced clockwise from the top right
const PILL: Point[] = [1, -1].flatMap((side) =>
  Array.from({ length: 19 }, (_, i): Point => {
    const a = ((side === 1 ? 0 : 180) + i * 10) * (Math.PI / 180);
    return [92 * side + 50 * Math.sin(a), -50 * Math.cos(a)];
  })
);

const OUTLINE: Record<NodeType, Point[]> = {
  scope: [[-140, 0], [-92, -56], [92, -56], [140, 0], [92, 56], [-92, 56]],
  process: [[-140, -52], [140, -52], [140, 52], [-140, 52]],
  decision: [[-152, 0], [0, -76], [152, 0], [0, 76]],
  output: PILL,
};

const toPoints = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** A block seen from above, with its sides shaded by the direction they face. */
function Slab({ type, y }: { type: NodeType; y: number }) {
  const color = `var(--accent-${type})`;
  const face = OUTLINE[type].map(([px, py]): Point => [CENTER_X + px, y + py]);
  return (
    <g>
      {face.map((a, i) => {
        const b = face[(i + 1) % face.length];
        if (b[0] >= a[0] - 1e-6) return null; // faces away from the viewer
        const slope = (b[1] - a[1]) / (a[0] - b[0]);
        const light = 0.52 - (0.28 * slope) / (1 + Math.abs(slope));
        const fill = `color-mix(in srgb, ${color} ${Math.round(light * 100)}%, black)`;
        const side: Point[] = [a, b, [b[0], b[1] + THICKNESS], [a[0], a[1] + THICKNESS]];
        return <polygon key={i} points={toPoints(side)} style={{ fill, stroke: fill }} strokeWidth="0.6" />;
      })}
      <polygon points={toPoints(face)} style={{ fill: color }} />
    </g>
  );
}

// The open box, drawn from above
const HALF = 108;
const RIM = 520;
const FLOOR = 606;
const corner = (x: number, y: number, z: number): Point => [CENTER_X + (x - y) * 0.866, z + (x + y) * 0.5];
const wall = (x1: number, y1: number, x2: number, y2: number) =>
  toPoints([corner(x1, y1, RIM), corner(x2, y2, RIM), corner(x2, y2, FLOOR), corner(x1, y1, FLOOR)]);

function OpenBox({ isLoading }: { isLoading: boolean }) {
  return (
    <div className="box-pic">
      <svg
        role="img" viewBox={`0 ${VIEW_TOP} 410 686`} className="absolute inset-0 w-full h-full"
        aria-label="A grey box with four colored shapes lifted out of it: a hexagon, a rectangle, a diamond and a rounded box. A cat stands on top."
      >
        <polygon
          points={toPoints([corner(-HALF, -HALF, FLOOR), corner(HALF, -HALF, FLOOR), corner(HALF, HALF, FLOOR), corner(-HALF, HALF, FLOOR)])}
          fill="#1B1E24"
        />
        <polygon points={wall(-HALF, HALF, -HALF, -HALF)} fill="#2A2E36" stroke="#8E959F" strokeWidth="1.5" />
        <polygon points={wall(-HALF, -HALF, HALF, -HALF)} fill="#343943" stroke="#8E959F" strokeWidth="1.5" />
        <line x1={CENTER_X} x2={CENTER_X} y1="120" y2={FLOOR} stroke="#8E959F" strokeWidth="1.5" strokeDasharray="3 6" />
        <Slab type="output" y={496} />
        <polygon points={wall(-HALF, HALF, HALF, HALF)} fill="#6B727D" fillOpacity="0.93" stroke="#B4BAC3" strokeWidth="1.5" />
        <polygon points={wall(HALF, HALF, HALF, -HALF)} fill="#4B515B" fillOpacity="0.93" stroke="#B4BAC3" strokeWidth="1.5" />
        <Slab type="decision" y={372} />
        <Slab type="process" y={248} />
        <Slab type="scope" y={124} />
      </svg>
      <div className="box-cat"><CatLoader isLoading={isLoading} /></div>
    </div>
  );
}

function KeyItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <svg aria-hidden="true" width="48" height="30" viewBox="0 0 48 30" fill="none" stroke="currentColor" strokeWidth="2" className="text-mute">
        {children}
      </svg>
      {label}
    </li>
  );
}

export default function StartScreen({ isLoading }: { isLoading: boolean }) {
  return (
    <div className="flex-1 min-w-0 overflow-y-auto bg-canvas">
      <div className="min-h-full flex flex-wrap items-center content-center gap-x-6 gap-y-4 pt-6 pb-5 pr-6 pl-5 lg:pl-12">
        <div className="flex-[1_1_260px] flex flex-col gap-6">
          <h2 className="m-0 font-display font-extrabold text-ink text-[clamp(44px,4.2vw,60px)] leading-none tracking-[-1.5px]" style={{ fontStretch: "125%" }}>
            Open<br />the box
          </h2>
          <p role="status" className="m-0 min-h-[84px] max-w-[300px] text-[18px] leading-7 text-soft">
            {isLoading
              ? "Mapping code structure…"
              : "Paste some code. Greybox turns it into a map that shows what each part does and how it connects."}
          </p>
        </div>

        <div className="box-wrap">
          <div className="box-art">
            <OpenBox isLoading={isLoading} />
            <svg aria-hidden="true" className="box-pic box-lead" viewBox={`0 ${VIEW_TOP} 410 686`}>
              {BLOCKS.map((b) => (
                <line key={b.type} x1={b.edge + 6} x2="404" y1={b.y} y2={b.y} style={{ stroke: `var(--accent-${b.type})` }} strokeWidth="1.5" />
              ))}
            </svg>
            <ul className="box-list m-0 p-0 list-none">
              {BLOCKS.map((b) => (
                <li key={b.type} className="box-label" style={{ top: b.y - VIEW_TOP - 15 }}>
                  <MiniShape type={b.type} className="box-mini mt-[3px]" />
                  <div>
                    <div className="flex items-center gap-2 text-[18px] leading-7 font-bold text-ink">
                      <span style={{ color: `var(--text-${b.type})` }}><NodeIcon type={b.type} size={16} /></span>
                      {b.name}
                    </div>
                    <div className="text-[16px] leading-[22px] text-soft">{b.meaning}</div>
                    <code className="block !leading-6" style={{ color: `var(--text-${b.type})` }}>{b.code}</code>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex-[1_1_100%] flex flex-wrap items-center gap-x-8 gap-y-3 pt-4 border-t border-line text-[15px] leading-[22px] text-soft">
          <span className="font-semibold text-ink">Also on your map</span>
          <ul className="m-0 p-0 list-none flex flex-wrap gap-x-8 gap-y-3">
            <KeyItem label="What happens next">
              <path d="M2 15H37" strokeDasharray="6 4" />
              <path d="M36 9.5L46 15L36 20.5Z" fill="currentColor" stroke="none" />
            </KeyItem>
            <KeyItem label="Repeats, like a loop">
              <path d="M31 10.5A8.5 8.5 0 1 0 32.5 15" />
              <path d="M33.5 4.5V12H26Z" fill="currentColor" stroke="none" />
            </KeyItem>
            <KeyItem label="Runs at the same time">
              <rect x="2" y="2" width="44" height="26" strokeDasharray="5 4" />
              <path d="M21 9V21M27 9V21" />
            </KeyItem>
          </ul>
        </div>
      </div>
    </div>
  );
}
