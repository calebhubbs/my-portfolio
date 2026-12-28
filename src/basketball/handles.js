// A beat starts with palm contact and ends on the rising side of a floor
// bounce. All coordinates are local to the starting hand. Simulation mirrors
// them for a left-hand start. The parameters describe intent, not a ball path.
import { sample, ss } from './anim.js';
import { onBall, H15, lerpPose } from './player.js';

export const shortcuts = ['twoStep', 'hesitation', 'hang', 'shammgod'];
export const cycle = ['cross', 'legs', 'behind', ...shortcuts];
export const moveNames = {
  cross: 'Crossover',
  legs: 'Between the legs',
  behind: 'Behind the back',
  spin: 'Spin',
  back: 'Step-back',
  twoStep: 'Two-step',
  hesitation: 'Hesitation cross',
  hang: 'Hang fake',
  shammgod: 'Shammgod',
};

// Downstroke length, expected flight time and where to receive the bounce.
// Negative depth routes the ball behind the hips.
const front = { contact: 0.095, flight: 0.24, depth: 0.42, receive: 0.38, width: 0.42, height: 0.52 };
const split = {
  contact: 0.084,
  flight: 0.217,
  depth: 0.14,
  receive: -0.06,
  width: 0.42,
  height: 0.47,
  split: true,
};
export const sequences = {
  cross: [front],
  legs: [split],
  back: [front],
  behind: [{ ...front, contact: 0.135, depth: -0.22, receive: -0.25, wrap: true }],
  twoStep: [split, { ...front, contact: 0.093, flight: 0.2, receive: 0.48, depth: 0.29, width: 0.53 }],
  hesitation: [{ ...front, contact: 0.24, flight: 0.244, width: 0.56, height: 0.63 }],
  hang: [
    {
      ...front,
      contact: 0.19,
      flight: 0.28,
      depth: 0.48,
      receive: 0.49,
      width: 0.54,
      height: 0.65,
      same: true,
    },
  ],
  shammgod: [
    { ...front, contact: 0.096, flight: 0.27, depth: 0.53, receive: 0.78, width: -0.08, height: 0.55 },
    { ...front, contact: 0.104, flight: 0.235, depth: 0.48, receive: 0.14, width: 0.49, same: true },
  ],
};

export function pace(move) {
  switch (move.kind) {
    case 'hesitation':
      return move.stage < 2 ? 0.19 : 1.12;
    case 'hang':
      return move.stage < 2 ? 0.46 : 1.18;
    case 'twoStep':
      return move.beat === 0 ? 0.48 : 0.95;
    case 'shammgod':
      return move.beat === 0 ? 0.82 : 0.32;
    default:
      return 1;
  }
}

// The palm rolls over the top of the ball, then pushes down. Keep the
// fingers above the equator on the hang and hesitation.
export function stroke(move, beat, dr, u) {
  const arch = Math.sin(Math.PI * u);
  let x = dr.a[0],
    rise = 0;
  if (move.kind === 'hesitation') {
    x -= 0.18 * arch;
    rise = 0.19 * arch;
  }
  if (move.kind === 'hang') {
    x += 0.29 * arch - 0.12 * u;
    rise = 0.11 * arch;
  }
  if (move.kind === 'shammgod') x += move.beat ? -0.34 * u : 0.17 * u;
  const depth = dr.a[2] + (beat.depth - dr.a[2]) * u;
  return { x, depth, y: Math.max(0.34, dr.y0 + rise - 0.16 * u * u) };
}

// Time-warp the CMU crossover to the hand contacts, planting the loaded
// foot before shifting the hips. The arm IK receives the live ball center.
export function handlePose(move, beat, ball) {
  const k = move.k,
    load = Math.sin(k * Math.PI),
    exit = ss(0.42, 0.96, k);
  const pose = sample('cross', 0.02 + k * 0.62);
  if (beat.split) {
    pose.fL = [0.2, 0.095, 0.46, 0.15, 0];
    pose.fR = [-0.22, 0.12, -0.42, -0.25, 0.45];
    pose.hip = [0, 0.76, 0];
    pose.hipR = [0.34, pose.hipR[1] * 0.3, 0];
  } else if (beat.wrap) {
    pose.hip = [0, 0.8, 0.06];
    pose.hipR = [0.1, 0, 0];
    pose.spine = [0.02, 0, 0];
    pose.chest = [-0.04, 0, 0];
  }
  if (move.kind === 'twoStep') {
    const shift = move.beat === 0 ? 0.12 * exit : -0.12 + 0.23 * exit;
    pose.hip = [shift, 0.76 + 0.04 * exit, 0.02];
    pose.chest = [0.18, 0.16 * load, -shift * 1.35];
    if (move.beat === 1) pose.fR = [-0.36, 0.095, 0.06, -0.29, 0];
  } else if (move.kind === 'hesitation') {
    const rise = ss(0, 0.23, k) * (1 - ss(0.27, 0.54, k));
    pose.hip = [-0.12 * load + 0.23 * exit, 0.79 + 0.18 * rise, 0.02];
    pose.spine = [0.21 - 0.27 * rise, -0.14 * load, 0.14 * load];
    pose.head = [-0.15 * rise, 0.2 * load, 0];
    pose.fR = [-0.31, 0.095, 0.16, -0.23, 0];
  } else if (move.kind === 'hang') {
    const fake = Math.sin(Math.PI * ss(0, 0.64, k));
    pose.hip = [0.13 * fake - 0.15 * exit, 0.84 - 0.075 * load, 0.07];
    pose.chest = [0.12, 0.3 * fake - 0.24 * exit, -0.22 * fake + 0.17 * exit];
    pose.fL = [0.18 + 0.17 * fake, 0.095, 0.17, 0.18, 0];
  } else if (move.kind === 'shammgod') {
    const reach = move.beat === 0 ? exit : 1 - ss(0.1, 0.85, k);
    pose.hip = [0, 0.82 - 0.12 * reach, 0.13 * reach];
    // The reach spans both beats. Keep the rib cage over the lead knee
    // instead of adding a second forward bend from the crossover clip.
    pose.hipR = [0.18 + 0.19 * reach, 0.18 * reach * (move.beat ? -1 : 1), 0];
    pose.spine = [0.06 + 0.08 * reach, 0, 0];
    pose.chest = [0.05 + 0.09 * reach, 0.23 * reach, 0];
    pose[move.beat ? 'fR' : 'fL'] = [move.beat ? -0.16 : 0.16, 0.095, 0.19 + 0.29 * reach, 0, 0];
  } else if (move.kind === 'back') pose.hipR = [pose.hipR[0] * 0.6, pose.hipR[1] * 0.5, pose.hipR[2]];
  // Anticipate the receiving side while the first hand follows through.
  // Only a hand that is actually pushing the ball has a grip offset.
  const recover = ss(0.46, 0.88, k);
  for (const [key, sign] of [
    ['hR', -1],
    ['hL', 1],
  ]) {
    const start = sign === -1,
      finish = beat.same ? start : !start;
    const follow = start ? 1 - recover : 0,
      receive = finish ? recover : 0;
    const guard = H15([
      sign * 0.39,
      pose.hip[1] + 0.25,
      0.28,
      -sign * 0.4,
      -0.13,
      0.92,
      -sign,
      -0.4,
      -0.1,
      sign * 0.6,
      -0.17,
      -0.8,
    ]);
    const center =
      move.stage === 1 && start
        ? ball
        : [sign * 0.4 + (ball[0] - sign * 0.4) * receive, Math.max(0.48, ball[1]), beat.receive];
    const touch = onBall(
      center,
      [sign * 0.18, 0.98, -0.1],
      [-sign * 0.15, -0.22, 1],
      [sign * 0.45, -0.12, -0.88],
    );
    pose[key] = lerpPose({ [key]: guard }, { [key]: touch }, Math.max(follow, receive))[key];
  }
  pose.ball = ball;
  return pose;
}
