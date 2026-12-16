export function SalonMark() {
  return (
    <svg aria-hidden="true" className="mx-auto h-16 text-primary" viewBox="0 0 108 72" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M25 64V34a29 29 0 0 1 58 0v30M30 64V34a24 24 0 0 1 48 0v30M20 64h68" />
      <path d="M54 20Q54 39 40 39Q54 39 54 56Q54 39 68 39Q54 39 54 20Z" fill="currentColor" />
      {[1,-1].map(scale => (
        <g key={scale} transform={`translate(54 0) scale(${scale} 1)`} stroke="#afcfad" fill="#164c40">
          <path d="M19 64Q38 57 45 38M33 55Q30 39 50 30Q48 48 33 55ZM25 61Q37 50 50 57Q39 66 25 61Z" />
        </g>
      ))}
    </svg>
  );
}
