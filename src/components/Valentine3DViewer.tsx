import { useEffect, useRef, useState } from "react";

interface ValentinePartMeta {
  name: string;
  color: [number, number, number];
  metallic: number;
  roughness: number;
  emissive: number;
  alpha?: number;
  role: string;
  pivot?: [number, number, number];
  radialDir?: [number, number];
  recolorable?: boolean;
  vertexStart: number;
  vertexCount: number;
}

type InteractionKind =
  | "magnetic-snap"
  | "lid-reveal"
  | "rose-bloom"
  | "lamp-stash"
  | "lamp-glow"
  | "tube-reveal"
  | "recolor";

interface ValentineModelHeader {
  version: number;
  productId: string;
  totalTriangles: number;
  hasLampGlow?: boolean;
  lightPos?: [number, number, number];
  tubeAxis?: [number, number, number];
  defaultYaw?: number;
  defaultPitch?: number;
  interactionKind?: InteractionKind;
  interactionLabel?: string;
  parts: ValentinePartMeta[];
}

export interface StudioSwatch {
  id: string;
  label: string;
  hex: string;
  rgb: [number, number, number];
}

export const VALENTINE_STUDIO_SWATCHES: StudioSwatch[] = [
  { id: "ivory", label: "Overture Matte Warm Ivory", hex: "#EAE4D7", rgb: [0.93, 0.91, 0.86] },
  { id: "black", label: "Overture Matte Black", hex: "#222426", rgb: [0.15, 0.16, 0.18] },
  { id: "crimson", label: "Overture Matte Crimson Red", hex: "#B91C1C", rgb: [0.74, 0.11, 0.18] },
  { id: "blush", label: "Overture Matte Blush Pink", hex: "#F0C4CC", rgb: [0.95, 0.76, 0.81] },
  { id: "sage", label: "Overture Matte Botanical Sage", hex: "#8FA88E", rgb: [0.54, 0.65, 0.53] },
  { id: "sand", label: "Overture Matte Warm Sand", hex: "#C8B090", rgb: [0.79, 0.70, 0.58] },
];

export const VALENTINE_3D_MODEL_IDS = new Set([
  "nobody-valentine-couple",
  "heart-instax-photo-gift-box",
  "sweet-rose-ring-box",
  "sunae-woven-stash-table-lamp",
  "nobody-bloom-bud-vase",
  "heart-bookend-bud-vase",
  "mailys-woven-table-lamp",
  "ripple-heart-gift-box",
  "amoline-heart-tray-polaroid",
  "amare-heart-phone-stand",
]);

export interface Valentine3DViewerProps {
  modelId: string;
  productName: string;
  poster: string;
  activeSwatch?: StudioSwatch | null;
  onSwatchSelect?: (swatch: StudioSwatch) => void;
  compact?: boolean;
}

const VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uViewProj;
uniform float uYaw;
uniform float uPitch;
uniform float uZoom;
uniform float uActionAmount; // 0.0 -> 1.0 kinetic slider
uniform int uRole;
uniform vec3 uPivot;
uniform vec2 uRadialDir;
uniform vec3 uTubeAxis;

out vec3 vWorldPos;
out vec3 vNormal;

mat3 rotY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
}

mat3 rotX(float a) {
  float c = cos(a), s = sin(a);
  return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
}

void main() {
  vec3 pos = aPosition;
  vec3 norm = aNormal;

  if (uRole == 1 || uRole == 2) {
    // Magnetic couple figures sliding apart (0.0) -> snapping flush together (1.0)
    float sep = (1.0 - smoothstep(0.0, 0.94, uActionAmount)) * 0.28;
    pos.x += (uRole == 1 ? -sep : sep);
  } else if (uRole == 9) {
    // Shared crimson heart gentle magnetic snap pulse at 100%
    float pulse = 1.0 + 0.045 * smoothstep(0.86, 1.0, uActionAmount);
    pos *= pulse;
  } else if (uRole == 3) {
    // Heart 4-Photo Box / Ripple Box lid lifting cleanly open while staying 100% framed inside canvas
    float lift = smoothstep(0.0, 1.0, uActionAmount);
    pos.y += lift * 0.25;
    float tilt = lift * 0.11;
    mat3 tMat = rotX(-tilt);
    pos = tMat * pos;
    norm = tMat * norm;
  } else if (uRole == 4) {
    // SUNAE secret base container + diamond ring unscrewing helically downward
    float drop = smoothstep(0.08, 0.96, uActionAmount);
    mat3 spin = rotY(drop * 2.85);
    pos = spin * pos;
    norm = spin * norm;
    pos.y -= drop * 0.23;
  } else if (uRole == 5) {
    // Removable 20x150mm glass bud tube + rose stem / Polaroid card sliding along exact socket axis
    float slide = smoothstep(0.0, 1.0, uActionAmount) * 0.27;
    pos += normalize(uTubeAxis) * slide;
  } else if (uRole == 6) {
    // 3 sculpted Sweet Rose petals blooming radially outward 120 deg apart around their calyx rim hinges!
    float theta = smoothstep(0.0, 1.0, uActionAmount) * 0.60;
    float c = cos(theta), s = sin(theta);
    vec3 rel = pos - uPivot;
    float dr = dot(rel.xz, uRadialDir);
    float dy = rel.y;
    float newDr = dr * c + dy * s;
    float newDy = -dr * s + dy * c;
    rel.xz += (newDr - dr) * uRadialDir;
    rel.y = newDy;
    pos = uPivot + rel;

    float nr = dot(norm.xz, uRadialDir);
    float newNr = nr * c + norm.y * s;
    float newNy = -nr * s + norm.y * c;
    norm.xz += (newNr - nr) * uRadialDir;
    norm.y = newNy;
  } else if (uRole == 7) {
    // Inner 18k gold solitaire diamond ring rising gracefully as the rose petals bloom
    float rise = smoothstep(0.05, 1.0, uActionAmount);
    pos.y += rise * 0.11;
  }

  mat3 R = rotX(uPitch) * rotY(uYaw);
  vec3 worldPos = R * (pos * uZoom);
  vec3 worldNorm = normalize(R * norm);

  vWorldPos = worldPos;
  vNormal = worldNorm;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;

uniform vec3 uBaseColor;
uniform float uMetallic;
uniform float uRoughness;
uniform float uEmissive;
uniform float uAlpha;
uniform float uHasLamp;
uniform float uLampDimmer;
uniform vec3 uLampPos;
uniform float uYaw;
uniform float uPitch;
uniform float uZoom;

out vec4 fragColor;

mat3 rotY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
}

mat3 rotX(float a) {
  float c = cos(a), s = sin(a);
  return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
}

void main() {
  vec3 N = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 V = normalize(vec3(0.0, 0.12, 3.05) - vWorldPos);

  vec3 L1 = normalize(vec3(0.56, 0.80, 0.66));
  vec3 L2 = normalize(vec3(-0.74, 0.34, 0.48));
  vec3 L3 = normalize(vec3(0.0, -0.86, 0.36));

  vec3 keyColor = vec3(1.04, 0.99, 0.94);
  vec3 fillColor = vec3(0.92, 0.86, 0.84);
  vec3 bounceColor = vec3(0.46, 0.38, 0.34);

  float diff1 = max(0.0, (dot(N, L1) + 0.22) / 1.22);
  float diff2 = max(0.0, (dot(N, L2) + 0.16) / 1.16);
  float diff3 = max(0.0, dot(N, L3));

  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float shininess = mix(110.0, 12.0, clamp(uRoughness, 0.05, 0.95));
  float spec1 = pow(max(dot(N, H1), 0.0), shininess) * mix(0.20, 1.15, uMetallic);
  float spec2 = pow(max(dot(N, H2), 0.0), shininess * 0.7) * mix(0.08, 0.55, uMetallic);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 specTint = mix(vec3(1.0), max(uBaseColor, vec3(0.75)), uMetallic * 0.65);
  vec3 ambient = uBaseColor * vec3(0.40, 0.38, 0.37);
  vec3 color =
    ambient +
    uBaseColor * (diff1 * keyColor * 0.74 + diff2 * fillColor * 0.34 + diff3 * bounceColor * 0.16) +
    specTint * (spec1 + spec2) +
    vec3(1.0, 0.93, 0.90) * fresnel * (uAlpha < 0.95 ? 0.68 : 0.22);

  if (uHasLamp > 0.5 && uLampDimmer > 0.01) {
    mat3 R = rotX(uPitch) * rotY(uYaw);
    vec3 worldLampPos = R * (uLampPos * uZoom);
    vec3 toLight = worldLampPos - vWorldPos;
    float dist = length(toLight);
    vec3 L_lamp = toLight / max(dist, 0.001);
    float atten = 1.0 / (1.0 + 1.85 * dist * dist);
    float wrapN = max(0.0, (dot(N, L_lamp) + 0.68) / 1.68);
    vec3 candleColor = vec3(1.0, 0.66, 0.20) * uLampDimmer * 2.45;
    color += uBaseColor * candleColor * wrapN * atten;
    color += candleColor * (0.34 * atten);
  }

  if (uEmissive > 0.01) {
    float glow = uEmissive * (uHasLamp > 0.5 ? mix(0.18, 1.95, uLampDimmer) : 1.15);
    color += uBaseColor * glow * (uHasLamp > 0.5 ? vec3(1.0, 0.76, 0.34) : vec3(1.0));
  }

  color = color / (color + vec3(0.86));
  color = pow(clamp(color * 1.14, 0.0, 1.0), vec3(1.0 / 1.12));

  float outAlpha = uAlpha < 0.99 ? clamp(uAlpha + fresnel * 0.42 + spec1 * 0.45, 0.18, 0.92) : 1.0;
  fragColor = vec4(color, outAlpha);
}
`;

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = gl.createShader(gl.VERTEX_SHADER)!;
  gl.shaderSource(vs, vsSrc);
  gl.compileShader(vs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(vs) || "Vertex shader error");
  }
  const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
  gl.shaderSource(fs, fsSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(fs) || "Fragment shader error");
  }
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Program link error");
  }
  return prog;
}

function perspectiveMatrix(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function translateViewProj(proj: Float32Array, tx: number, ty: number, tz: number): Float32Array {
  const out = new Float32Array(proj);
  out[12] = proj[0] * tx + proj[4] * ty + proj[8] * tz + proj[12];
  out[13] = proj[1] * tx + proj[5] * ty + proj[9] * tz + proj[13];
  out[14] = proj[2] * tx + proj[6] * ty + proj[10] * tz + proj[14];
  out[15] = proj[3] * tx + proj[7] * ty + proj[11] * tz + proj[15];
  return out;
}

function roleCodeFor(role: string): number {
  if (role === "magnet-left") return 1;
  if (role === "magnet-right") return 2;
  if (role === "lid-lift") return 3;
  if (role === "stash-drop") return 4;
  if (role === "tube-lift") return 5;
  if (role.startsWith("petal-")) return 6;
  if (role === "ring-rise") return 7;
  if (role === "heart-core") return 9;
  return 0;
}

function defaultActionPctFor(kind?: InteractionKind): number {
  if (kind === "magnetic-snap") return 100;
  if (kind === "rose-bloom") return 52;
  if (kind === "lid-reveal") return 0;
  if (kind === "lamp-stash") return 78;
  if (kind === "lamp-glow") return 88;
  if (kind === "tube-reveal") return 0;
  return 85;
}

export default function Valentine3DViewer({
  modelId,
  productName,
  poster,
  activeSwatch,
  onSwatchSelect,
  compact = false,
}: Valentine3DViewerProps) {
  const [mounted, setMounted] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setMounted(true);
    setFailed(false);
  }, [modelId]);

  if (!mounted || failed) {
    return (
      <div className="val-3d-poster-fallback">
        <img src={poster} alt={productName} width="900" height="900" />
        {failed && <span className="val-3d-fallback-note">Studio Photography View</span>}
      </div>
    );
  }

  return (
    <Valentine3DCanvas
      key={modelId}
      modelId={modelId}
      productName={productName}
      poster={poster}
      activeSwatch={activeSwatch}
      onSwatchSelect={onSwatchSelect}
      compact={compact}
      onUnavailable={() => setFailed(true)}
    />
  );
}

function Valentine3DCanvas({
  modelId,
  productName,
  poster,
  activeSwatch,
  onSwatchSelect,
  compact,
  onUnavailable,
}: Valentine3DViewerProps & { onUnavailable: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [header, setHeader] = useState<ValentineModelHeader | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [actionPct, setActionPct] = useState(85);
  const [internalSwatch, setInternalSwatch] = useState<StudioSwatch | null>(null);

  const effectiveSwatch = activeSwatch !== undefined ? activeSwatch : internalSwatch;
  const handleSwatchPick = (sw: StudioSwatch) => {
    if (onSwatchSelect) onSwatchSelect(sw);
    else setInternalSwatch(sw);
  };

  const gpuRef = useRef<{
    header: ValentineModelHeader;
    posNorm: Float32Array;
    dirty: boolean;
  } | null>(null);

  const stateRef = useRef({
    yaw: 0.24,
    pitch: 0.18,
    zoom: 1.0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoRotate: true,
    actionVal: 0.85,
    overrideRgb: null as [number, number, number] | null,
  });

  stateRef.current.autoRotate = autoRotate;
  stateRef.current.actionVal = actionPct / 100;
  stateRef.current.overrideRgb = effectiveSwatch ? effectiveSwatch.rgb : null;

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) setAutoRotate(false);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      stateRef.current.zoom = Math.max(0.64, Math.min(2.15, stateRef.current.zoom * factor));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setInternalSwatch(null);
    fetch(`/media/shop/${modelId}/model-3d.bin`)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then(buf => {
        if (cancelled) return;
        const dv = new DataView(buf);
        const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
        if (magic !== "CBS3") throw new Error("Invalid CBS3 mesh");
        const headerLen = dv.getUint32(4, true);
        const hdr = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, headerLen))) as ValentineModelHeader;
        const int16 = new Int16Array(buf, 8 + headerLen);
        const totalVerts = int16.length / 6;

        const posNorm = new Float32Array(totalVerts * 6);
        for (let i = 0; i < totalVerts; i++) {
          const s = i * 6;
          posNorm[s] = int16[s] / 32767.0;
          posNorm[s + 1] = int16[s + 1] / 32767.0;
          posNorm[s + 2] = int16[s + 2] / 32767.0;
          posNorm[s + 3] = int16[s + 3] / 32767.0;
          posNorm[s + 4] = int16[s + 4] / 32767.0;
          posNorm[s + 5] = int16[s + 5] / 32767.0;
        }

        stateRef.current.yaw = hdr.defaultYaw ?? 0.24;
        stateRef.current.pitch = hdr.defaultPitch ?? 0.18;
        stateRef.current.zoom = 1.0;

        gpuRef.current = { header: hdr, posNorm, dirty: true };
        setActionPct(defaultActionPctFor(hdr.interactionKind));
        setHeader(hdr);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) onUnavailable();
      });
    return () => {
      cancelled = true;
    };
  }, [modelId, onUnavailable]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (!gl) {
      onUnavailable();
      return;
    }

    let prog: WebGLProgram;
    try {
      prog = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
    } catch {
      onUnavailable();
      return;
    }

    const vao = gl.createVertexArray()!;
    const vboPos = gl.createBuffer()!;

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);

    const locViewProj = gl.getUniformLocation(prog, "uViewProj");
    const locYaw = gl.getUniformLocation(prog, "uYaw");
    const locPitch = gl.getUniformLocation(prog, "uPitch");
    const locZoom = gl.getUniformLocation(prog, "uZoom");
    const locAction = gl.getUniformLocation(prog, "uActionAmount");
    const locRole = gl.getUniformLocation(prog, "uRole");
    const locPivot = gl.getUniformLocation(prog, "uPivot");
    const locRadial = gl.getUniformLocation(prog, "uRadialDir");
    const locTubeAxis = gl.getUniformLocation(prog, "uTubeAxis");
    const locColor = gl.getUniformLocation(prog, "uBaseColor");
    const locMetal = gl.getUniformLocation(prog, "uMetallic");
    const locRough = gl.getUniformLocation(prog, "uRoughness");
    const locEmissive = gl.getUniformLocation(prog, "uEmissive");
    const locAlpha = gl.getUniformLocation(prog, "uAlpha");
    const locHasLamp = gl.getUniformLocation(prog, "uHasLamp");
    const locDimmer = gl.getUniformLocation(prog, "uLampDimmer");
    const locLampPos = gl.getUniformLocation(prog, "uLampPos");

    let raf = 0;
    let lastTime = performance.now();

    const drawPart = (part: ValentinePartMeta) => {
      const c =
        part.recolorable !== false && stateRef.current.overrideRgb
          ? stateRef.current.overrideRgb
          : part.color;
      gl.uniform1i(locRole, roleCodeFor(part.role));
      const pv = part.pivot || [0, 0, 0];
      gl.uniform3f(locPivot, pv[0], pv[1], pv[2]);
      const rd = part.radialDir || [1, 0];
      gl.uniform2f(locRadial, rd[0], rd[1]);
      gl.uniform3f(locColor, c[0], c[1], c[2]);
      gl.uniform1f(locMetal, part.metallic ?? 0.08);
      gl.uniform1f(locRough, part.roughness ?? 0.52);
      gl.uniform1f(locEmissive, part.emissive ?? 0.0);
      gl.uniform1f(locAlpha, part.alpha ?? 1.0);
      gl.drawArrays(gl.TRIANGLES, part.vertexStart, part.vertexCount);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      gl.viewport(0, 0, w, h);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const gpu = gpuRef.current;
      if (gpu) {
        if (gpu.dirty) {
          gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
          gl.bufferData(gl.ARRAY_BUFFER, gpu.posNorm, gl.STATIC_DRAW);
          gpu.dirty = false;
        }

        if (stateRef.current.autoRotate && !stateRef.current.dragging) {
          stateRef.current.yaw += dt * 0.40;
        }

        gl.useProgram(prog);
        gl.bindVertexArray(vao);

        const proj = perspectiveMatrix((35 * Math.PI) / 180, w / h, 0.1, 20.0);
        const vp = translateViewProj(proj, 0, -0.02, -3.02);
        gl.uniformMatrix4fv(locViewProj, false, vp);
        gl.uniform1f(locYaw, stateRef.current.yaw);
        gl.uniform1f(locPitch, stateRef.current.pitch);
        gl.uniform1f(locZoom, stateRef.current.zoom);
        gl.uniform1f(locAction, stateRef.current.actionVal);

        const ta = gpu.header.tubeAxis || [0, 1, 0];
        gl.uniform3f(locTubeAxis, ta[0], ta[1], ta[2]);

        const hasLamp = gpu.header.hasLampGlow ? 1.0 : 0.0;
        const dimmer =
          gpu.header.interactionKind === "lamp-glow" || gpu.header.interactionKind === "lamp-stash"
            ? 0.18 + stateRef.current.actionVal * 0.82
            : 0.85;
        gl.uniform1f(locHasLamp, hasLamp);
        gl.uniform1f(locDimmer, dimmer);
        const lp = gpu.header.lightPos || [0, 0.2, 0];
        gl.uniform3f(locLampPos, lp[0], lp[1], lp[2]);

        // Pass 1: Opaque CAD & ring parts
        const glassParts: ValentinePartMeta[] = [];
        for (const part of gpu.header.parts) {
          if ((part.alpha ?? 1.0) < 0.99) glassParts.push(part);
          else drawPart(part);
        }

        // Pass 2: Translucent borosilicate glass tubes / phone preview with Fresnel specular
        if (glassParts.length > 0) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          for (const part of glassParts) drawPart(part);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      gl.deleteBuffer(vboPos);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    };
  }, [modelId, onUnavailable]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    stateRef.current.dragging = true;
    stateRef.current.lastX = e.clientX;
    stateRef.current.lastY = e.clientY;
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.dragging) return;
    const dx = e.clientX - stateRef.current.lastX;
    const dy = e.clientY - stateRef.current.lastY;
    stateRef.current.lastX = e.clientX;
    stateRef.current.lastY = e.clientY;
    stateRef.current.yaw += dx * 0.0085;
    stateRef.current.pitch = Math.max(-0.85, Math.min(1.05, stateRef.current.pitch + dy * 0.0075));
  };
  const onPointerUp = () => {
    stateRef.current.dragging = false;
  };

  const showSlider = Boolean(header && header.interactionKind && header.interactionKind !== "recolor");
  const hasRecolorablePart = Boolean(header?.parts.some(p => p.recolorable !== false));
  const kindIcon =
    header?.interactionKind === "magnetic-snap" ? "🧲 " :
    header?.interactionKind === "lid-reveal" || header?.interactionKind === "rose-bloom" ? "💍 " :
    header?.interactionKind === "lamp-glow" || header?.interactionKind === "lamp-stash" ? "🕯 " :
    header?.interactionKind === "tube-reveal" ? "🧪 " : "";

  return (
    <div
      ref={wrapRef}
      className={`val-3d-stage${header?.hasLampGlow ? " is-lamp-stage" : ""}${compact ? " is-pdp-3d" : ""}`}
    >
      <div className="val-3d-canvas-box">
        {loading && (
          <div className="val-3d-loading">
            <img src={poster} alt={productName} />
            <span>Loading Real 3D Studio Mesh…</span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="val-3d-canvas"
          aria-label={`Interactive 3D model of ${productName}. Drag to rotate, scroll to zoom.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        <div className="val-3d-hud-top">
          <span className="val-3d-chip">🧊 Real CAD · Drag to Spin</span>
          <button
            type="button"
            className={`val-3d-chip val-3d-chip-btn${autoRotate ? " is-on" : ""}`}
            onClick={() => setAutoRotate(v => !v)}
          >
            {autoRotate ? "⟳ Auto-Spin ON" : "⟳ Spin Paused"}
          </button>
        </div>
      </div>

      {(showSlider || hasRecolorablePart) && (
        <div className="val-3d-controls-bar">
          {showSlider && (
            <label className="val-3d-slider-row">
              <span>
                {kindIcon}
                {header?.interactionLabel}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={actionPct}
                aria-label={header?.interactionLabel || "Interactive 3D mechanism slider"}
                onChange={e => setActionPct(Number(e.target.value))}
              />
            </label>
          )}
          {hasRecolorablePart && (
            <div className="val-3d-swatches" role="radiogroup" aria-label="Preview studio matte filament shade in 3D">
              <span className="val-3d-swatch-lbl">
                Shade{effectiveSwatch ? `: ${effectiveSwatch.label}` : ":"}
              </span>
              <div className="val-3d-swatch-dots">
                {VALENTINE_STUDIO_SWATCHES.map(sw => {
                  const selected = effectiveSwatch?.id === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={sw.label}
                      title={sw.label}
                      className={`val-3d-swatch-dot${selected ? " is-active" : ""}`}
                      style={{ backgroundColor: sw.hex }}
                      onClick={() => handleSwatchPick(sw)}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
