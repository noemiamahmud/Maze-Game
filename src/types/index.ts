export type Vector2 = {
  x: number;
  y: number;
};

export type FocusZone = {
  position: Vector2;
  radius: number;
};

export type WallObstacle = {
  id: string;
  position: Vector2;
  size: Vector2;
};

export type HazardZone = {
  id: string;
  position: Vector2;
  size: Vector2;
};

export type GripState = "open" | "hover" | "pinch" | "closed";
export type GestureEvent = "none" | "acquire" | "hold" | "release" | "lost";

export type HandLandmark = {
  x: number;
  y: number;
  z: number;
};

export type AttentionObservation = {
  mode: "camera" | "unavailable";
  isFaceVisible: boolean;
  isLookingDown: boolean;
  eyePoint: Vector2 | null;
};

export type RawHandFrame = {
  landmarks: HandLandmark[];
  handedness: "left" | "right";
  confidence: number;
  source: "mediapipe" | "pointer";
};

export type TrackingFrame = {
  hand: RawHandFrame | null;
  attention: AttentionObservation;
};

export type HandFeatures = {
  position: Vector2;
  openness: number;
  pinchDistance: number;
  gripState: GripState;
  gestureEvent: GestureEvent;
  velocity: number;
  depth: number;
  confidence: number;
  steadiness: number;
  holdProgress: number;
  isTracked: boolean;
  source: "mediapipe" | "pointer" | "none";
};

export type TelekinesisObject = {
  id: string;
  label: string;
  position: Vector2;
  velocity: Vector2;
  radius: number;
  color: string;
  targetId: string;
  isSelected: boolean;
  isPlaced: boolean;
  role: "focus" | "distractor";
  sequenceIndex: number;
  liftCharge: number;
  wobblePhase: number;
};

export type TargetZone = {
  id: string;
  position: Vector2;
  radius: number;
  color: string;
};

export type GameEvent = "idle" | "tracking_lost" | "hovering" | "locked" | "success" | "failure" | "warning" | "round_reset" | "complete";

export type GameSnapshot = {
  objects: TelekinesisObject[];
  targets: TargetZone[];
  walls: WallObstacle[];
  hazards: HazardZone[];
  score: number;
  focusStreak: number;
  focusMeter: number;
  level: number;
  placementsRemaining: number;
  roundProgress: number;
  activeSequenceIndex: number;
  cueObjectId: string | null;
  activeObjectId: string | null;
  hoverObjectId: string | null;
  event: GameEvent;
  targetAlignment: number;
  trackingQuality: number;
  roundTimeRemaining: number;
  calmWindowRemaining: number;
  focusZone: FocusZone;
  attentionLock: number;
  attentionDownSeconds: number;
  attentionWarningActive: boolean;
  attentionMode: "camera" | "unavailable";
  eyePoint: Vector2 | null;
};

export type RuntimeSettings = {
  inputSensitivity: number;
  pinchThreshold: number;
  targetScale: number;
  slowMode: boolean;
  visualOnly: boolean;
  focusAssist: boolean;
  focusZoneRadius: number;
};

export type OscPayload = {
  hand: HandFeatures;
  game: {
    score: number;
    focusStreak: number;
    focusMeter: number;
    activeLock: boolean;
    targetAlignment: number;
    roundProgress: number;
    roundTimeRemaining: number;
    activeSequenceIndex: number;
    event: GameEvent;
  };
};
