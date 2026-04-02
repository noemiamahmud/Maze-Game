import { defaultRuntimeSettings, gameConfig } from "../config/gameConfig";
import { createInitialObjects, createInitialTargets, createLevelHazards, createLevelObjects, createLevelTargets, createLevelWalls } from "./spawn";
import type { AttentionObservation, FocusZone, GameSnapshot, HandFeatures, HazardZone, RuntimeSettings, TargetZone, TelekinesisObject, Vector2, WallObstacle } from "../types";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const distance = (a: Vector2, b: Vector2): number => Math.hypot(a.x - b.x, a.y - b.y);

export class TelekinesisGame {
  #objects: TelekinesisObject[];
  #targets: TargetZone[];
  #walls: WallObstacle[] = createLevelWalls(1);
  #hazards: HazardZone[] = createLevelHazards(1);
  #score = 0;
  #focusStreak = 0;
  #focusMeter = 68;
  #level = 1;
  #activeSequenceIndex = 0;
  #activeObjectId: string | null = null;
  #hoverObjectId: string | null = null;
  #event: GameSnapshot["event"] = "idle";
  #targetAlignment = 0;
  #dwellSeconds = 0;
  #acquireSeconds = 0;
  #lostTrackingSeconds = 0;
  #roundTimeRemaining: number = gameConfig.attention.roundDurationSeconds;
  #calmWindowRemaining = 0;
  #focusZone: FocusZone = {
    position: { x: 0.5, y: 0.3 },
    radius: defaultRuntimeSettings.focusZoneRadius
  };
  #attentionLock = 0;
  #settings: RuntimeSettings = { ...defaultRuntimeSettings };
  #levelTransitionSeconds = 0;
  #attentionDownSeconds = 0;
  #attentionWarningActive = false;
  #attentionMode: "camera" | "unavailable" = "unavailable";
  #eyePoint: Vector2 | null = null;

  constructor(objects: TelekinesisObject[], targets: TargetZone[]) {
    this.#objects = objects;
    this.#targets = targets;
  }

  setSettings(settings: RuntimeSettings): void {
    this.#settings = settings;
    this.#focusZone.radius = settings.focusZoneRadius;
  }

  resetRound(): void {
    this.#objects = createInitialObjects();
    this.#targets = createInitialTargets();
    this.#walls = createLevelWalls(1);
    this.#hazards = createLevelHazards(1);
    this.#score = 0;
    this.#focusStreak = 0;
    this.#focusMeter = 68;
    this.#level = 1;
    this.#activeSequenceIndex = 0;
    this.#activeObjectId = null;
    this.#hoverObjectId = null;
    this.#event = "idle";
    this.#targetAlignment = 0;
    this.#dwellSeconds = 0;
    this.#acquireSeconds = 0;
    this.#lostTrackingSeconds = 0;
    this.#roundTimeRemaining = gameConfig.attention.roundDurationSeconds;
    this.#calmWindowRemaining = 0;
    this.#attentionLock = 0;
    this.#levelTransitionSeconds = 0;
    this.#attentionDownSeconds = 0;
    this.#attentionWarningActive = false;
    this.#attentionMode = "unavailable";
    this.#eyePoint = null;
  }

  update(hand: HandFeatures, attention: AttentionObservation, deltaSeconds: number): GameSnapshot {
    this.#updateAttentionMonitor(attention, deltaSeconds);

    if (this.#levelTransitionSeconds > 0) {
      this.#levelTransitionSeconds = Math.max(0, this.#levelTransitionSeconds - deltaSeconds);
      if (this.#levelTransitionSeconds === 0) {
        this.#advanceLevel();
      }
      return this.snapshot();
    }

    this.#roundTimeRemaining = Math.max(0, this.#roundTimeRemaining - deltaSeconds);

    if (this.#calmWindowRemaining > 0) {
      this.#calmWindowRemaining = Math.max(0, this.#calmWindowRemaining - deltaSeconds);
      this.#event = this.#calmWindowRemaining > 0 ? "round_reset" : "idle";
      this.#updateObjects({ x: 0.5, y: 0.5 }, deltaSeconds);
      this.#recoverFocus(deltaSeconds * 12);
      return this.snapshot();
    }

    if (!hand.isTracked) {
      this.#lostTrackingSeconds += deltaSeconds;
      if (this.#lostTrackingSeconds >= gameConfig.tracking.reacquireGraceSeconds) {
        this.#event = "tracking_lost";
        this.#releaseActiveObject(true);
        this.#decreaseFocus(deltaSeconds * 18);
      }
      this.#updateObjects({ x: 0.5, y: 0.5 }, deltaSeconds);
      return this.snapshot();
    }
    this.#lostTrackingSeconds = 0;

    const attractor = hand.position;
    this.#updateFocusZone();
    this.#hoverObjectId = this.#findHoverCandidate(attractor);

    if (!this.#activeObjectId && hand.gripState === "pinch" && this.#hoverObjectId) {
      this.#acquireSeconds += deltaSeconds;
      if (this.#acquireSeconds >= gameConfig.telekinesis.acquireHoldSeconds) {
        const candidate = this.#getObject(this.#hoverObjectId);
        if (candidate && this.#isCueObject(candidate)) {
          this.#activeObjectId = candidate.id;
        } else {
          this.#event = "warning";
          this.#decreaseFocus(gameConfig.attention.wrongObjectPenalty);
          this.#acquireSeconds = 0;
        }
      }
    } else if (!this.#activeObjectId) {
      this.#acquireSeconds = 0;
    }

    if (this.#activeObjectId && hand.gripState !== "pinch" && hand.gripState !== "closed") {
      this.#attemptPlacement();
      this.#releaseActiveObject(false);
    }

    this.#updateObjects(attractor, deltaSeconds);
    this.#updateAlignment(deltaSeconds);
    this.#updateAttentionLock(hand, deltaSeconds);
    this.#updateFocus(hand, deltaSeconds);
    this.#event = this.#resolveEvent(hand);

    return this.snapshot();
  }

  snapshot(): GameSnapshot {
    const focusObjects = this.#objects.filter((entry) => entry.role === "focus");
    const cueObject = this.#getCueObject();

    return {
      objects: this.#objects,
      targets: this.#targets,
      walls: this.#walls,
      hazards: this.#hazards,
      score: this.#score,
      focusStreak: this.#focusStreak,
      focusMeter: this.#focusMeter,
      level: this.#level,
      placementsRemaining: focusObjects.filter((entry) => !entry.isPlaced).length,
      roundProgress: focusObjects.filter((entry) => entry.isPlaced).length / Math.max(1, focusObjects.length),
      activeSequenceIndex: this.#activeSequenceIndex,
      cueObjectId: cueObject?.id ?? null,
      activeObjectId: this.#activeObjectId,
      hoverObjectId: this.#hoverObjectId,
      event: this.#event,
      targetAlignment: this.#targetAlignment,
      trackingQuality: this.#lostTrackingSeconds > 0 ? 0.25 : 1,
      roundTimeRemaining: this.#roundTimeRemaining,
      calmWindowRemaining: this.#calmWindowRemaining,
      focusZone: this.#focusZone,
      attentionLock: this.#attentionLock,
      attentionDownSeconds: this.#attentionDownSeconds,
      attentionWarningActive: this.#attentionWarningActive,
      attentionMode: this.#attentionMode,
      eyePoint: this.#eyePoint
    };
  }

  #findHoverCandidate(point: Vector2): string | null {
    let bestId: string | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const object of this.#objects) {
      if (object.isPlaced) {
        continue;
      }

      const objectDistance = distance(point, object.position) * 1000;
      const warningScale = object.role === "distractor" ? gameConfig.attention.warningRadiusScale : 1;
      if (objectDistance < gameConfig.telekinesis.hoverRadius * this.#settings.inputSensitivity * warningScale && objectDistance < bestDistance) {
        bestId = object.id;
        bestDistance = objectDistance;
      }
    }

    return bestId;
  }

  #updateObjects(attractor: Vector2, deltaSeconds: number): void {
    for (const object of this.#objects) {
      const isActive = object.id === this.#activeObjectId;
      object.isSelected = isActive || object.id === this.#hoverObjectId;
      object.liftCharge = isActive ? clamp(object.liftCharge + deltaSeconds * 2.8, 0, 1) : clamp(object.liftCharge - deltaSeconds * 1.8, 0, 1);
      object.wobblePhase += deltaSeconds;

      if (object.isPlaced) {
        object.velocity.x *= 0.9;
        object.velocity.y *= 0.9;
        continue;
      }

      if (!isActive) {
        object.velocity.x = 0;
        object.velocity.y = 0;
        continue;
      }

      const target = this.#targets.find((entry) => entry.id === object.targetId);
      const followPoint = target && distance(object.position, target.position) < 0.16
        ? {
            x: attractor.x * 0.62 + target.position.x * 0.38,
            y: clamp((attractor.y - 0.08) * 0.62 + target.position.y * 0.38, 0.08, 0.92)
          }
        : {
            x: attractor.x,
            y: clamp(attractor.y - 0.08, 0.08, 0.92)
          };

      const acceleration = {
        x: (followPoint.x - object.position.x) * gameConfig.telekinesis.liftSpring * this.#settings.inputSensitivity * 0.62,
        y: (followPoint.y - object.position.y) * gameConfig.telekinesis.liftSpring * this.#settings.inputSensitivity * 0.62
      };

      object.velocity.x = (object.velocity.x + acceleration.x * deltaSeconds * 60) * gameConfig.telekinesis.dragDamping;
      object.velocity.y = (object.velocity.y + acceleration.y * deltaSeconds * 60) * gameConfig.telekinesis.dragDamping;
      object.position.x = clamp(object.position.x + object.velocity.x, 0.05, 0.95);
      object.position.y = clamp(object.position.y + object.velocity.y, 0.08, 0.92);
      this.#resolveWallCollisions(object);
      if (this.#checkHazardCollision(object)) {
        this.#restartCurrentLevel();
        return;
      }
    }
  }

  #updateAlignment(deltaSeconds: number): void {
    if (!this.#activeObjectId) {
      this.#targetAlignment = 0;
      this.#dwellSeconds = 0;
      return;
    }

    const object = this.#getObject(this.#activeObjectId);
    const target = object ? this.#targets.find((entry) => entry.id === object.targetId) : null;

    if (!object || !target) {
      this.#targetAlignment = 0;
      this.#dwellSeconds = 0;
      return;
    }

    const normalizedDistance = clamp(distance(object.position, target.position) / 0.35, 0, 1);
    this.#targetAlignment = 1 - normalizedDistance;

    if (normalizedDistance < 0.14) {
      this.#dwellSeconds += deltaSeconds;
    } else {
      this.#dwellSeconds = 0;
    }
  }

  #attemptPlacement(): void {
    const object = this.#getObject(this.#activeObjectId);
    const target = object ? this.#targets.find((entry) => entry.id === object.targetId) : null;

    if (!object || !target) {
      return;
    }

    if (!this.#isCueObject(object)) {
      this.#focusStreak = 0;
      this.#event = "warning";
      this.#decreaseFocus(gameConfig.attention.wrongObjectPenalty);
      return;
    }

    const nearTarget =
      distance(object.position, target.position) <
      ((target.radius * this.#settings.targetScale) / 1000) * gameConfig.telekinesis.releaseTargetBias;
    const attentionReady = !this.#settings.focusAssist || this.#attentionLock >= 0.55;
    if ((nearTarget || this.#dwellSeconds >= gameConfig.telekinesis.dwellSeconds) && attentionReady) {
      object.position = { ...target.position };
      object.velocity = { x: 0, y: 0 };
      object.isPlaced = true;
      this.#score += 100 + Math.round(this.#focusMeter * 0.4);
      this.#focusStreak += 1;
      this.#recoverFocus(14);
      this.#advanceSequence();
      this.#event = "success";
      return;
    }

    if (!attentionReady) {
      this.#event = "warning";
      this.#decreaseFocus(gameConfig.attention.wrongTargetPenalty * 0.5);
      return;
    }

    object.velocity.x += object.position.x < target.position.x ? -gameConfig.telekinesis.failureDrift : gameConfig.telekinesis.failureDrift;
    object.velocity.y += gameConfig.telekinesis.failureDrift;
    this.#focusStreak = 0;
    this.#decreaseFocus(gameConfig.attention.wrongTargetPenalty);
    this.#event = "failure";
  }

  #releaseActiveObject(forceFailure: boolean): void {
    if (forceFailure && this.#activeObjectId) {
      this.#focusStreak = 0;
      this.#event = "tracking_lost";
    }

    this.#activeObjectId = null;
    this.#acquireSeconds = 0;
    this.#dwellSeconds = 0;
    this.#targetAlignment = 0;
  }

  #resolveEvent(hand: HandFeatures): GameSnapshot["event"] {
    if (this.#allFocusObjectsPlaced()) {
      this.#levelTransitionSeconds = 1.2;
      return "complete";
    }

    if (this.#roundTimeRemaining <= 0) {
      return "complete";
    }

    if (this.#event === "warning" || this.#event === "round_reset") {
      return this.#event;
    }

    if (this.#event === "success" || this.#event === "failure") {
      const current = this.#event;
      this.#event = this.#activeObjectId ? "locked" : "idle";
      return current;
    }

    if (this.#activeObjectId) {
      return "locked";
    }

    if (this.#hoverObjectId && hand.gripState !== "open") {
      return "hovering";
    }

    return "idle";
  }

  #getCueObject(): TelekinesisObject | undefined {
    if (!this.#settings.focusAssist) {
      return this.#getObject(this.#activeObjectId) ?? this.#getObject(this.#hoverObjectId) ?? this.#objects.find((entry) => !entry.isPlaced);
    }

    return this.#objects.find((entry) => entry.role === "focus" && entry.sequenceIndex === this.#activeSequenceIndex && !entry.isPlaced);
  }

  #getObject(id: string | null): TelekinesisObject | undefined {
    return id ? this.#objects.find((entry) => entry.id === id) : undefined;
  }

  #isCueObject(object: TelekinesisObject): boolean {
    if (!this.#settings.focusAssist) {
      return true;
    }

    return object.role === "focus" && object.sequenceIndex === this.#activeSequenceIndex;
  }

  #allFocusObjectsPlaced(): boolean {
    return this.#objects.filter((entry) => entry.role === "focus").every((entry) => entry.isPlaced);
  }

  #advanceSequence(): void {
    const nextCue = this.#objects
      .filter((entry) => entry.role === "focus" && !entry.isPlaced)
      .sort((left, right) => left.sequenceIndex - right.sequenceIndex)[0];

    this.#activeSequenceIndex = nextCue?.sequenceIndex ?? this.#activeSequenceIndex;
    this.#calmWindowRemaining = nextCue ? gameConfig.attention.calmResetSeconds : 0;
  }

  #updateFocus(hand: HandFeatures, deltaSeconds: number): void {
    if (this.#activeObjectId && hand.steadiness > 0.6 && this.#targetAlignment > 0.4) {
      this.#recoverFocus(deltaSeconds * gameConfig.attention.steadyFocusRewardPerSecond);
    } else if (hand.velocity > 0.62) {
      this.#decreaseFocus(deltaSeconds * gameConfig.attention.jitterPenaltyPerSecond);
    } else {
      this.#recoverFocus(deltaSeconds * 1.5);
    }
  }

  #updateFocusZone(): void {
    const cueObject = this.#getCueObject();
    const anchor = cueObject?.position ?? { x: 0.5, y: 0.3 };

    this.#focusZone = {
      position: {
        x: clamp(0.5 + (anchor.x - 0.5) * 0.35, 0.18, 0.82),
        y: clamp(0.3 + (anchor.y - 0.3) * 0.28, 0.16, 0.78)
      },
      radius: this.#settings.focusZoneRadius
    };
  }

  #updateAttentionLock(hand: HandFeatures, deltaSeconds: number): void {
    const subject = this.#activeObjectId ? this.#getObject(this.#activeObjectId) : this.#getCueObject();
    if (!subject) {
      this.#attentionLock = Math.max(0, this.#attentionLock - deltaSeconds * 0.9);
      return;
    }

    const insideFocusZone = distance(subject.position, this.#focusZone.position) <= this.#focusZone.radius;
    if (insideFocusZone && hand.steadiness >= 0.45) {
      this.#attentionLock = clamp(this.#attentionLock + deltaSeconds * 1.7, 0, 1);
    } else {
      this.#attentionLock = clamp(this.#attentionLock - deltaSeconds * 0.85, 0, 1);
    }
  }

  #decreaseFocus(amount: number): void {
    this.#focusMeter = clamp(this.#focusMeter - amount, 0, 100);
  }

  #recoverFocus(amount: number): void {
    this.#focusMeter = clamp(this.#focusMeter + amount, 0, 100);
  }

  #resolveWallCollisions(object: TelekinesisObject): void {
    for (const wall of this.#walls) {
      const halfWidth = wall.size.x / 2;
      const halfHeight = wall.size.y / 2;
      const nearestX = clamp(object.position.x, wall.position.x - halfWidth, wall.position.x + halfWidth);
      const nearestY = clamp(object.position.y, wall.position.y - halfHeight, wall.position.y + halfHeight);
      const deltaX = object.position.x - nearestX;
      const deltaY = object.position.y - nearestY;
      const objectRadius = object.radius / 1000;
      const overlapDistance = Math.hypot(deltaX, deltaY);

      if (overlapDistance >= objectRadius) {
        continue;
      }

      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        object.position.x = wall.position.x + Math.sign(deltaX || 1) * (halfWidth + objectRadius);
        object.velocity.x = 0;
      } else {
        object.position.y = wall.position.y + Math.sign(deltaY || 1) * (halfHeight + objectRadius);
        object.velocity.y = 0;
      }
    }
  }

  #advanceLevel(): void {
    this.#level += 1;
    this.#objects = createLevelObjects(this.#level);
    this.#targets = createLevelTargets();
    this.#walls = createLevelWalls(this.#level);
    this.#hazards = createLevelHazards(this.#level);
    this.#activeSequenceIndex = 0;
    this.#activeObjectId = null;
    this.#hoverObjectId = null;
    this.#event = "idle";
    this.#targetAlignment = 0;
    this.#dwellSeconds = 0;
    this.#acquireSeconds = 0;
    this.#roundTimeRemaining = gameConfig.attention.roundDurationSeconds;
    this.#calmWindowRemaining = 0;
    this.#attentionLock = 0;
    this.#attentionDownSeconds = 0;
    this.#attentionWarningActive = false;
    this.#eyePoint = null;
  }

  #restartCurrentLevel(): void {
    this.#objects = createLevelObjects(this.#level);
    this.#targets = createLevelTargets();
    this.#walls = createLevelWalls(this.#level);
    this.#hazards = createLevelHazards(this.#level);
    this.#activeSequenceIndex = 0;
    this.#activeObjectId = null;
    this.#hoverObjectId = null;
    this.#event = "failure";
    this.#targetAlignment = 0;
    this.#dwellSeconds = 0;
    this.#acquireSeconds = 0;
    this.#roundTimeRemaining = gameConfig.attention.roundDurationSeconds;
    this.#calmWindowRemaining = 0;
    this.#attentionLock = 0;
  }

  #updateAttentionMonitor(attention: AttentionObservation, deltaSeconds: number): void {
    this.#attentionMode = attention.mode;
    this.#eyePoint = attention.eyePoint;

    if (attention.mode !== "camera") {
      this.#attentionDownSeconds = 0;
      this.#attentionWarningActive = false;
      return;
    }

    if (attention.isFaceVisible && attention.isLookingDown) {
      this.#attentionDownSeconds += deltaSeconds;
    } else {
      this.#attentionDownSeconds = Math.max(0, this.#attentionDownSeconds - deltaSeconds * 3.2);
      if (!attention.isLookingDown) {
        this.#attentionWarningActive = false;
      }
    }

    if (this.#attentionDownSeconds >= 3) {
      this.#attentionWarningActive = true;
    }
  }

  #checkHazardCollision(object: TelekinesisObject): boolean {
    for (const hazard of this.#hazards) {
      const halfWidth = hazard.size.x / 2;
      const halfHeight = hazard.size.y / 2;
      const objectRadius = object.radius / 1000;
      const insideX = object.position.x + objectRadius > hazard.position.x - halfWidth && object.position.x - objectRadius < hazard.position.x + halfWidth;
      const insideY = object.position.y + objectRadius > hazard.position.y - halfHeight && object.position.y - objectRadius < hazard.position.y + halfHeight;
      if (insideX && insideY) {
        return true;
      }
    }

    return false;
  }
}
