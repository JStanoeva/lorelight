import type { Brush } from "./createBrush.ts";

const { atan2, cos, hypot, max, min, sin, PI } = Math;

// The birds come back every 34 seconds
const ROUND_SECONDS = 34;
// So that they are already in the sky when the page opens
const HEAD_START = 6.84;

interface Flight {
  // Seconds from one side to the other
  span: number;
  // 1 flies to the right, -1 to the left
  direction: 1 | -1;
  delay: number;
  size: number;
  height: number;
  phase: number;
}

const FLIGHTS: Flight[] = [
  { span: 14, direction: 1, delay: 0, size: 0.96, height: 0, phase: 0 },
  { span: 14, direction: 1, delay: 1.56, size: 0.75, height: 12, phase: 1.52 },
  { span: 14, direction: 1, delay: 1.23, size: 0.62, height: -33, phase: 3.8 },
  { span: 14, direction: 1, delay: -0.74, size: 0.56, height: 27, phase: 5.25 },
  { span: 10.75, direction: -1, delay: 18.3, size: 0.58, height: -7, phase: 2.1 },
  { span: 10.75, direction: -1, delay: 19.5, size: 0.49, height: 9, phase: 3.4 },
];

function ease(value: number) {
  return value * value * (3 - 2 * value);
}

interface Pose {
  // 0 glides, 1 beats its wings with full strength
  effort: number;
  beat: number;
  bank: number;
  sway: number;
  drift: number;
}

export function createSwallows({ context, fill, stroke, dot, at }: Brush) {
  function drawWing(isFar: boolean, { effort, beat, bank, sway }: Pose) {
    // The upper arm and the flight feathers move separately: the feathers trail the wrist and fold
    // towards the body when the wing comes up again
    const side = isFar ? 1 : -1;
    const arm = bank * side + 0.4 + 0.74 * effort * sin(beat);
    const hand = bank * side + 0.31 + 0.94 * effort * sin(beat - 0.8);
    const fold = effort * (0.5 + 0.5 * cos(beat));
    const yaw = 0.8 + 0.08 * sin(sway * 0.9);
    const wristX = side * 7.9 * cos(arm) * yaw + 1.8 - 1.7 * fold;
    const wristY = -7.9 * sin(arm) - 0.45;
    const tipX = wristX + side * (11.7 - 2.6 * fold) * cos(hand) * yaw - 3.85 - (isFar ? 0.2 : 2.65) * fold;
    const tipY = wristY - 11.7 * sin(hand) + 0.35;
    const length = hypot(tipX, tipY);
    const bend = max(-3, min(1.25, (side * (tipX * wristY - tipY * wristX)) / length)) - 0.85;

    context.save();
    context.scale(side, 1);
    context.rotate(atan2(tipY, tipX * side));
    context.scale(length / 18, 0.86 + 0.13 * Math.abs(sin(arm)));

    const wing = new Path2D();
    wing.moveTo(0, -1.73);
    wing.quadraticCurveTo(4, bend - 2.65, 7, bend - 2.36);
    wing.quadraticCurveTo(12.4, bend - 2.71, 18, 0);
    wing.quadraticCurveTo(13.2, bend - 0.46, 9.3, bend + 1.35);
    wing.lineTo(9.42, bend + 0.96);
    wing.quadraticCurveTo(7.5, bend + 1.99, 5.6, bend + 2.18);
    wing.lineTo(5.83, bend + 1.83);
    wing.quadraticCurveTo(3.2, bend + 2.44, -0.7, 1.43);
    wing.closePath();
    fill(wing, isFar ? "#755369" : "#47354e");

    const rim = new Path2D();
    rim.moveTo(7, bend - 2.36);
    rim.quadraticCurveTo(12.4, bend - 2.71, 18, 0);
    stroke(rim, isFar ? "#ffcd9280" : "#b691958c", 0.48);
    context.restore();
  }

  function drawBird(pose: Pose) {
    drawWing(true, pose);
    at(-3, 0, 1, 0.09 + 0.11 * pose.drift + 0.08 * pose.effort * sin(pose.beat - 1.54), () => {
      fill("M0-1Q-6-.2-14-3.7Q-8-.6-5 .3Q-8 2-14 4.1Q-6 2 0 1Z", "#46334d");
    });
    fill("M-8 0Q-3-1.95 1-1.74Q3.85-3.28 5.29-.99L8.43-.2L5.88 .17Q3.72 3.42-2 1.65Z", "#3e2e48");
    fill("M-4 .3Q0 1 5-.11Q3 2.92-1 1.38Z", "#ce8767");
    fill("M3.3 .25L5.7-.18L4.1 1.2Z", "#ffc279");
    dot(4, -1, 0.38, "#fff4bc");
    drawWing(false, pose);
  }

  return function drawSwallows(seconds: number) {
    for (const { span, direction, delay, size, height, phase } of FLIGHTS) {
      const age = (((seconds + HEAD_START) % ROUND_SECONDS) + ROUND_SECONDS - delay) % ROUND_SECONDS;
      if (age >= span) {
        continue;
      }

      const isRightward = direction === 1;
      const way = age / span;
      const sway = age * 0.92 + phase;
      const drift = 0.65 * sin(sway) + 0.35 * sin(0.54 * sway + 1.6 * phase);

      // Each bird takes its own arc. The highest one sinks a little at the end.
      const slope = isRightward ? -89 : -57;
      const descent = height < -20 ? 14 * ease(max(0, 2 * way - 1)) : 0;
      const x = (isRightward ? 659 : 1026) + direction * (way * (isRightward ? 381 : 360) + 7 * drift);
      const y =
        (isRightward ? 161 : 174) +
        slope * way +
        height +
        descent +
        11 * sin(2 * PI * way + 0.4) +
        5 * sin(sway) +
        3.6 * sin(0.61 * sway + phase);
      const climb =
        (slope + 22 * PI * cos(2 * PI * way + 0.4)) / span + 4.6 * cos(sway) + 2.02 * cos(0.61 * sway + phase);
      const pitch = 0.56 * atan2(climb, 27) + 0.05 * sin(sway * 1.7);

      // A few strokes, then a glide, never in the same rhythm
      const beat = age * (16.9 + phase * 0.75) + phase + 1.2 * sin(2.42 * sway);
      const rhythm = sin(1.91 * sway + 0.47 * sin(0.77 * sway + phase));
      const effort = ease(max(0, min(1, 0.17 + rhythm * 1.21)));
      const bank = 0.28 * sin(sway * 0.84 + phase + 0.84) + 0.12 * sin(sway * 1.48 - 1);
      const scale = size * (1 + 0.1 * sin(way * PI) + 0.065 * drift);

      at(
        x,
        y + 0.69 * effort * sin(beat - 0.74),
        scale * direction,
        pitch * direction,
        () => {
          context.globalAlpha = ease(min(1, age * 0.65, (span - age) * 0.64)) * (isRightward ? 0.97 : 0.82);
          drawBird({ effort, beat, bank, sway, drift });
        },
        scale,
      );
    }
  };
}
