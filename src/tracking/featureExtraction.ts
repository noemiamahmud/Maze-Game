import { gameConfig } from "../config/gameConfig";
import type { GripState, HandLandmark, HandFeatures, RawHandFrame, RuntimeSettings, Vector2 } from "../types";

const averagePoint = (points: HandLandmark[]): Vector2 => {
  const total = points.reduce(
    (accumulator, point) => ({
      x: accumulator.x + point.x,
      y: accumulator.y + point.y
    }),
    { x: 0, y: 0 }
  );

  return {
    x: total.x / points.length,
    y: total.y / points.length
  };
};

const distance = (a: HandLandmark, b: HandLandmark): number => {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};

const inferGripState = (pinchDistance: number, openness: number, settings: RuntimeSettings): GripState => {
  if (pinchDistance <= settings.pinchThreshold) {
    return "pinch";
  }

  if (openness < gameConfig.tracking.closedThreshold) {
    return "closed";
  }

  if (openness < 0.22) {
    return "hover";
  }

  return "open";
};

export const extractHandFeatures = (
  frame: RawHandFrame,
  previousPosition: Vector2 | null,
  deltaSeconds: number,
  settings: RuntimeSettings
): HandFeatures => {
  const wrist = frame.landmarks[0];
  const thumbTip = frame.landmarks[4];
  const indexTip = frame.landmarks[8];
  const middleTip = frame.landmarks[12];
  const ringTip = frame.landmarks[16];
  const pinkyTip = frame.landmarks[20];
  const palmCenter = averagePoint([wrist, frame.landmarks[5], frame.landmarks[9], frame.landmarks[13], frame.landmarks[17]]);
  const rawPosition = averagePoint([wrist, thumbTip, indexTip, middleTip]);
  const position = {
    x: frame.source === "mediapipe" ? 1 - rawPosition.x : rawPosition.x,
    y: rawPosition.y
  };
  const openness = clamp(
    (distance(wrist, indexTip) + distance(wrist, middleTip) + distance(wrist, ringTip) + distance(wrist, pinkyTip)) / 4,
    0,
    1
  );
  const pinchDistance = clamp(distance(thumbTip, indexTip), 0, 1);
  const depth = clamp(0.5 - palmCenter.y * 0.2 - wrist.z, 0, 1);
  const velocity = previousPosition && deltaSeconds > 0
    ? clamp(
        Math.hypot(position.x - previousPosition.x, position.y - previousPosition.y) /
          deltaSeconds /
          (gameConfig.tracking.maxVelocity / settings.inputSensitivity),
        0,
        1
      )
    : 0;
  const steadiness = 1 - velocity;
  const holdProgress = clamp((1 - pinchDistance) * 1.15, 0, 1);

  return {
    position,
    openness,
    pinchDistance,
    gripState: inferGripState(pinchDistance, openness, settings),
    gestureEvent: "hold",
    velocity,
    depth,
    confidence: frame.confidence,
    steadiness,
    holdProgress,
    isTracked: true,
    source: frame.source
  };
};

export const emptyHandFeatures = (): HandFeatures => ({
  position: { x: 0.5, y: 0.5 },
  openness: 0,
  pinchDistance: 1,
  gripState: "open",
  gestureEvent: "lost",
  velocity: 0,
  depth: 0,
  confidence: 0,
  steadiness: 0,
  holdProgress: 0,
  isTracked: false,
  source: "none"
});
