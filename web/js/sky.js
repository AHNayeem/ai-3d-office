// Sun times for Dhaka, worked out from the position of the sun. No internet needed.
const LAT = 23.81, LON = 90.41, ZONE = 6, R = Math.PI / 180, sin = d => Math.sin(d * R), cos = d => Math.cos(d * R), memo = new Map();
// Minutes from midnight: sunrise, noon and sunset.
export function sunTimes(date) {
  if (memo.has(date)) return memo.get(date); const D = Date.parse(date + 'T06:00Z') / 864e5 - 10957.5, g = 357.529 + .98560028 * D, q = 280.459 + .98564736 * D, L = q + 1.915 * sin(g) + .02 * sin(2 * g), e = 23.439 - 3.6e-7 * D, dec = Math.asin(sin(e) * sin(L)) / R; let ra = Math.atan2(cos(e) * sin(L), cos(L)) / R / 15; const eq = ((q / 15 - ra) % 24 + 36) % 24 - 12;
  const noon = 12 + ZONE - LON / 15 - eq, hour = alt => Math.acos((sin(alt) - sin(LAT) * sin(dec)) / (cos(LAT) * cos(dec))) / R / 15, half = hour(-.833), m = h => Math.round(h * 60);
  const o = { rise: m(noon - half), noon: m(noon), set: m(noon + half) }; memo.set(date, o); return o;
}
// Height of the sun over the horizon and its direction (180 is south), in degrees.
export function sunAt(date, min) {
  const D = Date.parse(date + 'T00:00Z') / 864e5 - 10957.5 + (min / 60 - ZONE) / 24, g = 357.529 + .98560028 * D, L = 280.459 + .98564736 * D + 1.915 * sin(g) + .02 * sin(2 * g), dec = Math.asin(sin(23.439) * sin(L)) / R, H = (min - sunTimes(date).noon) / 4, alt = Math.asin(sin(LAT) * sin(dec) + cos(LAT) * cos(dec) * cos(H)) / R;
  return { alt, az: 180 + Math.atan2(sin(H), cos(H) * sin(LAT) - Math.tan(dec * R) * cos(LAT)) / R };
}
