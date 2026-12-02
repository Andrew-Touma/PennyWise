import { money } from "../config/format";

export const PALETTE = ["#1f8a63", "#f59e0b", "#3b82f6", "#ec4899", "#8b5cf6", "#14b8a6", "#f97316", "#84cc16"];

/** "2026-03" -> "Mar" */
export const monthShort = (key) =>
  new Date(key + "-01T00:00:00").toLocaleString(undefined, { month: "short" });

/** items: [{ label, value }] with values in minor units */
export function DonutChart({ items, currency, label }) {
  const total = items.reduce((sum, item) => sum + Number(item.value), 0);
  const size = 180;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="donut-wrap">
      <svg viewBox={`0 0 ${size} ${size}`} width="180" height="180" role="img" aria-label={label}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e7efe9" strokeWidth={stroke} />
        {items.map((item, index) => {
          const length = total ? (Number(item.value) / total) * circumference : 0;
          const slice = (
            <circle
              key={item.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={PALETTE[index % PALETTE.length]}
              strokeWidth={stroke}
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className="donut-slice"
            >
              <title>{`${item.label}: ${money(item.value, currency)}`}</title>
            </circle>
          );
          offset += length;
          return slice;
        })}
        <text x="50%" y="50%" textAnchor="middle" className="donut-total">Total</text>
      </svg>
      <ul className="legend">
        {items.map((item, index) => (
          <li key={item.label}>
            <span className="dot" style={{ background: PALETTE[index % PALETTE.length] }} />
            <span>{item.label}</span>
            <b>
              {money(item.value, currency)}
              {total ? ` · ${Math.round((Number(item.value) / total) * 100)}%` : ""}
            </b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** items: [{ label, short, value }] in minor units; short is the text under each bar */
export function BarChart({ items, currency, label }) {
  const width = 360;
  const height = 200;
  const top = 16;
  const bottom = 34;
  const side = 8;
  const max = Math.max(1, ...items.map((item) => Number(item.value)));
  const slot = items.length ? (width - side * 2) / items.length : 0;
  const barWidth = Math.max(10, slot * 0.6);
  const plot = height - top - bottom;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="bar-chart">
      <line x1={side} x2={width - side} y1={height - bottom} y2={height - bottom} stroke="#dce4db" />
      {items.map((item, index) => {
        const value = Number(item.value);
        const barHeight = (value / max) * plot;
        const x = side + index * slot + (slot - barWidth) / 2;
        return (
          <g key={item.label}>
            <rect
              x={x}
              y={height - bottom - barHeight}
              width={barWidth}
              height={barHeight}
              rx="6"
              fill={PALETTE[0]}
              className="bar-rect"
              style={{ animationDelay: index * 0.06 + "s" }}
            >
              <title>{`${item.label}: ${money(value, currency)}`}</title>
            </rect>
            <text x={x + barWidth / 2} y={height - 12} textAnchor="middle" className="bar-label">
              {item.short || item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
/** items: [{ label, short, income, spending }] in minor units */
export function GroupedBarChart({ items, currency, label }) {
  const width = 360;
  const height = 200;
  const bottom = 34;
  const side = 8;
  const top = 16;
  const max = Math.max(1, ...items.flatMap((i) => [Number(i.income), Number(i.spending)]));
  const slot = items.length ? (width - side * 2) / items.length : 0;
  const barWidth = Math.max(6, slot * 0.32);
  const plot = height - top - bottom;
  const barHeight = (value) => (Number(value) / max) * plot;

  return (
    <>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="bar-chart">
        <line x1={side} x2={width - side} y1={height - bottom} y2={height - bottom} stroke="#dce4db" />
        {items.map((item, index) => {
          const center = side + index * slot + slot / 2;
          return (
            <g key={item.label}>
              <rect
                x={center - barWidth - 2}
                y={height - bottom - barHeight(item.income)}
                width={barWidth}
                height={barHeight(item.income)}
                rx="5"
                fill={PALETTE[0]}
                className="bar-rect"
              >
                <title>{`Income ${item.label}: ${money(item.income, currency)}`}</title>
              </rect>
              <rect
                x={center + 2}
                y={height - bottom - barHeight(item.spending)}
                width={barWidth}
                height={barHeight(item.spending)}
                rx="5"
                fill={PALETTE[1]}
                className="bar-rect"
              >
                <title>{`Spending ${item.label}: ${money(item.spending, currency)}`}</title>
              </rect>
              <text x={center} y={height - 12} textAnchor="middle" className="bar-label">
                {item.short || item.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="legend-row">
        <span><span className="dot" style={{ background: PALETTE[0] }} /> Income</span>
        <span><span className="dot" style={{ background: PALETTE[1] }} /> Spending</span>
      </div>
    </>
  );
}
