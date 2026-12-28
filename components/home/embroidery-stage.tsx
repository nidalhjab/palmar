/**
 * The homepage hero picture: a close-up of knitted jersey with PALMAR being
 * machine-embroidered into it. Pure SVG + CSS keyframes (see `.emb-*` in
 * globals.css), so it plays once on every page load like a GIF and then holds
 * on the finished embroidery. With reduced motion the finished piece shows at once.
 *
 * Two stacked SVGs: the fabric (heavy filters, never repaints) and the
 * embroidery on top (animated). Sequence: needle drops in → running-stitch
 * underlay → raised satin fill → cherry underline → needle leaves → thread sheen.
 */

// The word is pinned to an exact width (textLength) so each pass can sweep it.
const WORD_X = 58;
const WORD_W = 284;
const BASELINE = 272;

function Word({ className }: { className: string }) {
  return (
    <text x={WORD_X} y={BASELINE} textLength={WORD_W} lengthAdjust="spacingAndGlyphs" className={`emb-word ${className}`}>
      PALMAR
    </text>
  );
}

export function EmbroideryStage({ alt, caption }: { alt: string; caption: string }) {
  return (
    <figure
      dir="ltr"
      className="emb unmask relative order-2 aspect-[4/5] overflow-hidden rounded-lg lg:aspect-square"
      style={{ "--delay": "150ms" } as React.CSSProperties}
    >
      {/* ── Fabric: jersey knit, warped by soft folds, with grain and light falloff ── */}
      <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <defs>
          {/* One jersey "V": two slanted loops per wale. */}
          <pattern id="emb-knit" width="5" height="4.4" patternUnits="userSpaceOnUse">
            <rect width="5" height="4.4" className="emb-knit-gap" />
            <ellipse cx="1.35" cy="2.2" rx="1.05" ry="2.35" transform="rotate(-24 1.35 2.2)" className="emb-knit-loop" />
            <ellipse cx="3.65" cy="2.2" rx="1.05" ry="2.35" transform="rotate(24 3.65 2.2)" className="emb-knit-loop" />
            <ellipse cx="1.1" cy="1.5" rx="0.35" ry="1.1" transform="rotate(-24 1.1 1.5)" className="emb-knit-shine" />
            <ellipse cx="3.4" cy="1.5" rx="0.35" ry="1.1" transform="rotate(24 3.4 1.5)" className="emb-knit-shine" />
          </pattern>
          <filter id="emb-cloth" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            {/* gentle folds: low-frequency noise warps the knit and lights it */}
            <feTurbulence type="fractalNoise" baseFrequency="0.006 0.011" numOctaves="2" seed="7" result="folds" />
            <feDisplacementMap in="SourceGraphic" in2="folds" scale="14" xChannelSelector="R" yChannelSelector="G" result="warped" />
            <feDiffuseLighting in="folds" surfaceScale="9" lightingColor="#fff" result="light">
              <feDistantLight azimuth="235" elevation="58" />
            </feDiffuseLighting>
            <feComposite in="warped" in2="light" operator="arithmetic" k1="1.18" k2="0" k3="0" k4="0" result="lit" />
            {/* fibre grain */}
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.22 0" result="grainA" />
            <feBlend in="grainA" in2="lit" mode="overlay" />
          </filter>
          <radialGradient id="emb-falloff" cx="38%" cy="32%" r="85%">
            <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="0.55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.38" />
          </radialGradient>
        </defs>
        <rect x="-20" y="-20" width="440" height="540" fill="url(#emb-knit)" filter="url(#emb-cloth)" />
        <rect width="400" height="500" fill="url(#emb-falloff)" />
      </svg>

      {/* ── Embroidery + needle ── */}
      <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt} className="absolute inset-0 size-full">
        <defs>
          {/* Satin: parallel strands, each shaded round like twisted thread. */}
          <linearGradient id="emb-strand" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" className="emb-strand-edge" />
            <stop offset="0.45" className="emb-strand-mid" />
            <stop offset="0.6" className="emb-strand-hi" />
            <stop offset="1" className="emb-strand-edge" />
          </linearGradient>
          <pattern id="emb-satin" width="2.6" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(62)">
            <rect width="2.6" height="8" fill="url(#emb-strand)" />
          </pattern>
          <linearGradient id="emb-cherry-strand" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#e2565e" />
            <stop offset="0.5" stopColor="#b4232c" />
            <stop offset="1" stopColor="#6e1117" />
          </linearGradient>
          {/* Raised thread: bevel highlight from the shape's own alpha, shadow on the cloth, slight pucker halo. */}
          <filter id="emb-raise" x="-10%" y="-30%" width="120%" height="160%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="soft" />
            <feSpecularLighting in="soft" surfaceScale="1.4" specularConstant="0.6" specularExponent="30" lightingColor="#fff" result="spec">
              <feDistantLight azimuth="235" elevation="42" />
            </feSpecularLighting>
            <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
            <feDiffuseLighting in="soft" surfaceScale="1.4" diffuseConstant="1.35" lightingColor="#fff" result="diff">
              <feDistantLight azimuth="235" elevation="42" />
            </feDiffuseLighting>
            <feComposite in="SourceGraphic" in2="diff" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="shaded" />
            <feComposite in="specIn" in2="shaded" operator="arithmetic" k1="0" k2="0.25" k3="1" k4="0" result="thread" />
            <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="sb" />
            <feOffset in="sb" dx="1.2" dy="2" result="so" />
            <feFlood floodColor="#000" floodOpacity="0.55" />
            <feComposite in2="so" operator="in" result="shadow" />
            <feMorphology in="SourceAlpha" operator="dilate" radius="2.5" result="halo0" />
            <feGaussianBlur in="halo0" stdDeviation="3" result="halo1" />
            <feFlood floodColor="#000" floodOpacity="0.18" />
            <feComposite in2="halo1" operator="in" result="pucker" />
            <feMerge>
              <feMergeNode in="pucker" />
              <feMergeNode in="shadow" />
              <feMergeNode in="thread" />
            </feMerge>
          </filter>
          <linearGradient id="emb-steel" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#6b7183" />
            <stop offset="0.35" stopColor="#f4f6fb" />
            <stop offset="0.6" stopColor="#a9aebd" />
            <stop offset="1" stopColor="#4a4f5f" />
          </linearGradient>
          <linearGradient id="emb-sheen" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <filter id="emb-blur-shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
          <clipPath id="emb-clip-outline">
            <rect className="emb-sweep emb-sweep-outline" x={WORD_X - 8} y="200" width={WORD_W + 16} height="90" />
          </clipPath>
          <clipPath id="emb-clip-satin">
            <rect className="emb-sweep emb-sweep-satin" x={WORD_X - 8} y="200" width={WORD_W + 16} height="90" />
          </clipPath>
          <clipPath id="emb-clip-under">
            <rect className="emb-sweep emb-sweep-under" x="84" y="290" width="232" height="22" />
          </clipPath>
          <mask id="emb-word-mask">
            <Word className="emb-mask-fill" />
          </mask>
        </defs>

        {/* pass 1: running-stitch underlay */}
        <g clipPath="url(#emb-clip-outline)" filter="url(#emb-raise)">
          <Word className="emb-underlay" />
        </g>
        {/* pass 2: satin fill */}
        <g clipPath="url(#emb-clip-satin)" filter="url(#emb-raise)">
          <Word className="emb-satin" />
        </g>
        {/* pass 3: cherry running stitch */}
        <g clipPath="url(#emb-clip-under)" filter="url(#emb-raise)">
          <path d="M90 300 Q200 307 310 300" className="emb-under" fill="none" />
        </g>
        {/* a glint of light runs across the finished satin */}
        <g mask="url(#emb-word-mask)">
          <rect className="emb-sheen" x="0" y="200" width="70" height="90" fill="url(#emb-sheen)" />
        </g>

        {/* needle with its thread; tip at the origin */}
        <g className="emb-needle">
          <g className="emb-needle-bob">
            <path d="M5 4 C 30 -70, 80 -150, 150 -260" className="emb-needle-thread-shadow" fill="none" filter="url(#emb-blur-shadow)" />
            <g transform="rotate(16)">
              <path d="M3 5 L5 -80 L9 -80 L6 5 Z" fill="#000" opacity="0.35" filter="url(#emb-blur-shadow)" className="emb-needle-shadow" />
              <path d="M-0.15 0 L-1.9 -26 L-2.1 -84 Q0 -88 2.1 -84 L1.9 -26 L0.15 0 Z" fill="url(#emb-steel)" />
              <rect x="-0.6" y="-80" width="1.2" height="7" rx="0.6" fill="#1a1d28" />
            </g>
            <path d="M21 -74 C 26 -120, 60 -170, 130 -300" className="emb-needle-thread" fill="none" />
          </g>
        </g>
      </svg>

      <figcaption className="emb-caption reveal absolute start-5 bottom-4 rounded-full px-3 py-1 text-sm backdrop-blur" style={{ "--delay": "5600ms" } as React.CSSProperties}>
        {caption}
      </figcaption>
    </figure>
  );
}
