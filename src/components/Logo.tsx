/** The Trebly mark: an eighth note whose stem and flag form the T, set on a four-line staff. */
export function Logo({ className, title = "Trebly" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="170 480 1300 720" role="img" aria-label={title} className={className}>
      <g stroke="#cccbb7" strokeWidth="18" strokeLinecap="butt">
        <line x1="184" x2="1448" y1="517" y2="517" />
        <line x1="184" x2="1448" y1="712" y2="712" />
        <line x1="184" x2="1448" y1="908" y2="908" />
        <line x1="184" x2="1448" y1="1104" y2="1104" />
      </g>
      <circle cx="445" cy="617" r="98" fill="#879674" />
      <path d="M440 716 C 565 716 645 688 700 580" fill="none" stroke="#879674" strokeWidth="30" strokeLinecap="round" />
      <line x1="718" y1="526" x2="511" y2="1072" stroke="#879674" strokeWidth="28" strokeLinecap="round" />
      <text x="604" y="1085" fontFamily="'EB Garamond', 'Palatino Linotype', Georgia, serif" fontStyle="italic" fontWeight="500" fontSize="400" fill="#a4a38c" textLength="684" lengthAdjust="spacingAndGlyphs">
        rebly
      </text>
    </svg>
  );
}
