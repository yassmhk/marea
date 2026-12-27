/** Header illustration, drawn in SVG so it stays sharp and weighs almost nothing. */
export const Sea = () => (
  <svg
    className="sea"
    viewBox="0 0 1440 560"
    preserveAspectRatio="xMaxYMax slice"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffb38a" />
        <stop offset="1" stopColor="#ffd9a8" />
      </linearGradient>
      <linearGradient id="wave" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1f9a9a" />
        <stop offset="1" stopColor="#0c5d6b" />
      </linearGradient>
      <linearGradient id="barrel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#0a4a58" />
        <stop offset="1" stopColor="#0f7480" />
      </linearGradient>
    </defs>
    <rect width="1440" height="560" fill="url(#sky)" />
    <circle cx="905" cy="215" r="92" fill="#ff6f4e" />
    <path
      d="M0 262 C190 232 330 236 480 258 S780 270 960 250 1290 232 1440 252 V560 H0Z"
      fill="#e79a7c"
    />
    <path d="M0 292 H1440 V560 H0Z" fill="#2aa6a4" />
    <path
      d="M820 306h170M850 322h110M872 338h66"
      stroke="#ffd0a0"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      d="M560 560 C700 520 790 440 850 330 C905 226 1010 150 1130 150 C1250 150 1330 214 1440 200 V560Z"
      fill="url(#wave)"
    />
    <path
      d="M905 452 C930 320 1010 226 1128 216 C1212 210 1268 262 1262 330 C1225 288 1150 284 1100 330 C1048 378 1046 440 1080 496 C1010 510 950 500 905 452Z"
      fill="url(#barrel)"
    />
    <path
      d="M850 330 C905 226 1010 150 1130 150 C1250 150 1330 214 1440 200 V236 C1340 262 1280 214 1240 212 C1258 236 1280 262 1262 330 C1262 262 1212 196 1128 200 C1010 206 900 300 850 330Z"
      fill="#fff6e8"
    />
    <path
      d="M700 500 C800 460 860 400 895 330 M760 528 C860 480 905 430 930 380 M1160 520 C1220 470 1330 430 1440 420 M1200 548 C1280 510 1360 490 1440 486"
      stroke="#7fd0c6"
      strokeWidth="5"
      fill="none"
      strokeLinecap="round"
    />
    <g transform="translate(838 398) rotate(-24)">
      <path d="M-92 34 C-40 52 60 50 112 18 C62 26 -30 26 -92 34Z" fill="#ffe14d" />
      <path d="M-92 34 C-30 26 62 26 112 18 L96 22 C40 34 -30 34 -92 34Z" fill="#fff4b0" />
      <path
        d="M-34 30 L-18 -6 L10 -18 L34 6 L40 26 L26 26 L18 8 L2 0 L-10 10 L-18 30Z"
        fill="#17313a"
      />
      <path d="M-18 -4 L-2 -50 L22 -44 L14 -10Z" fill="#17313a" />
      <path d="M0 -44 L-46 -30 L-48 -38 L0 -54Z M18 -42 L52 -20 L58 -27 L22 -50Z" fill="#17313a" />
      <circle cx="16" cy="-62" r="13" fill="#8a4a2f" />
      <path d="M3 -64 A13 13 0 0 1 27 -70 L22 -78 L6 -76Z" fill="#2b1a14" />
    </g>
    <g fill="#fff6e8">
      <circle cx="1270" cy="352" r="9" />
      <circle cx="1292" cy="324" r="6" />
      <circle cx="1246" cy="382" r="5" />
      <circle cx="830" cy="306" r="6" />
      <circle cx="812" cy="328" r="4" />
    </g>
    <path d="M0 520 C200 492 380 548 620 522 S1050 548 1440 516 V560 H0Z" fill="#fff6e8" />
  </svg>
);
