const palettes = [
  { at: 0, top: [41, 111, 191], bottom: [175, 224, 250] },
  { at: 10, top: [51, 105, 182], bottom: [203, 228, 247] },
  { at: 22, top: [65, 48, 129], bottom: [245, 151, 128] },
  { at: 34, top: [13, 20, 61], bottom: [61, 74, 130] },
  { at: 53, top: [7, 9, 29], bottom: [26, 13, 54] },
];

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const buildings = Array.from({ length: 21 }, (_, i) => ({ x: i * 39 - 7, h: 24 + (i * 37 + 19) % 105, w: 21 + i * 13 % 16 }));
const stars = Array.from({ length: 42 }, (_, i) => ({ x: (i * 113 + 25) % 796, y: (i * 53 + 12) % 315, r: i % 7 === 0 ? 1.8 : .8 }));

export default function StairSky({ height }: { height: number }) {
  const next = palettes.findIndex(p => p.at > height);
  const upper = palettes[next < 0 ? palettes.length - 1 : next];
  const lower = palettes[next <= 0 ? next < 0 ? palettes.length - 1 : 0 : next - 1];
  const mix = upper.at === lower.at ? 0 : clamp01((height - lower.at) / (upper.at - lower.at));
  const sky = (part: "top" | "bottom") => `rgb(${lower[part].map((value, index) => Math.round(value + (upper[part][index] - value) * mix)).join(" ")})`;
  const city = 1 - clamp01((height - 5) / 15);
  const night = clamp01((height - 20) / 13);
  const space = clamp01((height - 39) / 14);

  return <div aria-hidden="true" data-stair-sky={height < 14 ? "day" : height < 29 ? "dusk" : height < 49 ? "night" : "space"} className="pointer-events-none absolute inset-0 overflow-hidden" style={{ background: `linear-gradient(${sky("top")},${sky("bottom")})` }}>
    <svg viewBox="0 0 800 340" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      {night > 0 && <g opacity={night} fill="#eff0ff">{stars.map(({ x, y, r }, i) => <circle key={i} cx={x} cy={y} r={r} opacity={.43 + i % 5 * .12} />)}</g>}
      <g opacity={1 - clamp01((height - 14) / 14)}>
        <circle cx="554" cy={62 + height * 3.2} r="38" fill="#fff6c2" opacity=".22" />
        <circle cx="554" cy={62 + height * 3.2} r="24" fill="#fff2b8" />
        <g fill="#e8f7ff" opacity=".72" transform={`translate(0 ${Math.min(height * 4, 150)})`}>
          <path d="M57 111h112c3-12-9-19-23-16-9-19-39-17-48 1-18-9-38-1-41 15ZM250 66h117c-1-13-16-21-32-16-8-20-40-20-49 0-18-4-34 4-36 16ZM578 150h145c-5-15-19-20-37-17-12-17-45-15-57 1-20-7-44 1-51 16Z" />
        </g>
      </g>
      <g opacity={night * (1 - space)} fill="#ecedff">
        <path d="M538 47a25 25 0 1 0 34 34 25 25 0 0 1-34-34Z" />
      </g>
      {space > 0 && <g opacity={space} transform="translate(565 84)">
        <circle r="58" fill="#764fbd" opacity=".12" />
        <ellipse rx="57" ry="13" transform="rotate(-20)" fill="none" stroke="#b2a5ed" strokeWidth="2" opacity=".65" />
        <circle r="34" fill="#8e7bce" />
        <path d="M-32-7c23 10 45 10 64 2M-24 18c18 4 35 2 50-3" fill="none" stroke="#c8b8f1" strokeWidth="7" opacity=".65" />
        <path d="M-52 19c10 4 53-9 104-38" fill="none" stroke="#c0b4f7" strokeWidth="2" />
      </g>}
      {city > 0 && <g data-stair-city opacity={city} transform={`translate(0 ${height * 8.5})`}>
        <path d="M0 299h39v-21h31v13h29v-56h39v48h27v-14h33v32h54v-42h33v22h42v-47h28v42h44v-16h25v-27h32v42h33v-30h39v56h36v-45h42v28h45v-47h29v48h63v-27h33v21h34v61H0Z" fill="#487396" opacity=".54" />
        {buildings.map(({ x, h, w }, i) => <g key={i}>
          <rect x={x} y={340 - h} width={w} height={h} fill={i % 3 === 0 ? "#345775" : "#3c6383"} />
          {i % 4 === 0 && <path d={`M${x + w / 2} ${340 - h}v-15`} stroke="#345775" strokeWidth="2" />}
          <path d={`M${x + 5} ${349 - h}h${w - 10}m-${w - 10} 11h${w - 10}m-${w - 10} 11h${w - 10}`} stroke="#ffdca4" strokeOpacity=".54" strokeWidth="3" strokeDasharray="3 4" />
        </g>)}
      </g>}
    </svg>
  </div>;
}
