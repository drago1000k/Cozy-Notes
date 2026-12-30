import { useEffect, useRef, useState } from 'react';

const PAW_TRANSITION = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Interactive SVG Fox Mascot Avatar for the Login / Sign-Up screen.
 * Modes:
 *  - 'idle'  : tracks mouse cursor via continuous rAF lerp loop + native SVG setAttribute
 *  - 'email' : gazes downward (y = +0.75) sweeping X (-0.9..+0.9) with email caretProgress
 *  - 'cover' : raises both furry paws over closed eyes, recentering gaze to (0, 0)
 *  - 'peek'  : left paw covers left eye, right paw lowers partway; peeking eye tracks
 *              password caretProgress while typing and mouse cursor when moving the pointer
 */
export default function InteractiveFoxAvatar({
  mode = 'idle',
  caretProgress = 0,
  caretTick = 0,
  compact = false,
}) {
  const svgRef = useRef(null);
  const headRef = useRef(null);
  const muzzleRef = useRef(null);
  const pupilsRef = useRef(null);

  const rafRef = useRef(null);
  const modeRef = useRef(mode);
  const caretProgressRef = useRef(caretProgress);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const lastTypedAtRef = useRef(0);
  const lastPointerPosRef = useRef(null);
  const [isBlinking, setIsBlinking] = useState(false);

  // Sync refs and update targetRef when mode changes or the user types/moves caret
  useEffect(() => {
    const p = Math.max(0, Math.min(1, Number(caretProgress) || 0));
    modeRef.current = mode;
    caretProgressRef.current = p;

    if (mode === 'email') {
      targetRef.current = { x: -0.9 + p * 1.8, y: 0.75 };
    } else if (mode === 'cover') {
      targetRef.current = { x: 0, y: 0 };
    } else if (mode === 'peek') {
      lastTypedAtRef.current = performance.now();
      targetRef.current = { x: -0.9 + p * 1.8, y: 0.75 };
    }
  }, [mode, caretProgress, caretTick]);

  // Single continuous rAF gaze loop + window mousemove/pointermove listeners.
  // Always runs (never early-returns on OS prefers-reduced-motion).
  useEffect(() => {
    const applyGaze = (nx, ny) => {
      if (headRef.current) {
        const hx = (nx * 1.8).toFixed(2);
        const hy = (ny * 1.2).toFixed(2);
        headRef.current.setAttribute('transform', `translate(${hx}, ${hy})`);
      }
      if (muzzleRef.current) {
        const mx = (nx * 2.5).toFixed(2);
        const my = (ny * 1.8).toFixed(2);
        muzzleRef.current.setAttribute('transform', `translate(${mx}, ${my})`);
      }
      if (pupilsRef.current) {
        const px = (nx * 5.0).toFixed(2);
        const py = (ny * 3.5).toFixed(2);
        pupilsRef.current.setAttribute('transform', `translate(${px}, ${py})`);
      }
    };

    const updateTargetFromPointer = (clientX, clientY) => {
      const activeMode = modeRef.current;
      // Strictly ignore pointer in 'email' and 'cover' modes
      if ((activeMode !== 'idle' && activeMode !== 'peek') || !svgRef.current) return;

      const prevPos = lastPointerPosRef.current;
      lastPointerPosRef.current = { x: clientX, y: clientY };

      if (activeMode === 'peek') {
        // Ignore mouse movements for 800ms after typing in the password field
        if (performance.now() - lastTypedAtRef.current < 800) return;
        // Require a deliberate cursor movement (> 6px) to avoid touchpad jitter
        if (prevPos && Math.hypot(clientX - prevPos.x, clientY - prevPos.y) <= 6) return;
      }

      const rect = svgRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      // Soft distance falloff (~220px radius) for smooth, clearly visible gaze
      const strength = Math.min(1, dist / 220);

      targetRef.current = {
        x: Math.max(-1, Math.min(1, Math.cos(angle) * strength)),
        y: Math.max(-1, Math.min(1, Math.sin(angle) * strength)),
      };
    };

    const onPointerMove = (e) => updateTargetFromPointer(e.clientX, e.clientY);
    const onMouseMove = (e) => updateTargetFromPointer(e.clientX, e.clientY);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
      cur.x += (tgt.x - cur.x) * 0.18;
      cur.y += (tgt.y - cur.y) * 0.18;
      applyGaze(cur.x, cur.y);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onMouseMove);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Occasional gentle natural blink every ~4–6s in idle/email modes
  useEffect(() => {
    if (mode === 'cover' || mode === 'peek') {
      return;
    }

    let blinkStartId = null;
    let blinkEndId = null;
    const scheduleNext = () => {
      const delay = 4000 + Math.random() * 2200;
      blinkStartId = setTimeout(() => {
        setIsBlinking(true);
        blinkEndId = setTimeout(() => {
          setIsBlinking(false);
          scheduleNext();
        }, 140);
      }, delay);
    };
    scheduleNext();

    return () => {
      if (blinkStartId) clearTimeout(blinkStartId);
      if (blinkEndId) clearTimeout(blinkEndId);
    };
  }, [mode]);

  const isCover = mode === 'cover';
  const isPeek = mode === 'peek';
  const leftEyeClosed = isCover || isPeek || isBlinking;
  const rightEyeClosed = isCover || isBlinking;

  const pawStyle = (transform) => ({
    transform,
    transformOrigin: 'center bottom',
    transition: PAW_TRANSITION,
  });

  return (
    <div
      aria-hidden="true"
      className={`mx-auto rounded-full overflow-hidden select-none shrink-0 ${
        compact
          ? 'mb-1.5 w-[72px] h-[72px] sm:w-[78px] sm:h-[78px]'
          : 'mb-2.5 w-[86px] h-[86px] sm:w-[96px] sm:h-[96px]'
      }`}
      style={{
        background: 'linear-gradient(180deg, #F3E6D3 0%, #EAD6BC 100%)',
        border: '2px solid #C9B49A',
      }}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 120 120"
        className="w-full h-full block"
        role="img"
        aria-label="Cozy Notes fox mascot"
      >
        {/* Soft collar / shoulders silhouette (scarf-free warm orange fox) */}
        <path
          d="M22 122 C24 98, 40 88, 60 88 C80 88, 96 98, 98 122 Z"
          fill="#C9561E"
        />
        <path
          d="M44 90 C48 104, 54 114, 60 116 C66 114, 72 104, 76 90 C71 92, 65 93, 60 93 C55 93, 49 92, 44 90 Z"
          fill="#FBF0DF"
        />
        {/* Crisp blue tie matching Cozy Notes' fox mascot */}
        <polygon points="56,93 64,93 62.5,99 57.5,99" fill="#2563EB" />
        <polygon points="57.5,99 62.5,99 65,114 60,119 55,114" fill="#3B82F6" />

        {/* Dedicated inner Head & Ears Layer (zero React style/transform conflicts) */}
        <g ref={headRef}>
          {/* Left ear */}
          <path d="M27 52 L22 16 L50 38 Z" fill="#D96226" stroke="#8C3812" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M22 16 L34 26 L26 30 Z" fill="#4A2E1B" />
          <path d="M31 46 L28 24 L45 38 Z" fill="#FBE6CC" />

          {/* Right ear */}
          <path d="M93 52 L98 16 L70 38 Z" fill="#D96226" stroke="#8C3812" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M98 16 L86 26 L94 30 Z" fill="#4A2E1B" />
          <path d="M89 46 L92 24 L75 38 Z" fill="#FBE6CC" />

          {/* Main head fur */}
          <ellipse cx="60" cy="60" rx="37" ry="30" fill="#E87231" />
          {/* Fluffy side cheek tufts */}
          <path d="M22 58 C18 65, 22 72, 30 74 C28 67, 29 61, 22 58 Z" fill="#FBF0DF" />
          <path d="M98 58 C102 65, 98 72, 90 74 C92 67, 91 61, 98 58 Z" fill="#FBF0DF" />
          {/* Soft cream cheek/jaw mask */}
          <path
            d="M24 62 C26 82, 42 90, 60 90 C78 90, 94 82, 96 62 C86 64, 74 61, 60 70 C46 61, 34 64, 24 62 Z"
            fill="#FBF0DF"
          />

          {/* Subtle eyebrows */}
          <path d="M38 48 Q44 45 49 48" stroke="#8C3812" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M71 48 Q76 45 82 48" stroke="#8C3812" strokeWidth="2.2" strokeLinecap="round" fill="none" />

          {/* Eye whites */}
          {leftEyeClosed ? (
            <path d="M39 58 Q45 62 51 58" stroke="#2D1C12" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          ) : (
            <circle cx="45" cy="57" r="7.2" fill="#FFFFFF" />
          )}

          {rightEyeClosed ? (
            <path d="M69 58 Q75 62 81 58" stroke="#2D1C12" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          ) : (
            <circle cx="75" cy="57" r="7.2" fill="#FFFFFF" />
          )}

          {/* Dedicated inner Pupils Layer (zero React style/transform conflicts) */}
          <g ref={pupilsRef}>
            {!leftEyeClosed && (
              <>
                <circle cx="45" cy="57" r="3.4" fill="#2D1C12" />
                <circle cx="46.2" cy="55.6" r="1.3" fill="#FFFFFF" />
              </>
            )}
            {!rightEyeClosed && (
              <>
                <circle cx="75" cy="57" r="3.4" fill="#2D1C12" />
                <circle cx="76.2" cy="55.6" r="1.3" fill="#FFFFFF" />
              </>
            )}
          </g>

          {/* Dedicated inner Snout / Muzzle Layer (zero React style/transform conflicts) */}
          <g ref={muzzleRef}>
            <ellipse cx="60" cy="70.5" rx="6.2" ry="4.4" fill="#3A2419" />
            <ellipse cx="58.4" cy="69.2" rx="1.8" ry="1.1" fill="#FFFFFF" opacity="0.55" />
            <path
              d="M52 76.5 Q56 80.5 60 76.5 Q64 80.5 68 76.5"
              stroke="#5A3928"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* Left articulated foreground paw */}
        <g
          style={pawStyle(
            isCover || isPeek
              ? 'translate(4px, -42px) rotate(12deg)'
              : 'translate(0px, 0px) rotate(0deg)'
          )}
        >
          <rect x="26" y="92" width="24" height="30" rx="12" fill="#E87231" stroke="#8C3812" strokeWidth="1.2" />
          <ellipse cx="38" cy="100" rx="8" ry="5.5" fill="#FBF0DF" />
          <circle cx="33" cy="96" r="2.2" fill="#4A2E1B" />
          <circle cx="38" cy="94.5" r="2.2" fill="#4A2E1B" />
          <circle cx="43" cy="96" r="2.2" fill="#4A2E1B" />
        </g>

        {/* Right articulated foreground paw */}
        <g
          style={pawStyle(
            isCover
              ? 'translate(-4px, -42px) rotate(-12deg)'
              : isPeek
              ? 'translate(-2px, -21px) rotate(-6deg)'
              : 'translate(0px, 0px) rotate(0deg)'
          )}
        >
          <rect x="70" y="92" width="24" height="30" rx="12" fill="#E87231" stroke="#8C3812" strokeWidth="1.2" />
          <ellipse cx="82" cy="100" rx="8" ry="5.5" fill="#FBF0DF" />
          <circle cx="77" cy="96" r="2.2" fill="#4A2E1B" />
          <circle cx="82" cy="94.5" r="2.2" fill="#4A2E1B" />
          <circle cx="87" cy="96" r="2.2" fill="#4A2E1B" />
        </g>
      </svg>
    </div>
  );
}
