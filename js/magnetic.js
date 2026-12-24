const RAD = Math.PI / 180;
const EQUATOR = 6378.137;
const POLE = 6356.7523142;
const MEAN = 6371.2;
const MAX_YEARS = 10;

function legendre(order, cos, sin) {
  const p = [[1]];
  const d = [[0]];
  for (let n = 1; n <= order; n++) {
    p[n] = [];
    d[n] = [];
    for (let m = 0; m <= n; m++) {
      if (m === n) {
        const k = n === 1 ? 1 : Math.sqrt(1 - 1 / (2 * n));
        p[n][m] = k * sin * p[n - 1][m - 1];
        d[n][m] = k * (sin * d[n - 1][m - 1] + cos * p[n - 1][m - 1]);
      } else {
        const low = Math.sqrt((n - 1) ** 2 - m ** 2);
        const root = Math.sqrt(n ** 2 - m ** 2);
        p[n][m] = ((2 * n - 1) * cos * p[n - 1][m] - low * (p[n - 2]?.[m] || 0)) / root;
        d[n][m] = ((2 * n - 1) * (cos * d[n - 1][m] - sin * p[n - 1][m]) - low * (d[n - 2]?.[m] || 0)) / root;
      }
    }
  }
  return { p, d };
}

export function declination({ lat, lng }, { epoch, terms }, year) {
  const years = Math.min(MAX_YEARS, Math.max(0, year - epoch));
  const phi = Math.max(-89.9, Math.min(89.9, lat)) * RAD;
  const lambda = lng * RAD;
  const curve = EQUATOR ** 2 / Math.sqrt((EQUATOR * Math.cos(phi)) ** 2 + (POLE * Math.sin(phi)) ** 2);
  const across = curve * Math.cos(phi);
  const along = curve * (POLE / EQUATOR) ** 2 * Math.sin(phi);
  const radius = Math.hypot(across, along);
  const sin = across / radius;
  const { p, d } = legendre(terms.at(-1)[0], along / radius, sin);
  let north = 0;
  let east = 0;
  let down = 0;
  for (const [n, m, g0, h0, gRate, hRate] of terms) {
    const g = g0 + gRate * years;
    const h = h0 + hRate * years;
    const scale = (MEAN / radius) ** (n + 2);
    const wave = g * Math.cos(m * lambda) + h * Math.sin(m * lambda);
    north += scale * wave * d[n][m];
    down -= (n + 1) * scale * wave * p[n][m];
    east += (scale * m * (g * Math.sin(m * lambda) - h * Math.cos(m * lambda)) * p[n][m]) / sin;
  }
  const tilt = Math.atan2(along, across) - phi;
  return Math.atan2(east, north * Math.cos(tilt) - down * Math.sin(tilt)) / RAD;
}
