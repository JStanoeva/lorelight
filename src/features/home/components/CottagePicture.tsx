import { useEffect, useRef, useState } from "react";
import { useInView } from "../../../shared/hooks/useInView.ts";
import { useIsPageVisible } from "../../../shared/hooks/useIsPageVisible.ts";
import { usePrefersReducedMotion } from "../../../shared/hooks/usePrefersReducedMotion.ts";
import type { ColorMode } from "../../../shared/hooks/useColorMode.ts";
import { createLakeside } from "../lakeside/createLakeside.ts";
import { getCottagePicture } from "../lakeside/pictureSize.ts";

// 30 pictures a second, on fast screens too. The millisecond makes up for frames that come early.
const FRAME_MS = 1000 / 30 - 1;
// After a pause the smoke goes on where it was instead of jumping
const LONGEST_STEP = 0.1;

// The cottage by the lake: a finished picture, with only the smoke, the water and a few other
// small things painted anew. Give it key={mode}, so day and night never share a canvas.
export default function CottagePicture({ mode }: { mode: ColorMode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const secondsRef = useRef(0);
  const [lakeside, setLakeside] = useState<{ paint: (seconds: number) => void } | null>(null);
  const [setFrame, isInView] = useInView();
  const isPageVisible = useIsPageVisible();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isMoving = isInView && isPageVisible && !prefersReducedMotion;

  useEffect(() => {
    let isCurrent = true;
    const picture = new Image();
    picture.src = getCottagePicture(mode, { width: window.innerWidth, pixelRatio: window.devicePixelRatio });

    async function paintFirstMoment() {
      try {
        await picture.decode();
      } catch {
        // Without the picture the page still says everything
        return;
      }

      const paint = isCurrent && canvasRef.current ? createLakeside(canvasRef.current, picture, mode) : null;
      if (paint) {
        paint(0);
        setLakeside({ paint });
      }
    }

    void paintFirstMoment();
    return () => {
      isCurrent = false;
    };
  }, [mode]);

  useEffect(() => {
    if (!lakeside) {
      return;
    }

    if (prefersReducedMotion) {
      secondsRef.current = 0;
      lakeside.paint(0);
      return;
    }

    if (!isMoving) {
      return;
    }

    const { paint } = lakeside;
    let frame = 0;
    let last = 0;

    function tick(now: number) {
      if (now - last >= FRAME_MS) {
        if (last) {
          secondsRef.current += Math.min(LONGEST_STEP, (now - last) / 1000);
        }
        paint(secondsRef.current);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lakeside, isMoving, prefersReducedMotion]);

  return (
    <div ref={setFrame} className="cottage" aria-hidden="true">
      {/* The size keeps its place on the page until the picture is there */}
      <canvas ref={canvasRef} width={1520} height={660} className={lakeside ? "is-painted" : undefined} />
    </div>
  );
}
