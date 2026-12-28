// Time is measured from the input event, including the gather.
export const fill = 0.56;
export const sweet = 0.76;
export const ideal = fill * sweet;
export const halfCourt = 12.73;
const windows = [
  [10 * 0.3048, 46],
  [18 * 0.3048, 38],
  [23.75 * 0.3048, 29],
  [28 * 0.3048, 21],
  [halfCourt, 7],
];

export function windowFor(distance, fire = false, freeThrow = false) {
  let ms = 46;
  for (let i = 1; i < windows.length; i++) {
    const [a, left] = windows[i - 1];
    const [b, right] = windows[i];
    const u = Math.max(0, Math.min(1, (distance - a) / (b - a)));
    ms = left + (right - left) * u;
    if (distance <= b) break;
  }
  return ((freeThrow ? 41 : ms) * (fire ? 1.35 : 1)) / 1000;
}

export function actionFor(distance, driving, turbo) {
  if (driving && turbo && distance <= 20 * 0.3048) return 'dunk';
  if (!turbo && distance <= 14 * 0.3048) return 'layup';
  return 'shoot';
}
