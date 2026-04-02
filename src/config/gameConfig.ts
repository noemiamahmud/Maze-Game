export const gameConfig = {
  viewport: {
    width: 1280,
    height: 800
  },
  tracking: {
    pinchThreshold: 0.06,
    closedThreshold: 0.14,
    smoothingAlpha: 0.18,
    maxVelocity: 1.3,
    reacquireGraceSeconds: 0.35,
    steadyVelocityThreshold: 0.18
  },
  telekinesis: {
    hoverRadius: 120,
    liftSpring: 0.12,
    dragDamping: 0.82,
    lockDistanceBonus: 1.25,
    releaseTargetBias: 1.2,
    dwellSeconds: 0.45,
    acquireHoldSeconds: 0.12,
    failureDrift: 0.018,
    orbitPull: 0.003
  },
  attention: {
    roundDurationSeconds: 75,
    calmResetSeconds: 1.5,
    wrongObjectPenalty: 18,
    wrongTargetPenalty: 12,
    steadyFocusRewardPerSecond: 10,
    jitterPenaltyPerSecond: 8,
    warningRadiusScale: 1.2
  },
  accessibility: {
    slowMode: false,
    targetScale: 1,
    visualOnly: false
  }
} as const;

export const defaultRuntimeSettings = {
  inputSensitivity: 1,
  pinchThreshold: gameConfig.tracking.pinchThreshold,
  targetScale: 1,
  slowMode: false,
  visualOnly: false,
  focusAssist: false,
  focusZoneRadius: 0.14
} as const;
