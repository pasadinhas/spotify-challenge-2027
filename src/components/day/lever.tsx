"use client";

import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import { type PointerEvent, useEffect, useRef } from "react";

// The arm turns around a horizontal axle, so it swings towards the viewer.
// Angles are in degrees from vertical; positive is towards the viewer.
const REST = -14;
const HOVER = -4;
const DOWN = 118;
/** Let go beyond this angle and the pull completes by itself. */
const COMMIT = 60;

// Geometry, in viewBox units.
const VIEW = { x: 14, y: 20, width: 92, height: 186 };
const PIVOT = { x: 60, y: 120 };
const ARM_LENGTH = 78;
const CAMERA_DISTANCE = 320;
const CAMERA_HEIGHT = 40;

/** Where the ball is on screen, and how big, with the arm at this angle. */
function project(angle: number) {
  const radians = (angle * Math.PI) / 180;
  const height = ARM_LENGTH * Math.cos(radians);
  const depth = ARM_LENGTH * Math.sin(radians);
  const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - depth);
  const y = PIVOT.y - CAMERA_HEIGHT - (height - CAMERA_HEIGHT) * scale;
  return { y, scale, depth };
}

/** The angle that puts the ball at this height on screen. */
function angleAt(y: number) {
  let low = REST;
  let high = DOWN;
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (project(middle).y < y) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** The SVG attributes of every moving part. */
function pose(angle: number) {
  const { x } = PIVOT;
  const { y, scale, depth } = project(angle);
  const tip = 4 * scale;
  // Round off the end of the arm on the far side of the ball.
  const round = y < PIVOT.y ? 1 : 0;
  const lift = Math.max(depth, 0) / ARM_LENGTH;
  return {
    arm: `M${x - 5.5} ${PIVOT.y}L${x - tip} ${y}H${x + tip}L${x + 5.5} ${PIVOT.y}A5.5 5.5 0 0 ${round} ${x - 5.5} ${PIVOT.y}Z`,
    ball: `translate(${x} ${y}) scale(${scale})`,
    // The collar sits between the arm and the ball, on the pivot's side.
    collar: `translate(${x} ${y + (PIVOT.y - y) * 0.24}) scale(${scale})`,
    shadow: `translate(${x + 3 + lift * 5} ${y + 6 + lift * 12}) scale(${scale})`,
    shadowOpacity: String(0.55 - lift * 0.2),
  };
}

const INITIAL = pose(REST);

export function Lever({
  spinning,
  revealed,
  onSpin,
}: {
  spinning: boolean;
  revealed: boolean;
  /** Called when the lever reaches the bottom. */
  onSpin: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const angle = useMotionValue(REST);
  const pulling = useRef(false);
  const mounted = useRef(true);
  const drag = useRef<{ from: number; ballY: number; moved: boolean }>(null);
  const suppressClick = useRef(false);

  const svg = useRef<SVGSVGElement>(null);
  const arm = useRef<SVGPathElement>(null);
  const ball = useRef<SVGGElement>(null);
  const collar = useRef<SVGGElement>(null);
  const shadow = useRef<SVGGElement>(null);

  useMotionValueEvent(angle, "change", (value) => {
    const next = pose(value);
    arm.current?.setAttribute("d", next.arm);
    ball.current?.setAttribute("transform", next.ball);
    collar.current?.setAttribute("transform", next.collar);
    shadow.current?.setAttribute("transform", next.shadow);
    shadow.current?.setAttribute("opacity", next.shadowOpacity);
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      angle.stop();
    };
  }, [angle]);

  function settle(target = REST) {
    if (reducedMotion) angle.set(target);
    else
      animate(angle, target, { type: "spring", stiffness: 170, damping: 13 });
  }

  async function pull() {
    if (pulling.current || spinning) return;
    pulling.current = true;

    if (!reducedMotion) {
      const from = angle.get();
      const left = (DOWN - from) / (DOWN - REST);
      await animate(angle, DOWN, {
        duration: 0.16 + 0.3 * left,
        ease: [0.5, 0, 0.85, 0.6],
      });
      if (!mounted.current) return;
    }

    onSpin();

    if (!reducedMotion) {
      // Knock against the end stop before springing back up.
      await animate(angle, [DOWN, DOWN - 9, DOWN, DOWN - 3, DOWN], {
        duration: 0.34,
        ease: "easeOut",
      });
      if (!mounted.current) return;
    }
    pulling.current = false;
    settle();
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    suppressClick.current = false;
    if (event.button !== 0 || pulling.current || spinning) return;
    angle.stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      from: event.clientY,
      ballY: project(angle.get()).y,
      moved: false,
    };
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current || !svg.current) return;
    const pixels = event.clientY - drag.current.from;
    if (!drag.current.moved && Math.abs(pixels) < 4) return;
    drag.current.moved = true;
    suppressClick.current = true;
    const unit = VIEW.height / svg.current.getBoundingClientRect().height;
    angle.set(angleAt(drag.current.ballY + pixels * unit));
  }

  function endDrag(cancelled: boolean) {
    const moved = drag.current?.moved;
    drag.current = null;
    // Without movement it's a plain click, which onClick handles.
    if (!moved) {
      if (cancelled) settle();
      return;
    }
    if (!cancelled && angle.get() >= COMMIT) void pull();
    else settle();
  }

  function hover(event: PointerEvent, target: number) {
    if (event.pointerType !== "mouse" || reducedMotion) return;
    if (drag.current || pulling.current || spinning) return;
    settle(target);
  }

  return (
    <button
      type="button"
      onClick={(event) => {
        // Keyboard clicks have no detail, and never follow a drag.
        if (event.detail !== 0 && suppressClick.current) return;
        void pull();
      }}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={() => endDrag(false)}
      onPointerCancel={() => endDrag(true)}
      onPointerEnter={(event) => hover(event, HOVER)}
      onPointerLeave={(event) => hover(event, REST)}
      disabled={spinning}
      aria-label={spinning ? "Slot machine is spinning" : "Pull lever to spin"}
      className="group flex w-20 cursor-grab touch-none flex-col items-center gap-2 rounded-2xl text-center select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary active:cursor-grabbing disabled:cursor-wait sm:w-32"
    >
      <svg
        ref={svg}
        aria-hidden="true"
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
        className="w-full overflow-visible sm:w-28"
      >
        <LeverPaint />

        {/* Mounting plate */}
        <rect
          x="31"
          y="67"
          width="58"
          height="112"
          rx="17"
          fill="#000"
          opacity="0.45"
          filter="url(#lever-blur)"
        />
        <rect
          x="32"
          y="62"
          width="56"
          height="112"
          rx="16"
          fill="url(#lever-plate-edge)"
        />
        <rect
          x="34"
          y="64"
          width="52"
          height="108"
          rx="14"
          fill="url(#lever-plate)"
        />
        {[74, 162].map((y) => (
          <g key={y} transform={`translate(60 ${y})`}>
            <circle r="3.6" fill="url(#lever-screw)" />
            <path d="M-2.2 -1.4L2.2 1.4" stroke="#111" strokeWidth="1" />
          </g>
        ))}

        {/* The slot the arm travels in, and its axle */}
        <rect
          x="50"
          y="83"
          width="20"
          height="70"
          rx="10"
          fill="#050505"
          stroke="#ffffff"
          strokeOpacity="0.14"
        />
        <rect
          x="41"
          y="109"
          width="38"
          height="22"
          rx="6"
          fill="url(#lever-axle)"
        />
        <path d="M46 109V131M74 109V131" stroke="#000" strokeOpacity="0.5" />

        {/* Moving parts, drawn by pose() */}
        <g
          ref={shadow}
          transform={INITIAL.shadow}
          opacity={INITIAL.shadowOpacity}
        >
          <circle r="18" fill="#000" filter="url(#lever-blur)" />
        </g>
        <path
          ref={arm}
          d={INITIAL.arm}
          fill="url(#lever-chrome)"
          stroke="#000"
          strokeOpacity="0.35"
          strokeWidth="0.75"
        />
        <g ref={collar} transform={INITIAL.collar}>
          <rect
            x="-7.5"
            y="-4"
            width="15"
            height="8"
            rx="2.5"
            fill="url(#lever-collar)"
          />
        </g>
        <g ref={ball} transform={INITIAL.ball}>
          <g className="transition-[filter] group-hover:brightness-110">
            <circle r="19" fill="url(#lever-ball)" />
            <circle
              r="18.4"
              fill="none"
              stroke="url(#lever-rim)"
              strokeWidth="1.2"
            />
            <ellipse
              cx="-6.5"
              cy="-9"
              rx="7"
              ry="4.2"
              fill="url(#lever-shine)"
              transform="rotate(-32 -6.5 -9)"
            />
          </g>
        </g>
      </svg>
      <span className="rounded-full bg-primary px-3 py-2 text-[10px] leading-tight font-black tracking-[0.12em] text-primary-foreground uppercase shadow-lg transition group-hover:bg-red-400 group-disabled:opacity-60 sm:px-3 sm:text-xs sm:whitespace-nowrap">
        {spinning ? "Rolling…" : revealed ? "Spin again" : "Pull to spin"}
      </span>
    </button>
  );
}

function LeverPaint() {
  return (
    <defs>
      <filter id="lever-blur" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
      <linearGradient id="lever-plate" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#4a4a4d" />
        <stop offset="0.45" stopColor="#2b2b2d" />
        <stop offset="1" stopColor="#1a1a1b" />
      </linearGradient>
      <linearGradient id="lever-plate-edge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#a5a5aa" />
        <stop offset="0.3" stopColor="#55555a" />
        <stop offset="1" stopColor="#0c0c0c" />
      </linearGradient>
      <radialGradient id="lever-screw" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#d6d6da" />
        <stop offset="1" stopColor="#4c4c50" />
      </radialGradient>
      <linearGradient id="lever-axle" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a3a3d" />
        <stop offset="0.25" stopColor="#e4e4e8" />
        <stop offset="0.45" stopColor="#8b8b91" />
        <stop offset="1" stopColor="#1c1c1e" />
      </linearGradient>
      {/* In viewBox units, so it survives the arm pointing at the viewer. */}
      <linearGradient
        id="lever-chrome"
        gradientUnits="userSpaceOnUse"
        x1="54"
        y1="0"
        x2="66"
        y2="0"
      >
        <stop offset="0" stopColor="#55555a" />
        <stop offset="0.3" stopColor="#ffffff" />
        <stop offset="0.5" stopColor="#c3c3c9" />
        <stop offset="0.75" stopColor="#66666c" />
        <stop offset="1" stopColor="#a0a0a6" />
      </linearGradient>
      <linearGradient id="lever-collar" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3f3f43" />
        <stop offset="0.3" stopColor="#f6f6f8" />
        <stop offset="0.65" stopColor="#77777d" />
        <stop offset="1" stopColor="#2c2c2f" />
      </linearGradient>
      <radialGradient id="lever-ball" cx="0.36" cy="0.3" r="0.75">
        <stop offset="0" stopColor="#ff9a92" />
        <stop offset="0.25" stopColor="#f04b4b" />
        <stop offset="0.6" stopColor="#c01f24" />
        <stop offset="1" stopColor="#4d070b" />
      </radialGradient>
      <linearGradient id="lever-rim" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0.55" stopColor="#ff8a7a" stopOpacity="0" />
        <stop offset="1" stopColor="#ff8a7a" stopOpacity="0.7" />
      </linearGradient>
      <linearGradient id="lever-shine" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.05" />
      </linearGradient>
    </defs>
  );
}
