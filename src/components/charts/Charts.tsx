// Pure-SVG charts (server-renderable, no client JS, no dependencies).

export function BarChart({ data, height = 140, color = "#4338ca" }: {
  data: { label: string; value: number }[]; height?: number; color?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const barW = 100 / data.length;
  return (
    <div>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 20);
          return (
            <g key={i}>
              <rect x={i * barW + barW * 0.15} y={height - h - 14} width={barW * 0.7} height={Math.max(h, d.value > 0 ? 2 : 0)}
                rx={1} fill={color} opacity={0.85} />
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-muted">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(data.length / 2)]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function Donut({ segments, size = 150 }: {
  segments: { label: string; value: number; color: string }[]; size?: number;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = 60, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 160 160" width={size} height={size}>
        <g transform="translate(80,80) rotate(-90)">
          <circle r={r} fill="none" stroke="#eef2f7" strokeWidth={20} />
          {segments.map((s, i) => {
            const len = (s.value / total) * c;
            const el = (
              <circle key={i} r={r} fill="none" stroke={s.color} strokeWidth={20}
                strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="80" y="76" textAnchor="middle" className="fill-slate-900" style={{ fontSize: 26, fontWeight: 700 }}>{total}</text>
        <text x="80" y="94" textAnchor="middle" className="fill-slate-400" style={{ fontSize: 11 }}>total</text>
      </svg>
      <div className="space-y-1.5">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 rounded-sm" style={{ background: s.color }} />
            <span className="text-slate-700">{s.label}</span>
            <span className="ml-auto font-medium text-slate-900">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
