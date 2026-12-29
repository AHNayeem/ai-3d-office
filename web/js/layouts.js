// The floor plans: where every room stands in a model of the office. The rooms are drawn once, in the measures of the first plan;
// another plan moves them, some of them as in a mirror or turned round, and says how the building around them runs.
const STD = { id: 'std', x0: 0, x1: 36, lift: 10.6, rooms: {} };
// Executive Floor: the director, a balcony and the meeting room on the left, an open hall in the middle, software and the coffee shop on the right.
// rooms: [1 or -1 (mirrored), move x, move z, -1 when it is turned round to the street]. cut: seen from outside, the walls end at this height under a dark cap; inside they are whole.
const EXEC = {
  id: 'exec', x0: 0, x1: 39.6, lift: 8.65, cut: 1.35, studio: 1,
  rooms: { ceo: [1, -11.6, -12.6], it: [-1, 19.3, 0], fin: [-1, 55.4, -7], dev: [-1, 39.6, -5.8], hr: [1, -7.9, 8.1], ver: [-1, 39.7, .3], meet: [-1, 31.4, 22.6, -1], lib: [1, -24.8, 17], lounge: [-1, 47.6, 0], work: [1, -7.8, 1.3], coffee: [1, 15.2, 16.95] },
  coffee: { r: [28.6, 16.95, 39.6, 22.5], also: null, cam: [33, 6.6, 29] },
  upper: [[0, 0, 7.5, 10], [9.9, 0, 24.6, 10], [24.8, 0, 39.6, 10], [0, 12.6, 13, 23], [13.2, 12.6, 26.3, 23], [26.5, 12.6, 39.6, 23]],
  walls: [[0, 10, 7.6], [0, 10, 9.8], [0, 10, 24.7, 1], [12.6, 23, 13.1], [12.6, 23, 26.4, 1]],
  floors: { ceo: 'oakFloor', meet: 'oakFloor', hr: 'oakFloor', lib: 'oakFloor' },
};
const ALL = { exec: EXEC };
export let site = STD;
export const setSite = look => site = ALL[look?.plan] || STD;
// A place in a room of the first plan, as it is in this one.
export const put = (room, x, z) => { const t = site.rooms[room]; return t ? [t[0] * x + t[1], (t[3] || 1) * z + t[2]] : [x, z]; };
export const mirrored = room => site.rooms[room]?.[0] < 0;
