// Seconds and metres. Input is timed against the event timestamp, independent of FPS.
export const fill = 0.56,
  ideal = 0.43;
export function windowFor(distance) {
  return Math.max(0.018, Math.min(0.058, 0.059 - distance * 0.0042));
}
export function release(seconds, distance) {
  const delta = Math.max(-0.23, Math.min(0.23, seconds - ideal));
  const green = windowFor(distance);
  return {
    green: Math.abs(delta) <= green,
    offset: Math.sign(delta) * Math.max(0, Math.abs(delta) - green) * 6.8,
  };
}
export function velocity(start, destination, seconds) {
  return destination.map((v, i) => (v - start[i]) / seconds + (i === 1 ? 4.905 * seconds : 0));
}
