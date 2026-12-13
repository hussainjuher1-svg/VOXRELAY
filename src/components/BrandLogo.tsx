export function BrandMark({
  size = 28,
  pulsing = false,
  className = '',
}: {
  size?: number;
  pulsing?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`vr-brand-mark${pulsing ? ' is-pulsing' : ''}${className ? ` ${className}` : ''}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        fontFamily: "var(--vr-font-serif, 'Instrument Serif', Georgia, serif)",
        fontSize: Math.max(14, size * 0.82),
        lineHeight: 1,
        color: 'var(--vr-accent-brand, #A8371F)',
        letterSpacing: '-0.04em',
      }}
    >
      “”
    </span>
  );
}

export function BrandWordmark({
  size = 28,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`vr-wordmark${className ? ` ${className}` : ''}`}
      style={{
        display: 'inline-flex',
        alignItems: 'baseline',
        gap: '0.28em',
        fontFamily: "var(--vr-font-serif, 'Instrument Serif', Georgia, serif)",
        fontWeight: 400,
        lineHeight: 1,
        color: 'var(--vr-forest, #1B4332)',
        fontSize: Math.max(18, size * 1.02),
      }}
    >
      <span style={{ color: 'var(--vr-accent-brand, #A8371F)', letterSpacing: '-0.04em' }}>“”</span>
      <span>
        Vox<em style={{ fontStyle: 'italic' }}>Relay</em>
      </span>
    </span>
  );
}
