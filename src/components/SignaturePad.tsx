import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

export type NormalizedPoint = { nx: number; ny: number; pressure: number };
export type NormalizedStroke = NormalizedPoint[];

export type SignatureValue = {
  mode: "draw" | "type";
  strokes: NormalizedStroke[];
  typed: string;
};

export type SignaturePadHandle = {
  isEmpty: () => boolean;
  clear: () => void;
  redraw: () => void;
  getValue: () => SignatureValue;
  setValue: (value: SignatureValue) => void;
  exportPngBytes: () => Promise<Uint8Array | null>;
};

type Props = {
  id: string;
  label: string;
  hint?: string;
  emptyStatus?: string;
  invalid?: boolean;
  errorText?: string;
  initialValue?: SignatureValue;
  onChange?: (hasSignature: boolean) => void;
  onValueChange?: (value: SignatureValue) => void;
};

const INK_COLOR = "#171c20";
const EXPORT_WIDTH = 960;
const EXPORT_HEIGHT = 264;
const SIGNATURE_FONT_STACK =
  '"Segoe Script", "Snell Roundhand", "Bradley Hand", "Apple Chancery", "Brush Script MT", Georgia, cursive';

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

  const pad = 14;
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

function drawNormalizedStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: NormalizedStroke[],
  width: number,
  height: number,
  strokeScale = 1,
) {
  ctx.strokeStyle = INK_COLOR;
  ctx.fillStyle = INK_COLOR;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const pts of strokes) {
    if (pts.length === 0) continue;
    if (pts.length === 1) {
      const p = pts[0];
      ctx.beginPath();
      ctx.arc(
        p.nx * width,
        p.ny * height,
        Math.max(1.4, p.pressure * 2.2) * strokeScale,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      continue;
    }
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const prevX = prev.nx * width;
      const prevY = prev.ny * height;
      const currX = curr.nx * width;
      const currY = curr.ny * height;
      const midX = (prevX + currX) / 2;
      const midY = (prevY + currY) / 2;
      const pPrev = i >= 2 ? pts[i - 2] : prev;
      const startX = i >= 2 ? (pPrev.nx * width + prevX) / 2 : prevX;
      const startY = i >= 2 ? (pPrev.ny * height + prevY) / 2 : prevY;
      ctx.lineWidth =
        Math.max(1.5, Math.min(4.2, 1.4 + curr.pressure * 2.4)) * strokeScale;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
      ctx.stroke();
    }
  }
}

function renderStrokesToPng(strokes: NormalizedStroke[]): Promise<Uint8Array | null> {
  if (strokes.length === 0) return Promise.resolve(null);
  const off = document.createElement("canvas");
  off.width = EXPORT_WIDTH;
  off.height = EXPORT_HEIGHT;
  const ctx = off.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.clearRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
  drawNormalizedStrokes(ctx, strokes, EXPORT_WIDTH, EXPORT_HEIGHT, 2);
  return trimCanvasToPng(off);
}

function renderTypedSignaturePng(text: string): Promise<Uint8Array | null> {
  const clean = text.trim();
  if (!clean) return Promise.resolve(null);

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  if (!mctx) return Promise.resolve(null);

  let fontSize = 104;
  let measuredW = 0;
  while (fontSize >= 20) {
    mctx.font = `italic 500 ${fontSize}px ${SIGNATURE_FONT_STACK}`;
    measuredW = mctx.measureText(clean).width;
    if (measuredW <= 1140 || fontSize <= 20) break;
    fontSize -= 4;
  }

  const canvasW = Math.min(2400, Math.max(1200, Math.ceil(measuredW + 80)));
  const canvasH = 240;
  const c = document.createElement("canvas");
  c.width = canvasW;
  c.height = canvasH;
  const ctx = c.getContext("2d");
  if (!ctx) return Promise.resolve(null);

  ctx.clearRect(0, 0, canvasW, canvasH);
  ctx.fillStyle = INK_COLOR;
  ctx.textBaseline = "middle";
  ctx.font = `italic 500 ${fontSize}px ${SIGNATURE_FONT_STACK}`;
  ctx.fillText(clean, 36, canvasH / 2);
  return trimCanvasToPng(c);
}

const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad(
  {
    id,
    label,
    hint = "Sign here with Apple Pencil, finger, or mouse",
    emptyStatus = "Draw or type your signature above",
    invalid = false,
    errorText,
    initialValue,
    onChange,
    onValueChange,
  },
  ref,
) {
  const [mode, setMode] = useState<"draw" | "type">(initialValue?.mode || "draw");
  const [typed, setTyped] = useState(initialValue?.typed || "");
  const [strokeCount, setStrokeCount] = useState(initialValue?.strokes?.length || 0);
  const [pencilOnly, setPencilOnly] = useState(false);
  const [canRestoreCleared, setCanRestoreCleared] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<NormalizedStroke[]>(initialValue?.strokes || []);
  const clearedStrokesRef = useRef<NormalizedStroke[] | null>(null);
  const clearedTypedRef = useRef<string | null>(null);
  const activeStrokeRef = useRef<NormalizedStroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPenEventAtRef = useRef<number>(0);
  const unlockSelectionTimerRef = useRef<number | null>(null);

  const lockBodySelection = useCallback(() => {
    if (unlockSelectionTimerRef.current !== null) {
      window.clearTimeout(unlockSelectionTimerRef.current);
      unlockSelectionTimerRef.current = null;
    }
    setIsDrawing(true);
    document.body.classList.add("nda-drawing-active");
    try {
      window.getSelection?.()?.removeAllRanges();
    } catch {
      // Ignore selection clear failures
    }
  }, []);

  const scheduleUnlockBodySelection = useCallback(() => {
    if (unlockSelectionTimerRef.current !== null) {
      window.clearTimeout(unlockSelectionTimerRef.current);
    }
    // Keep surrounding labels unselectable for 750ms after lifting the Apple Pencil
    // so rapid lift-and-tap strokes can never trigger iPadOS Safari double-tap word selection.
    unlockSelectionTimerRef.current = window.setTimeout(() => {
      setIsDrawing(false);
      document.body.classList.remove("nda-drawing-active");
      unlockSelectionTimerRef.current = null;
    }, 750);
  }, []);

  useEffect(() => {
    return () => {
      if (unlockSelectionTimerRef.current !== null) {
        window.clearTimeout(unlockSelectionTimerRef.current);
      }
      document.body.classList.remove("nda-drawing-active");
    };
  }, []);

  const emitValue = useCallback(
    (nextMode: "draw" | "type", nextStrokes: NormalizedStroke[], nextTyped: string) => {
      onValueChange?.({
        mode: nextMode,
        strokes: nextStrokes,
        typed: nextTyped,
      });
    },
    [onValueChange],
  );

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (cssW === 0 || cssH === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(Math.max(window.devicePixelRatio || 2, 2), 3);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    drawNormalizedStrokes(ctx, strokesRef.current, cssW, cssH, 1);
    if (activeStrokeRef.current) {
      drawNormalizedStrokes(ctx, [activeStrokeRef.current], cssW, cssH, 1);
    }
  }, []);

  useEffect(() => {
    if (mode !== "draw") return;
    redraw();
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && canvasRef.current) {
      observer = new ResizeObserver(() => redraw());
      observer.observe(canvasRef.current);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [mode, redraw]);

  // Attach native non-passive touch/gesture/selection blockers directly to the canvas
  // so iPadOS Safari never interprets rapid Apple Pencil lift-and-tap as a double-tap text selection.
  useEffect(() => {
    if (mode !== "draw") return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const blockSafariGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    };

    const opts: AddEventListenerOptions = { passive: false };
    canvas.addEventListener("touchstart", blockSafariGesture, opts);
    canvas.addEventListener("touchmove", blockSafariGesture, opts);
    canvas.addEventListener("touchend", blockSafariGesture, opts);
    canvas.addEventListener("touchcancel", blockSafariGesture, opts);
    canvas.addEventListener("gesturestart", blockSafariGesture, opts);
    canvas.addEventListener("gesturechange", blockSafariGesture, opts);
    canvas.addEventListener("selectstart", blockSafariGesture, opts);

    return () => {
      canvas.removeEventListener("touchstart", blockSafariGesture);
      canvas.removeEventListener("touchmove", blockSafariGesture);
      canvas.removeEventListener("touchend", blockSafariGesture);
      canvas.removeEventListener("touchcancel", blockSafariGesture);
      canvas.removeEventListener("gesturestart", blockSafariGesture);
      canvas.removeEventListener("gesturechange", blockSafariGesture);
      canvas.removeEventListener("selectstart", blockSafariGesture);
    };
  }, [mode]);

  const hasContent = mode === "draw" ? strokeCount > 0 : typed.trim().length > 0;
  useEffect(() => {
    onChange?.(hasContent);
  }, [hasContent, onChange]);

  const pointFromClient = (
    clientX: number,
    clientY: number,
    pointerType: string,
    pressure: number,
    rect: DOMRect,
  ): NormalizedPoint => {
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const rawPressure = pointerType === "pen" && pressure > 0 ? pressure : 0.55;
    return {
      nx: Math.min(1, Math.max(0, (clientX - rect.left) / w)),
      ny: Math.min(1, Math.max(0, (clientY - rect.top) / h)),
      pressure: rawPressure,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();

    if (e.pointerType === "pen") {
      lastPenEventAtRef.current = Date.now();
    } else if (e.pointerType === "touch") {
      if (pencilOnly || Date.now() - lastPenEventAtRef.current < 500) {
        return;
      }
    }

    lockBodySelection();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failure
    }
    clearedStrokesRef.current = null;
    setCanRestoreCleared(false);
    activePointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    activeStrokeRef.current = [
      pointFromClient(e.clientX, e.clientY, e.pointerType, e.pressure, rect),
    ];
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) {
      return;
    }
    if (e.pointerType === "pen") {
      lastPenEventAtRef.current = Date.now();
    }
    e.preventDefault();
    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();
    const nativeEvt = e.nativeEvent as PointerEvent;
    const coalesced =
      typeof nativeEvt.getCoalescedEvents === "function"
        ? nativeEvt.getCoalescedEvents()
        : [];
    const samples = coalesced.length > 0 ? coalesced : [nativeEvt];

    let added = false;
    for (const sample of samples) {
      const pt = pointFromClient(
        sample.clientX,
        sample.clientY,
        sample.pointerType || e.pointerType,
        sample.pressure,
        rect,
      );
      const last = activeStrokeRef.current[activeStrokeRef.current.length - 1];
      const dist = Math.hypot(
        (pt.nx - last.nx) * rect.width,
        (pt.ny - last.ny) * rect.height,
      );
      if (dist >= 1.1) {
        activeStrokeRef.current.push(pt);
        added = true;
      }
    }
    if (added) redraw();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const nextStrokes = [...strokesRef.current, activeStrokeRef.current];
    strokesRef.current = nextStrokes;
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;
    setStrokeCount(nextStrokes.length);
    redraw();
    emitValue(mode, nextStrokes, typed);
    scheduleUnlockBodySelection();
  };

  const handleUndo = () => {
    if (mode === "draw") {
      if (strokesRef.current.length === 0 && clearedStrokesRef.current) {
        const restored = clearedStrokesRef.current;
        clearedStrokesRef.current = null;
        setCanRestoreCleared(false);
        strokesRef.current = restored;
        setStrokeCount(restored.length);
        redraw();
        emitValue(mode, restored, typed);
        return;
      }
      const nextStrokes = strokesRef.current.slice(0, -1);
      strokesRef.current = nextStrokes;
      setStrokeCount(nextStrokes.length);
      redraw();
      emitValue(mode, nextStrokes, typed);
    } else if (!typed && clearedTypedRef.current) {
      const restored = clearedTypedRef.current;
      clearedTypedRef.current = null;
      setCanRestoreCleared(false);
      setTyped(restored);
      emitValue(mode, strokesRef.current, restored);
    }
  };

  const handleClearActiveMode = () => {
    if (mode === "draw") {
      if (strokesRef.current.length > 0) {
        clearedStrokesRef.current = strokesRef.current;
        setCanRestoreCleared(true);
      }
      strokesRef.current = [];
      activeStrokeRef.current = null;
      setStrokeCount(0);
      redraw();
      emitValue(mode, [], typed);
    } else {
      if (typed.trim()) {
        clearedTypedRef.current = typed;
        setCanRestoreCleared(true);
      }
      setTyped("");
      emitValue(mode, strokesRef.current, "");
    }
  };

  const handleClearAll = useCallback(() => {
    strokesRef.current = [];
    clearedStrokesRef.current = null;
    clearedTypedRef.current = null;
    activeStrokeRef.current = null;
    setStrokeCount(0);
    setTyped("");
    setCanRestoreCleared(false);
    redraw();
    emitValue("draw", [], "");
  }, [redraw, emitValue]);

  const switchMode = (nextMode: "draw" | "type") => {
    setMode(nextMode);
    setCanRestoreCleared(
      nextMode === "draw"
        ? Boolean(clearedStrokesRef.current?.length && strokesRef.current.length === 0)
        : Boolean(clearedTypedRef.current && !typed),
    );
    emitValue(nextMode, strokesRef.current, typed);
  };

  useImperativeHandle(
    ref,
    () => ({
      isEmpty: () =>
        mode === "draw" ? strokesRef.current.length === 0 : !typed.trim(),
      clear: handleClearAll,
      redraw,
      getValue: () => ({
        mode,
        strokes: strokesRef.current,
        typed,
      }),
      setValue: (val: SignatureValue) => {
        const nextStrokes = Array.isArray(val.strokes) ? val.strokes : [];
        const nextMode = val.mode === "type" ? "type" : "draw";
        const nextTyped = typeof val.typed === "string" ? val.typed : "";
        strokesRef.current = nextStrokes;
        clearedStrokesRef.current = null;
        clearedTypedRef.current = null;
        setCanRestoreCleared(false);
        setMode(nextMode);
        setTyped(nextTyped);
        setStrokeCount(nextStrokes.length);
        requestAnimationFrame(() => redraw());
      },
      exportPngBytes: async () => {
        if (mode === "type") {
          return renderTypedSignaturePng(typed);
        }
        if (strokesRef.current.length === 0) {
          return null;
        }
        return renderStrokesToPng(strokesRef.current);
      },
    }),
    [mode, typed, redraw, handleClearAll],
  );

  const canUndo =
    mode === "draw"
      ? strokeCount > 0 || canRestoreCleared
      : !typed && canRestoreCleared;

  return (
    <div
      className={[
        "nda-sig-pad",
        invalid ? "is-invalid" : "",
        isDrawing ? "is-drawing" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-sig-pad={id}
    >
      <div className="nda-sig-pad-header">
        <span className="nda-sig-pad-label">{label}</span>
        <div
          className="nda-sig-mode-group"
          role="group"
          aria-label={`${label} input mode`}
        >
          <button
            type="button"
            className={mode === "draw" ? "nda-sig-tab active" : "nda-sig-tab"}
            aria-pressed={mode === "draw"}
            onClick={() => switchMode("draw")}
          >
            Draw
          </button>
          <button
            type="button"
            className={mode === "type" ? "nda-sig-tab active" : "nda-sig-tab"}
            aria-pressed={mode === "type"}
            onClick={() => switchMode("type")}
          >
            Type
          </button>
        </div>
      </div>

      {mode === "draw" ? (
        <div
          className="nda-sig-canvas-shell"
          data-scribble="off"
          onDoubleClick={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <canvas
            ref={canvasRef}
            id={`sig-canvas-${id}`}
            className="nda-sig-canvas"
            draggable={false}
            aria-label={`${label} drawing pad`}
            aria-invalid={invalid || undefined}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            onDoubleClick={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
          />
          {strokeCount === 0 && (
            <span className="nda-sig-placeholder" aria-hidden="true">
              {pencilOnly
                ? "Apple Pencil / stylus only mode active"
                : hint}
            </span>
          )}
          <div className="nda-sig-baseline" aria-hidden="true" />
        </div>
      ) : (
        <div className="nda-sig-type-shell">
          <input
            id={`sig-type-${id}`}
            name={`sig-type-${id}`}
            type="text"
            className="nda-sig-type-input"
            value={typed}
            maxLength={80}
            autoComplete="name"
            placeholder="Type your full signature"
            aria-label={`${label} typed signature`}
            aria-invalid={invalid || undefined}
            onChange={(e) => {
              const next = e.target.value;
              clearedTypedRef.current = null;
              setCanRestoreCleared(false);
              setTyped(next);
              emitValue(mode, strokesRef.current, next);
            }}
          />
          <div className="nda-sig-baseline" aria-hidden="true" />
        </div>
      )}

      {invalid && errorText && (
        <span className="nda-field-error" role="alert">
          {errorText}
        </span>
      )}

      <div className="nda-sig-pad-footer">
        <span className="nda-sig-status" aria-live="polite">
          {hasContent
            ? mode === "draw"
              ? "Signature captured"
              : "Typed signature ready"
            : canRestoreCleared
              ? "Signature cleared. Select Restore to undo."
              : emptyStatus}
        </span>
        <div className="nda-sig-actions">
          {mode === "draw" && (
            <button
              type="button"
              className={
                pencilOnly
                  ? "nda-sig-action-btn is-active"
                  : "nda-sig-action-btn"
              }
              aria-pressed={pencilOnly}
              title="Ignore finger and palm touches while signing with Apple Pencil or a stylus"
              onClick={() => setPencilOnly((prev) => !prev)}
            >
              Pencil only
            </button>
          )}
          <button
            type="button"
            className="nda-sig-action-btn"
            disabled={!canUndo}
            onClick={handleUndo}
          >
            {canRestoreCleared && !hasContent ? "Restore" : "Undo"}
          </button>
          <button
            type="button"
            className="nda-sig-action-btn nda-sig-clear-btn"
            disabled={!hasContent}
            onClick={handleClearActiveMode}
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
});

export default SignaturePad;
