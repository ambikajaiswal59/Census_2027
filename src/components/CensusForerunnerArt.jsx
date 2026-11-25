import { useId, useMemo } from "react";

// ─────────────────────────────────────────────────────────────
// The "Forerunner Census 2011" button picture, drawn in code (SVG) instead of a
// flat image, so the tricolour flag can float across the button.
//
// Fills the button; draw it inside a button that is 52px high. It keeps its
// proportions (400 x 52) and is centred when the button is narrower.
// ─────────────────────────────────────────────────────────────

const W = 400;
const H = 52;

const FLAG_COLORS = ["#FF9933", "#FFFFFF", "#138808"]; // saffron, white, green
const FLAG_LENGTH = 110; // flag length in picture units
const STRIPE_H = 4.2;
const FLAG_TOP = 33;

// Thinner flag used when it floats over the original picture ("flagOnly"): it keeps
// to the bottom edge so the picture's text stays readable.
const OVERLAY = { top: 25, stripeH: 5.0, amp: 2, opacity: 2.0 };

// A wavy band between two sine-shaped edges, as an SVG path. `phase` moves the wave,
// so animating between two phases makes the flag ripple.
function waveBand(
  stripe,
  phase,
  baseY = FLAG_TOP,
  stripeH = STRIPE_H,
  amp = 3.2,
) {
  const steps = 22;
  const edge = (x, row) =>
    baseY +
    row * stripeH +
    Math.sin((x / FLAG_LENGTH) * Math.PI * 2.4 + phase) *
      amp *
      (0.35 + x / FLAG_LENGTH);

  const top = [];
  const bottom = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = (i / steps) * FLAG_LENGTH;
    top.push(`${x.toFixed(1)} ${edge(x, stripe).toFixed(2)}`);
    bottom.push(`${x.toFixed(1)} ${edge(x, stripe + 1).toFixed(2)}`);
  }
  return `M${top.join(" L")} L${bottom.reverse().join(" L")} Z`;
}

// flagOnly: draw just the floating flag (transparent background) to lay over the
// original picture. Otherwise the whole button picture is drawn.
export default function CensusForerunnerArt({
  className = "",
  flagOnly = false,
}) {
  const uid = useId().replace(/:/g, "");

  const bands = useMemo(
    () =>
      FLAG_COLORS.map((color, i) => ({
        color,
        a: flagOnly
          ? waveBand(i, 0, OVERLAY.top, OVERLAY.stripeH, OVERLAY.amp)
          : waveBand(i, 0),
        b: flagOnly
          ? waveBand(i, Math.PI, OVERLAY.top, OVERLAY.stripeH, OVERLAY.amp)
          : waveBand(i, Math.PI),
      })),
    [flagOnly],
  );

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={flagOnly ? "none" : "xMidYMid meet"}
      role={flagOnly ? "presentation" : "img"}
      aria-hidden={flagOnly ? "true" : undefined}
      aria-label={flagOnly ? undefined : "Forerunner Census 2011"}
      className={className}
    >
      <style>{`
        @keyframes cfFly-${uid} {
          0%   { transform: translateX(-130px); }
          100% { transform: translateX(${W + 20}px); }
        }
        @keyframes cfBob-${uid} {
          0%   { transform: translateY(-2.5px) rotate(-3deg); }
          100% { transform: translateY(3px) rotate(3deg); }
        }
        .cf-fly-${uid} { animation: cfFly-${uid} 9s ease-in-out infinite alternate; }
        .cf-bob-${uid} { animation: cfBob-${uid} 1.8s ease-in-out infinite alternate; transform-origin: 0 40px; }
        @media (prefers-reduced-motion: reduce) {
          .cf-fly-${uid}, .cf-bob-${uid} { animation: none; }
          .cf-fly-${uid} { transform: translateX(20px); }
        }
      `}</style>

      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#061651" />
          <stop offset="0.55" stopColor="#0C2A74" />
          <stop offset="1" stopColor="#14378A" />
        </linearGradient>
        <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F7E9B0" />
          <stop offset="0.55" stopColor="#D9BE72" />
          <stop offset="1" stopColor="#A98A3E" />
        </linearGradient>
        <clipPath id={`pill-${uid}`}>
          <rect width={W} height={H} rx={H / 2} />
        </clipPath>
        <clipPath id={`india-${uid}`}>
          <path d="M352 5 l5 -1 4 4 4 -1 2 5 5 2 -1 5 6 1 -3 5 -4 1 -2 6 -5 3 -3 7 -3 7 -4 5 -3 -6 -1 -8 -5 -7 -4 -4 2 -6 -2 -5 5 -3 3 -5 z" />
        </clipPath>
        <pattern
          id={`dots-${uid}`}
          width="3.4"
          height="3.4"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1.7" cy="1.7" r="1" fill="#7C9AD8" />
        </pattern>
      </defs>

      <g clipPath={`url(#pill-${uid})`}>
        {!flagOnly && <rect width={W} height={H} fill={`url(#bg-${uid})`} />}

        {/* Dotted map of India, right side */}
        <g opacity={flagOnly ? 0 : 0.75} clipPath={`url(#india-${uid})`}>
          <rect
            x="340"
            y="0"
            width="60"
            height={H}
            fill={`url(#dots-${uid})`}
          />
        </g>

        {/* The floating flag: slides from one end to the other, rippling and bobbing */}
        <g className={`cf-fly-${uid}`}>
          <g
            className={`cf-bob-${uid}`}
            opacity={flagOnly ? OVERLAY.opacity : 1}
          >
            {bands.map((band) => (
              <path key={band.color} d={band.a} fill={band.color}>
                <animate
                  attributeName="d"
                  dur="1.6s"
                  repeatCount="indefinite"
                  values={`${band.a};${band.b};${band.a}`}
                  calcMode="spline"
                  keySplines=".45 0 .55 1;.45 0 .55 1"
                />
              </path>
            ))}
          </g>
        </g>

        {/* People + document icon, left */}
        {!flagOnly && (
          <>
            <g transform="translate(34 6)">
              <circle cx="8" cy="14" r="4.2" fill="#9DB4E8" />
              <path d="M1 30 a7 7 0 0 1 14 0 v2 h-14 z" fill="#9DB4E8" />
              <circle cx="24" cy="11" r="4.6" fill="#C2D2F4" />
              <path d="M16 30 a8 8 0 0 1 16 0 v2 h-16 z" fill="#C2D2F4" />
              <rect
                x="30"
                y="3"
                width="17"
                height="26"
                rx="2.5"
                fill="#F4F8FF"
              />
              <rect
                x="33"
                y="8"
                width="11"
                height="1.8"
                rx=".9"
                fill="#7C9AD8"
              />
              <rect
                x="33"
                y="12"
                width="11"
                height="1.8"
                rx=".9"
                fill="#7C9AD8"
              />
              <rect
                x="33"
                y="16"
                width="7"
                height="1.8"
                rx=".9"
                fill="#7C9AD8"
              />
              <path
                d="M34 23 l2.5 2.5 5 -5"
                stroke="#2F5DBA"
                strokeWidth="1.8"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* Text */}
            <text
              x="215"
              y="21"
              textAnchor="middle"
              fontFamily="inherit"
              fontSize="15"
              fontWeight="800"
              letterSpacing="1.2"
              fill="#FFFFFF"
            >
              FORERUNNER
            </text>
            <text
              x="215"
              y="42"
              textAnchor="middle"
              fontFamily="inherit"
              fontSize="23"
              fontWeight="800"
              letterSpacing="0.5"
              fill={`url(#gold-${uid})`}
              stroke="#6B561F"
              strokeWidth="0.4"
              paintOrder="stroke"
            >
              CENSUS 2011
            </text>
          </>
        )}
      </g>
    </svg>
  );
}