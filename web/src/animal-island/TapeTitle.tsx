// Torn-paper "tape" sticker used as a header on the date / weather cards.
// All decorative SVG paths are inlined so the component is self-contained.

const TAPE_SHAPE_D =
  'M 8 7 L 54 5 L 102 6 L 151 3 L 202 5 L 247 3 L 291 6 L 286 12 L 296 18 L 289 25 L 297 32 L 290 39 L 298 47 L 289 54 L 296 61 L 288 68 L 293 75 L 247 73 L 198 76 L 151 74 L 103 77 L 56 74 L 7 76 L 11 68 L 3 61 L 10 54 L 2 47 L 9 39 L 3 31 L 11 24 L 4 16 Z';
const CREASE_D = 'M 13 23 C 74 20, 124 25, 183 21 S 257 24, 289 20';

export function TapeTitle({ text }: { text: string }) {
  return (
    <div
      className="tape-title-anchor"
      style={
        {
          '--tape-width': 'clamp(10rem, 85%, 13.75rem)',
          '--tape-rotate': '-2deg',
          '--tape-offset': '30px',
          '--tape-text-color': '#14693f',
          '--tape-shadow': 'rgba(55, 135, 82, 0.18)',
        } as React.CSSProperties
      }
    >
      <div className="tape-title">
        <svg
          className="tape-title__surface"
          viewBox="0 0 300 80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="tape-title__shape"
            d={TAPE_SHAPE_D}
            fill="#ccebcf"
            stroke="#9ed1aa"
            strokeWidth="0.9"
          />
          <path
            className="tape-title__crease tape-title__crease--soft"
            d={CREASE_D}
            stroke="#7fbd91"
          />
          <g className="tape-title__scratches">
            <path d="M78 14 l12 5" />
            <path d="M195 63 l13 -5" />
            <path d="M263 28 l12 3" />
            <path d="M24 41 l13 -2" />
          </g>
        </svg>
        <div className="tape-title__text">
          <div className="text-base">{text}</div>
        </div>
      </div>
    </div>
  );
}
