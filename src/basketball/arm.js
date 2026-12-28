// Persistent two-link IK. Transport the bend plane from the previous sample
// before applying the new pole. Projecting a pole alone is undefined when the
// shoulder, target and pole line up and can reverse an elbow in one sample.
import { Quaternion, Vector3, MathUtils } from 'three';

const { clamp, degToRad, smoothstep } = MathUtils;
const limitTurn = (previous, next, limit) => {
  const angle = previous.angleTo(next);
  if (angle <= limit) return next;
  const q = new Quaternion().setFromUnitVectors(previous, next);
  return previous.clone().applyQuaternion(new Quaternion().slerp(q, limit / angle));
};

export function armChain(side, upper, lower) {
  const axis = new Vector3(),
    plane = new Vector3(),
    palm = new Quaternion();
  let initialized = false,
    flex = 0,
    twist = 0;
  const solve = (shoulder, target, pole, dt) => {
    const delta = target.clone().sub(shoulder);
    const distance = delta.length();
    const dir = distance > 1e-5 ? delta.normalize() : initialized ? axis.clone() : new Vector3(0, -1, 0);
    // Flexion is zero at extension. Leave a small soft bend at full reach.
    const desired = clamp(
      Math.acos(clamp((distance * distance - upper * upper - lower * lower) / (2 * upper * lower), -1, 1)),
      degToRad(5),
      degToRad(140),
    );
    const aim = initialized ? limitTurn(axis, dir, dt * 13) : dir;
    flex = initialized ? flex + clamp(desired - flex, -dt * 18, dt * 18) : desired;
    const bend = pole.clone().projectOnPlane(aim);
    const confidence = smoothstep(bend.length(), 0.05, 0.42);
    if (initialized) {
      plane.applyQuaternion(new Quaternion().setFromUnitVectors(axis, aim)).projectOnPlane(aim).normalize();
      const angle = Math.atan2(aim.dot(plane.clone().cross(bend)), plane.dot(bend));
      plane.applyAxisAngle(aim, clamp(angle * confidence, -dt * 9, dt * 9));
    } else {
      if (confidence === 0) bend.set(side, -0.2, -0.6).projectOnPlane(aim);
      plane.copy(bend).normalize();
    }
    axis.copy(aim);
    const span = Math.sqrt(upper * upper + lower * lower + 2 * upper * lower * Math.cos(flex));
    const along = (upper * upper - lower * lower + span * span) / (2 * span);
    const across = (upper * lower * Math.sin(flex)) / span;
    return {
      mid: shoulder.clone().addScaledVector(axis, along).addScaledVector(plane, across),
      end: shoulder.clone().addScaledVector(axis, span),
      hinge: plane.clone().cross(axis).normalize(),
    };
  };
  function orient(q, finger, forearm, dt) {
    // Bound wrist bend separately from forearm roll. Preserve the requested
    // palm normal when moving the finger axis into the reachable cone.
    const bounded = limitTurn(forearm, finger, degToRad(76));
    q.premultiply(new Quaternion().setFromUnitVectors(finger, bounded));
    if (!initialized) palm.copy(q);
    else palm.rotateTowards(q, dt * 23);
    const actual = bounded.clone().applyQuaternion(q.clone().invert()).applyQuaternion(palm).normalize();
    palm.premultiply(new Quaternion().setFromUnitVectors(actual, limitTurn(forearm, actual, degToRad(80))));
    return palm;
  }
  function roll(relative, axis, dt) {
    const d = relative.x * axis.x + relative.y * axis.y + relative.z * axis.z;
    const raw = 2 * Math.atan2(d, relative.w);
    const error = Math.atan2(Math.sin(raw - twist), Math.cos(raw - twist));
    twist = clamp(twist + (initialized ? clamp(error, -dt * 13, dt * 13) : error), -1.65, 1.65);
    initialized = true;
    return twist;
  }
  return {
    solve,
    orient,
    roll,
    reset() {
      initialized = false;
      twist = 0;
    },
  };
}
