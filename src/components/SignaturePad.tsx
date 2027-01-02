import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

export type SignaturePadHandle = {
  isEmpty: () => boolean;
  clear: () => void;
  exportPngBytes: () => Promise<Uint8Array | null>;
};

type Point = { x: number; y: number; pressure: number };
type Stroke = Point[];

type Props = {
  id: string;
  label: string;
  hint?: string;
  emptyStatus?: string;
  onChange?: (hasSignature: boolean) => void;
};

const INK_COLOR = "#142238";

function trimCanvasToPng(source: HTMLCanvasElement): Promise<Uint8Array | null> {
  const ctx = source.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  const { width, height } = source;
  const imgData = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (imgData[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return Promise.resolve(null);

  const pad = 12;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const out = document.createElement("canvas");
  out.width = sw;
  out.height = sh;
  const octx = out.getContext("2d");
  if (!octx) return Promise.resolve(null);
  octx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);

  return new Promise((resolve) => {
    out.toBlob(async (blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, "image/png");
  });
}

function renderTypedSignaturePng(text: string): Promise<Uint8Array | null> {
  const clean = text.trim();
  if (!clean) return Promise.resolve(null);
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 240;
  const ctx = c.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.clearRect(0, 0, c.width, c.height);

  let fontSize = 112;
  ctx.fillStyle = INK_COLOR;
  ctx.textBaseline = "middle";
  do {
    ctx.font = `italic 500 ${fontSize}px Georgia, "Times New Roman", serif`;
    if (ctx.measureText(clean).width <= c.width - 60 || fontSize <= 48) break;
    fontSize -= 6;
  } while (fontSize > 48);

  ctx.fillText(clean, 30, c.height / 2);
  return trimCanvasToPng(c);
}

const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad(
  {
    id,
    label,
    hint = "Sign with Apple Pencil, finger, or mouse",
    emptyStatus = "Optional here — leave blank if the other party signs later",
    onChange,
  },
  ref,
) {
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [typed, setTyped] = useState("");
  const [strokeCount, setStrokeCount] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(Math.max(window.devicePixelRatio || 2, 2), 3);
    const cssW = canvas.clientWidth || 480;
    const cssH = canvas.clientHeight || 126;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);
    ctx.strokeStyle = INK_COLOR;
    ctx.fillStyle = INK_COLOR;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const drawStroke = (pts: Stroke) => {
      if (pts.length === 0) return;
      if (pts.length === 1) {
        const p = pts[0];
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.4, p.pressure * 2.2), 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const midX = (prev.x + curr.x) / 2;
        const midY = (prev.y + curr.y) / 2;
        const pPrev = i >= 2 ? pts[i - 2] : prev;
        const startX = i >= 2 ? (pPrev.x + prev.x) / 2 : prev.x;
        const startY = i >= 2 ? (pPrev.y + prev.y) / 2 : prev.y;
        ctx.lineWidth = Math.max(1.5, Math.min(4.2, 1.4 + curr.pressure * 2.4));
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        ctx.stroke();
      }
    };

    for (const s of strokesRef.current) drawStroke(s);
    if (activeStrokeRef.current) drawStroke(activeStrokeRef.current);
  }, []);

  useEffect(() => {
    if (mode !== "draw") return;
    redraw();
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [mode, redraw]);

  const hasContent = mode === "draw" ? strokeCount > 0 : typed.trim().length > 0;
  useEffect(() => {
    onChange?.(hasContent);
  }, [hasContent, onChange]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rawPressure =
      e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.55;
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: rawPressure,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    activeStrokeRef.current = [getLocalPoint(e)];
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) {
      return;
    }
    e.preventDefault();
    const pt = getLocalPoint(e);
    const last = activeStrokeRef.current[activeStrokeRef.current.length - 1];
    const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
    if (dist >= 1.2) {
      activeStrokeRef.current.push(pt);
      redraw();
    }
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) {
      return;
    }
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;
    setStrokeCount(strokesRef.current.length);
    redraw();
  };

  const handleUndo = () => {
    if (mode === "draw") {
      strokesRef.current = strokesRef.current.slice(0, -1);
      setStrokeCount(strokesRef.current.length);
      redraw();
    } else {
      setTyped("");
    }
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    setTyped("");
    redraw();
  };

  useImperativeHandle(
    ref,
    () => ({
      isEmpty: () =>
        mode === "draw" ? strokesRef.current.length === 0 : !typed.trim(),
      clear: handleClear,
      exportPngBytes: async () => {
        if (mode === "type") {
          return renderTypedSignaturePng(typed);
        }
        if (strokesRef.current.length === 0 || !canvasRef.current) {
          return null;
        }
        redraw();
        return trimCanvasToPng(canvasRef.current);
      },
    }),
    [mode, typed, redraw],
  );

  return (
    <div className="nda-sig-pad" data-sig-pad={id}>
      <div className="nda-sig-pad-header">
        <span className="nda-sig-pad-label">{label}</span>
        <div className="nda-sig-mode-group" role="group" aria-label={`${label} input mode`}>
          <button
            type="button"
            className={mode === "draw" ? "nda-sig-tab active" : "nda-sig-tab"}
            aria-pressed={mode === "draw"}
            onClick={() => setMode("draw")}
          >
            Draw (Pencil / Finger / Mouse)
          </button>
          <button
            type="button"
            className={mode === "type" ? "nda-sig-tab active" : "nda-sig-tab"}
            aria-pressed={mode === "type"}
            onClick={() => setMode("type")}
          >
            Type
          </button>
        </div>
      </div>

      {mode === "draw" ? (
        <div className="nda-sig-canvas-shell">
          <canvas
            ref={canvasRef}
            id={`sig-canvas-${id}`}
            className="nda-sig-canvas"
            aria-label={`${label} drawing pad`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
          />
          {strokeCount === 0 && (
            <span className="nda-sig-placeholder" aria-hidden="true">
              {hint}
            </span>
          )}
          <div className="nda-sig-baseline" aria-hidden="true" />
        </div>
      ) : (
        <div className="nda-sig-type-shell">
          <input
            id={`sig-type-${id}`}
            type="text"
            className="nda-sig-type-input"
            value={typed}
            maxLength={80}
            placeholder="Type your full signature"
            aria-label={`${label} typed signature`}
            onChange={(e) => setTyped(e.target.value)}
          />
          <div className="nda-sig-baseline" aria-hidden="true" />
        </div>
      )}

      <div className="nda-sig-pad-footer">
        <span className="nda-sig-status">
          {hasContent
            ? mode === "draw"
              ? "Signature captured"
              : "Typed signature ready"
            : emptyStatus}
        </span>
        <div className="nda-sig-actions">
          {mode === "draw" && (
            <button
              type="button"
              className="nda-sig-action-btn"
              disabled={strokeCount === 0}
              onClick={handleUndo}
            >
              Undo
            </button>
          )}
          <button
            type="button"
            className="nda-sig-action-btn"
            disabled={!hasContent}
            onClick={handleClear}
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
});

export default SignaturePad;
