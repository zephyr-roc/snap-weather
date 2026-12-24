// Fixed Celsius stops, from freezing blues through cyan, green and yellow to hot reds.
const scale = [
  [-20, [64, 91, 225]],
  [-10, [52, 131, 250]],
  [0, [66, 185, 255]],
  [8, [68, 220, 224]],
  [15, [133, 220, 135]],
  [20, [222, 221, 83]],
  [25, [255, 190, 65]],
  [30, [255, 137, 63]],
  [35, [255, 84, 72]],
  [40, [227, 47, 75]],
] as const;

function colorAt(celsius: number) {
  const upper = scale.findIndex(([temp]) => temp >= celsius);
  if (upper < 0) return scale[scale.length - 1][1];
  if (upper === 0) return scale[0][1];
  const [lo, from] = scale[upper - 1];
  const [hi, to] = scale[upper];
  const t = (celsius - lo) / (hi - lo);
  return from.map((channel, i) => Math.round(channel + (to[i] - channel) * t));
}

export function temperatureGradient(low: number, high: number) {
  const start = `rgb(${colorAt(low).join(', ')})`;
  if (high <= low) return start;

  // Include every stop crossed by this day, so a wide range retains its middle colours.
  const stops = [`${start} 0%`];
  for (const [temp, rgb] of scale) {
    if (temp <= low || temp >= high) continue;
    const percent = ((temp - low) / (high - low)) * 100;
    stops.push(`rgb(${rgb.join(', ')}) ${percent}%`);
  }
  stops.push(`rgb(${colorAt(high).join(', ')}) 100%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}
