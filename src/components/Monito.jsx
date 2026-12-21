// Monito: mascota original de llegandoalprime, dibujada en SVG y animada con CSS.
// Estados: feliz, orgulloso, neutral, preocupado, durmiendo, celebrando.
const CAFE = '#8a5a3b';
const CAFE_OSC = '#6b4029';
const PIEL = '#f3c9a0';
const TINTA = '#2d2a32';

export default function Monito({ estado = 'feliz', size = 120, salto = false, soloCara = false }) {
  const e = ESTADOS.includes(estado) ? estado : 'feliz';
  return (
    <svg
      className={`monito monito-${e} ${salto ? 'monito-salto' : ''}`}
      width={size}
      height={size}
      viewBox={soloCara ? '0 0 140 105' : '0 0 140 150'}
      role="img"
      aria-label={`Monito ${e}`}
    >
      <g className="monito-todo">
        {!soloCara && (
          <>
            {/* Cola */}
            <path className="monito-cola" d="M92 122c18 2 26-10 22-20-3-8-12-6-12 0" stroke={CAFE} strokeWidth="6" fill="none" strokeLinecap="round" />
            {/* Cuerpo */}
            <ellipse cx="70" cy="118" rx="24" ry="24" fill={CAFE} />
            <ellipse cx="70" cy="122" rx="15" ry="16" fill={PIEL} />
            <ellipse cx="58" cy="141" rx="9" ry="5" fill={CAFE_OSC} />
            <ellipse cx="82" cy="141" rx="9" ry="5" fill={CAFE_OSC} />
          </>
        )}

        {/* Cabeza */}
        <g className="monito-cabeza">
          <circle cx="30" cy="55" r="15" fill={CAFE} />
          <circle cx="30" cy="55" r="8" fill={PIEL} />
          <circle cx="110" cy="55" r="15" fill={CAFE} />
          <circle cx="110" cy="55" r="8" fill={PIEL} />
          <circle cx="70" cy="56" r="38" fill={CAFE} />
          <path d="M70 42c-10-11-32-6-28 15 2 13 13 24 28 24s26-11 28-24c4-21-18-26-28-15z" fill={PIEL} />
          <path d="M66 19c2-6 8-8 10-4" stroke={CAFE} strokeWidth="4" fill="none" strokeLinecap="round" />

          {/* Mejillas */}
          {['feliz', 'orgulloso', 'celebrando'].includes(e) && (
            <>
              <ellipse cx="50" cy="66" rx="5" ry="3" fill="#ff9a8a" opacity="0.7" />
              <ellipse cx="90" cy="66" rx="5" ry="3" fill="#ff9a8a" opacity="0.7" />
            </>
          )}

          <Ojos estado={e} />
          <Cejas estado={e} />
          <ellipse cx="70" cy="63" rx="3.5" ry="2.3" fill={CAFE_OSC} />
          <Boca estado={e} />
        </g>

        {!soloCara && (
          <>
              {/* Brazos */}
              <g className="monito-brazo monito-brazo-izq">
                <path d="M52 106c-10 6-14 14-14 20" stroke={CAFE} strokeWidth="9" fill="none" strokeLinecap="round" />
                <circle cx="38" cy="127" r="6" fill={PIEL} />
              </g>
              <g className="monito-brazo monito-brazo-der">
                <path d="M88 106c10 6 14 14 14 20" stroke={CAFE} strokeWidth="9" fill="none" strokeLinecap="round" />
                <circle cx="102" cy="127" r="6" fill={PIEL} />
              </g>
          </>
        )}
      </g>

      <Extras estado={e} soloCara={soloCara} />
    </svg>
  );
}

export const ESTADOS = ['feliz', 'orgulloso', 'neutral', 'preocupado', 'durmiendo', 'celebrando'];

function Ojos({ estado }) {
  if (estado === 'durmiendo') {
    return (
      <g stroke={TINTA} strokeWidth="2.6" fill="none" strokeLinecap="round">
        <path d="M54 53c3 3 7 3 10 0" />
        <path d="M76 53c3 3 7 3 10 0" />
      </g>
    );
  }
  if (estado === 'celebrando') {
    return (
      <g stroke={TINTA} strokeWidth="3" fill="none" strokeLinecap="round">
        <path d="M54 55c3-5 7-5 10 0" />
        <path d="M76 55c3-5 7-5 10 0" />
      </g>
    );
  }
  const r = estado === 'preocupado' ? 5.2 : 4.8;
  return (
    <g className="monito-ojos">
      <circle cx="59" cy="53" r={r} fill={TINTA} />
      <circle cx="81" cy="53" r={r} fill={TINTA} />
      <circle cx="60.5" cy="51.5" r="1.6" fill="#fff" />
      <circle cx="82.5" cy="51.5" r="1.6" fill="#fff" />
      {estado === 'orgulloso' && (
        <g fill={PIEL}>
          <rect x="53" y="46" width="12" height="5" />
          <rect x="75" y="46" width="12" height="5" />
        </g>
      )}
    </g>
  );
}

function Cejas({ estado }) {
  if (estado === 'preocupado') {
    return (
      <g stroke={CAFE_OSC} strokeWidth="2.5" strokeLinecap="round">
        <path d="M53 44l10 3" />
        <path d="M87 44l-10 3" />
      </g>
    );
  }
  if (estado === 'orgulloso') {
    return (
      <g stroke={CAFE_OSC} strokeWidth="2.5" strokeLinecap="round" fill="none">
        <path d="M53 44c3-2 7-2 10 0" />
        <path d="M77 42c3-2 7-2 10 1" />
      </g>
    );
  }
  return null;
}

function Boca({ estado }) {
  switch (estado) {
    case 'feliz':
      return <path d="M60 70c5 6 15 6 20 0" stroke={TINTA} strokeWidth="3" fill="none" strokeLinecap="round" />;
    case 'celebrando':
      return (
        <g>
          <path d="M59 68c2 10 20 10 22 0z" fill={TINTA} />
          <path d="M65 74c3 2 7 2 10 0" stroke="#ff7b6b" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'orgulloso':
      return <path d="M62 71c6 3 12 2 17-3" stroke={TINTA} strokeWidth="3" fill="none" strokeLinecap="round" />;
    case 'preocupado':
      return <path d="M61 73c3-3 5-3 7 0s5 3 7 0 3-2 5 0" stroke={TINTA} strokeWidth="2.6" fill="none" strokeLinecap="round" />;
    case 'durmiendo':
      return <ellipse cx="70" cy="72" rx="3" ry="3.5" fill={TINTA} />;
    default:
      return <path d="M63 72h14" stroke={TINTA} strokeWidth="3" strokeLinecap="round" />;
  }
}

function Extras({ estado, soloCara }) {
  if (estado === 'durmiendo') {
    return (
      <g className="monito-zzz" fill="#7b74a8" fontWeight="800" fontFamily="system-ui, sans-serif">
        <text x="104" y="30" fontSize="14">z</text>
        <text x="114" y="20" fontSize="11">z</text>
        <text x="122" y="12" fontSize="8">z</text>
      </g>
    );
  }
  if (estado === 'preocupado') {
    return <path className="monito-gota" d="M100 34c3 5 5 8 5 10a5 5 0 0 1-10 0c0-2 2-5 5-10z" fill="#6fc3ff" />;
  }
  if (estado === 'orgulloso') {
    return (
      <g className="monito-brillos" fill="#ffc83d">
        <path d="M18 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
        <path d="M120 30l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" />
      </g>
    );
  }
  if (estado === 'celebrando') {
    const piezas = [
      [16, '#ff6b5b'], [34, '#ffc83d'], [52, '#2bb673'], [88, '#4d8dff'], [106, '#ff6b5b'], [124, '#ffc83d']
    ];
    return (
      <g className="monito-confeti">
        {piezas.map(([x, color], i) => (
          <rect key={i} x={x} y={soloCara ? 0 : 4} width="5" height="8" rx="1" fill={color} style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </g>
    );
  }
  return null;
}
