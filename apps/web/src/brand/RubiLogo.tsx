/**
 * A pedra de rubi da marca. As mesmas faces geram o favicon (public/favicon.svg)
 * e o ícone do app desktop (apps/desktop/scripts/make-icon.mjs).
 */
const RUBI_FACETS = [
  { fill: '#ff4d6d', points: '20,10 44,10 40,24 24,24' }, // mesa (topo)
  { fill: '#e11d48', points: '20,10 24,24 8,24' },
  { fill: '#a3102f', points: '44,10 56,24 40,24' },
  { fill: '#c8143c', points: '8,24 24,24 32,56' },
  { fill: '#e8264f', points: '24,24 40,24 32,56' },
  { fill: '#7a0b22', points: '40,24 56,24 32,56' },
  { fill: '#ffffff', opacity: 0.35, points: '23,12 31,12 28,19' }, // brilho
] as const;

export function RubiLogo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="4 6 56 54"
      aria-hidden="true"
      focusable="false"
    >
      {RUBI_FACETS.map((f) => (
        <polygon
          key={f.points}
          points={f.points}
          fill={f.fill}
          opacity={'opacity' in f ? f.opacity : undefined}
        />
      ))}
    </svg>
  );
}

/** Logo + nome, para o topo da landing page e das telas de login. */
export function RubiWordmark({ size = 32 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size * 0.75 }}>
      <RubiLogo size={size} />
      Rubi
    </span>
  );
}
