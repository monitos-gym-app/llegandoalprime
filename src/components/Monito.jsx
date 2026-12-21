// Monito original (versión simple). En la fase de la mascota le daremos estados y animaciones.
export default function Monito({ size = 120 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-label="Monito" role="img">
      <circle cx="22" cy="58" r="16" fill="#8a5a3b" />
      <circle cx="22" cy="58" r="9" fill="#f3c9a0" />
      <circle cx="98" cy="58" r="16" fill="#8a5a3b" />
      <circle cx="98" cy="58" r="9" fill="#f3c9a0" />
      <circle cx="60" cy="60" r="40" fill="#8a5a3b" />
      <path d="M60 44c-10-12-34-6-30 16 2 14 14 26 30 26s28-12 30-26c4-22-20-28-30-16z" fill="#f3c9a0" />
      <circle cx="49" cy="56" r="5" fill="#2d2a32" />
      <circle cx="71" cy="56" r="5" fill="#2d2a32" />
      <circle cx="50.5" cy="54.5" r="1.6" fill="#fff" />
      <circle cx="72.5" cy="54.5" r="1.6" fill="#fff" />
      <ellipse cx="60" cy="66" rx="4" ry="2.5" fill="#6b4029" />
      <path d="M50 73c5 6 15 6 20 0" stroke="#2d2a32" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M56 22c2-6 8-8 10-4" stroke="#8a5a3b" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
