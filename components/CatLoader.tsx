"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CAT_URL =
  "https://cdn.weasyl.com/static/media/b6/34/c8/b634c8a486a841c8c36d0fd86ddd78944744fbf9bdaf18111bd2f67c2dfaa8cc.gif";

const BODY =
  "M0 0h2v1h-2zM18 0h1v1h-1zM21 0h1v1h-1zM0 1h1v1h-1zM18 1h4v1h-4zM0 2h1v1h-1zM18 2h1v1h-1zM20 2h2v1h-2zM0 3h2v1h-2zM17 3h5v1h-5zM1 4h2v1h-2zM5 4h12v1h-12zM18 4h3v1h-3zM2 5h18v1h-18zM3 6h17v1h-17zM3 7h16v1h-16zM3 8h16v1h-16z";
const LEGS_A = "M3 9h3v1h-3zM8 9h6v1h-6zM16 9h3v1h-3zM3 10h2v1h-2zM9 10h2v1h-2zM16 10h2v1h-2zM2 11h2v1h-2zM10 11h2v1h-2zM15 11h2v1h-2zM2 12h1v1h-1zM11 12h1v1h-1zM15 12h1v1h-1z";
const LEGS_B = "M3 9h4v1h-4zM8 9h5v1h-5zM14 9h4v1h-4zM4 10h2v1h-2zM7 10h2v1h-2zM12 10h2v1h-2zM16 10h2v1h-2zM4 11h1v1h-1zM8 11h1v1h-1zM13 11h1v1h-1zM17 11h1v1h-1zM4 12h1v1h-1zM8 12h1v1h-1zM13 12h1v1h-1zM17 12h1v1h-1z";

/** The Greybox cat. Stands still, and walks while code is being analyzed. */
export default function CatLoader({ isLoading }: { isLoading: boolean }) {
  const [status, setStatus] = useState<"pending" | "ready" | "failed">("pending");
  const imgRef = useRef<HTMLImageElement>(null);
  const stillRef = useRef<HTMLCanvasElement>(null);

  // A GIF can't be paused, so its first frame is copied to a canvas for the resting cat.
  const showCat = useCallback(() => {
    const img = imgRef.current;
    const canvas = stillRef.current;
    if (!img || !canvas || !img.naturalWidth) return;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d")?.drawImage(img, 0, 0);
    setStatus("ready");
  }, []);

  // The image can finish loading or fail before React attaches its handlers.
  useEffect(() => {
    const img = imgRef.current;
    if (!img?.complete) return;
    if (img.naturalWidth) showCat();
    else setStatus("failed");
  }, [showCat]);

  // Drawn cat, used when the hosted GIF can't be loaded.
  if (status === "failed") {
    return (
      <svg
        aria-hidden="true" viewBox="0 0 22 13" shapeRendering="crispEdges"
        className={`block w-full h-full text-ink ${isLoading ? "cat-walk" : ""}`} fill="currentColor"
        preserveAspectRatio="xMidYMax meet"
      >
        <path d={BODY} />
        <path className="cat-a" d={LEGS_A} />
        <path className="cat-b" d={LEGS_B} opacity="0" />
      </svg>
    );
  }

  const fit = "absolute inset-0 w-full h-full object-contain object-bottom";
  return (
    <span aria-hidden="true" className="relative block w-full h-full" style={{ imageRendering: "pixelated" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef} src={CAT_URL} alt="" className={fit} onLoad={showCat} onError={() => setStatus("failed")}
        style={{ opacity: isLoading && status === "ready" ? 1 : 0 }}
      />
      <canvas ref={stillRef} className={fit} style={{ opacity: isLoading ? 0 : 1 }} />
    </span>
  );
}
