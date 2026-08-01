/** 后台图表：纯 SVG 手绘，无第三方图表库依赖 */

export function AreaChart({
  points,
  labels,
  height = 180,
  format,
}: {
  points: number[];
  labels: string[];
  height?: number;
  format: (n: number) => string;
}) {
  if (points.length === 0) return null;
  const w = 640;
  const h = height;
  const pad = { top: 12, right: 8, bottom: 22, left: 8 };
  const max = Math.max(...points, 1);
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;

  const x = (i: number) => pad.left + (i / Math.max(1, points.length - 1)) * innerW;
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${pad.top + innerH} L${x(0).toFixed(1)},${pad.top + innerH} Z`;

  const peakIndex = points.indexOf(Math.max(...points));

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="销售趋势">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f6b48" stopOpacity=".22" />
            <stop offset="100%" stopColor="#4f6b48" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={pad.left}
            x2={w - pad.right}
            y1={pad.top + innerH * (1 - f)}
            y2={pad.top + innerH * (1 - f)}
            stroke="#e6d9cc"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
        ))}

        <path d={area} fill="url(#areaFill)" />
        <path d={line} fill="none" stroke="#4f6b48" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(peakIndex)} cy={y(points[peakIndex])} r="3.5" fill="#4f6b48" />

        {labels.map((l, i) =>
          i % Math.ceil(labels.length / 6) === 0 ? (
            <text key={i} x={x(i)} y={h - 6} fontSize="10" fill="#6b6560" textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
      </svg>
      <figcaption className="mt-1 text-right text-[11.5px] text-ink-500">
        峰值 {format(points[peakIndex])} · {labels[peakIndex]}
      </figcaption>
    </figure>
  );
}

export function BarList({
  items,
}: {
  items: { label: string; value: number; display: string; hint?: string }[];
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="truncate">{item.label}</span>
            <span className="shrink-0 font-medium tabular-nums">{item.display}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-clay-100">
              <div
                className="h-full rounded-full bg-clay-400"
                style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }}
              />
            </div>
            {item.hint && <span className="shrink-0 text-[11.5px] text-ink-500">{item.hint}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "warn" | "good";
}) {
  const toneClass =
    tone === "warn" ? "text-[#b5442f]" : tone === "good" ? "text-moss-700" : "text-ink-900";
  return (
    <div className="card p-4">
      <p className="text-[12.5px] text-ink-500">{label}</p>
      <p className={`mt-1 font-display text-[26px] leading-none tracking-tight ${toneClass}`}>
        {value}
      </p>
      {sub && <p className="mt-1.5 text-[12px] text-ink-500">{sub}</p>}
    </div>
  );
}
