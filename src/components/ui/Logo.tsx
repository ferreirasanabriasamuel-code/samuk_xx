/**
 * LOGOTIPO FERREIRA — isotipo re-vectorizado desde el PNG del diseñador
 * (Untitled-1.png) con potrace: UN solo path relleno (fill), sin
 * contornos con stroke — la vectorización anterior troceaba la figura
 * en trazos finos y se deformaba en algunas partes.
 * El trazo hereda el color del contexto (currentColor), así funciona
 * igual en modo claro y oscuro sin duplicar nada.
 * Fidelidad contra el PNG original: IoU 0.97.
 */

export function Logo({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 691 236"
      className={`logo ${className}`}
      style={style}
      role="img"
      aria-label="Logotipo Ferreira"
      focusable="false"
    >
      <g transform="translate(0,236) scale(0.1,-0.1)">
        <path fill="currentColor" d="M6620 2349 c-69 -4 -215 -13 -325 -19 -669 -36 -1455 -108 -1985
-181 -503 -69 -791 -130 -1275 -269 -1007 -290 -1968 -700 -2862 -1223 -178
-104 -223 -140 -86 -69 114 59 367 172 529 236 590 233 1202 389 1814 463 205
24 654 24 795 0 179 -32 295 -76 372 -142 196 -168 43 -530 -431 -1013 -71
-72 -126 -132 -121 -132 4 0 60 51 124 114 408 401 1035 900 1596 1270 94 62
196 128 227 147 32 19 58 37 58 40 0 7 -182 24 -395 39 -387 26 -964 21 -1367
-11 -72 -6 -132 -9 -134 -6 -2 2 74 22 169 45 657 159 1469 262 2073 262 l191
0 164 79 c360 173 719 300 984 346 186 32 188 33 95 33 -47 -1 -141 -4 -210
-9z" />
      </g>
    </svg>
  );
}
