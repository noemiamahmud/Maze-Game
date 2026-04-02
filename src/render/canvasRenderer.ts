import { gameConfig } from "../config/gameConfig";
import { getStatusLabel } from "../feedback/feedbackModel";
import type { GameSnapshot, HandFeatures, RuntimeSettings } from "../types";

export class CanvasRenderer {
  #canvas: HTMLCanvasElement;
  #context: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#canvas.width = gameConfig.viewport.width;
    this.#canvas.height = gameConfig.viewport.height;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D context unavailable.");
    }

    this.#context = context;
  }

  render(snapshot: GameSnapshot, hand: HandFeatures, settings: RuntimeSettings): void {
    const context = this.#context;
    context.clearRect(0, 0, this.#canvas.width, this.#canvas.height);

    this.#drawBackdrop();
    this.#drawFocusField(snapshot, settings);
    this.#drawTargets(snapshot, settings);
    this.#drawWalls(snapshot);
    this.#drawHazards(snapshot);
    this.#drawTrails(snapshot);
    this.#drawObjects(snapshot, settings);
    this.#drawHand(hand, snapshot.activeObjectId !== null);
    this.#drawEventFlash(snapshot);
    this.#drawHud(snapshot, hand, settings);
  }

  #drawBackdrop(): void {
    const context = this.#context;
    context.save();
    context.globalAlpha = 0.35;

    for (let index = 0; index < 28; index += 1) {
      const x = ((index * 97) % this.#canvas.width) + Math.sin(performance.now() / 1000 + index) * 8;
      const y = ((index * 173) % this.#canvas.height) + Math.cos(performance.now() / 1200 + index) * 6;
      context.fillStyle = "rgba(121, 240, 211, 0.09)";
      context.beginPath();
      context.arc(x, y, 2 + (index % 4), 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
  }

  #drawFocusField(snapshot: GameSnapshot, settings: RuntimeSettings): void {
    if (!settings.focusAssist) {
      return;
    }

    const cueObject = snapshot.cueObjectId
      ? snapshot.objects.find((object) => object.id === snapshot.cueObjectId)
      : undefined;

    if (!cueObject) {
      return;
    }

    const x = cueObject.position.x * this.#canvas.width;
    const y = cueObject.position.y * this.#canvas.height;
    this.#context.save();
    this.#context.strokeStyle = "rgba(220, 247, 255, 0.22)";
    this.#context.lineWidth = 1.5;
    this.#context.setLineDash([8, 8]);
    this.#context.beginPath();
    this.#context.arc(x, y, cueObject.radius + 42, 0, Math.PI * 2);
    this.#context.stroke();
    this.#context.setLineDash([]);
    const zoneX = snapshot.focusZone.position.x * this.#canvas.width;
    const zoneY = snapshot.focusZone.position.y * this.#canvas.height;
    this.#context.strokeStyle = snapshot.attentionLock > 0.55 ? "rgba(255, 212, 126, 0.65)" : "rgba(143, 190, 201, 0.45)";
    this.#context.lineWidth = 2;
    this.#context.beginPath();
    this.#context.arc(zoneX, zoneY, snapshot.focusZone.radius * this.#canvas.width, 0, Math.PI * 2);
    this.#context.stroke();
    this.#context.restore();
  }

  #drawTargets(snapshot: GameSnapshot, settings: RuntimeSettings): void {
    for (const target of snapshot.targets) {
      const x = target.position.x * this.#canvas.width;
      const y = target.position.y * this.#canvas.height;
      const isActiveTarget = snapshot.activeObjectId
        ? snapshot.objects.find((object) => object.id === snapshot.activeObjectId)?.targetId === target.id
        : false;
      const scaledRadius = target.radius * settings.targetScale;

      this.#context.save();
      this.#context.strokeStyle = target.color;
      this.#context.fillStyle = isActiveTarget ? "rgba(121, 240, 211, 0.16)" : "rgba(121, 240, 211, 0.08)";
      this.#context.lineWidth = isActiveTarget ? 5 : 3;
      this.#context.beginPath();
      this.#context.arc(x, y, scaledRadius, 0, Math.PI * 2);
      this.#context.fill();
      this.#context.stroke();
      this.#context.fillStyle = "rgba(220, 247, 255, 0.8)";
      this.#context.font = "600 16px Avenir Next";
      this.#context.fillText(target.id.toUpperCase(), x - scaledRadius * 0.45, y + 5);
      if (isActiveTarget) {
        this.#context.globalAlpha = 0.5 + snapshot.targetAlignment * 0.4;
        this.#context.beginPath();
        this.#context.arc(x, y, scaledRadius + 14 + snapshot.targetAlignment * 18, 0, Math.PI * 2);
        this.#context.stroke();
      }
      this.#context.restore();
    }
  }

  #drawWalls(snapshot: GameSnapshot): void {
    for (const wall of snapshot.walls) {
      const x = (wall.position.x - wall.size.x / 2) * this.#canvas.width;
      const y = (wall.position.y - wall.size.y / 2) * this.#canvas.height;
      const width = wall.size.x * this.#canvas.width;
      const height = wall.size.y * this.#canvas.height;

      this.#context.save();
      this.#context.fillStyle = "rgba(143, 190, 201, 0.18)";
      this.#context.strokeStyle = "rgba(220, 247, 255, 0.18)";
      this.#context.lineWidth = 2;
      this.#context.beginPath();
      this.#context.roundRect(x, y, width, height, 16);
      this.#context.fill();
      this.#context.stroke();
      this.#context.restore();
    }
  }

  #drawHazards(snapshot: GameSnapshot): void {
    for (const hazard of snapshot.hazards) {
      const x = (hazard.position.x - hazard.size.x / 2) * this.#canvas.width;
      const y = (hazard.position.y - hazard.size.y / 2) * this.#canvas.height;
      const width = hazard.size.x * this.#canvas.width;
      const height = hazard.size.y * this.#canvas.height;

      this.#context.save();
      this.#context.fillStyle = "rgba(255, 0, 0, 0.18)";
      this.#context.strokeStyle = "rgba(255, 140, 140, 0.55)";
      this.#context.lineWidth = 2;
      this.#context.beginPath();
      this.#context.roundRect(x, y, width, height, 14);
      this.#context.fill();
      this.#context.stroke();
      this.#context.fillStyle = "rgba(255, 180, 180, 0.8)";
      this.#context.font = "600 13px Avenir Next";
      this.#context.fillText("ZAP", x + 10, y + 20);
      this.#context.restore();
    }
  }

  #drawTrails(snapshot: GameSnapshot): void {
    for (const object of snapshot.objects) {
      const velocity = Math.hypot(object.velocity.x, object.velocity.y);
      if (velocity < 0.001) {
        continue;
      }

      const x = object.position.x * this.#canvas.width;
      const y = object.position.y * this.#canvas.height;
      const trailX = x - object.velocity.x * 2600;
      const trailY = y - object.velocity.y * 2600;
      const gradient = this.#context.createLinearGradient(x, y, trailX, trailY);
      gradient.addColorStop(0, "rgba(220, 247, 255, 0.32)");
      gradient.addColorStop(1, "rgba(220, 247, 255, 0)");

      this.#context.save();
      this.#context.strokeStyle = gradient;
      this.#context.lineWidth = object.radius * 0.8;
      this.#context.lineCap = "round";
      this.#context.beginPath();
      this.#context.moveTo(x, y);
      this.#context.lineTo(trailX, trailY);
      this.#context.stroke();
      this.#context.restore();
    }
  }

  #drawObjects(snapshot: GameSnapshot, settings: RuntimeSettings): void {
    for (const object of snapshot.objects) {
      const x = object.position.x * this.#canvas.width;
      const y = object.position.y * this.#canvas.height;
      const glowRadius = object.radius + (object.isSelected ? 30 : 14) + object.liftCharge * 22;
      const isCueObject = snapshot.cueObjectId === object.id;
      const shouldShowLabel = object.id === snapshot.hoverObjectId || object.id === snapshot.activeObjectId;

      this.#context.save();
      this.#context.fillStyle = object.color;
      this.#context.shadowColor = object.isPlaced ? "#79f0d3" : object.color;
      this.#context.shadowBlur = glowRadius;
      this.#context.beginPath();
      this.#context.arc(x, y, object.radius, 0, Math.PI * 2);
      this.#context.fill();
      if (object.isSelected && !object.isPlaced) {
        this.#context.strokeStyle = "rgba(220, 247, 255, 0.5)";
        this.#context.lineWidth = 2;
        this.#context.beginPath();
        this.#context.arc(x, y, object.radius + 12 + object.liftCharge * 8, 0, Math.PI * 2);
        this.#context.stroke();
      }
      if (isCueObject && !object.isPlaced && settings.focusAssist) {
        this.#context.fillStyle = "rgba(220, 247, 255, 0.9)";
        this.#context.font = "600 14px Avenir Next";
        this.#context.fillText("FOCUS", x - 22, y - object.radius - 18);
      }
      if (shouldShowLabel && !object.isPlaced) {
        const text = object.label;
        this.#context.font = "600 14px Avenir Next";
        const textWidth = this.#context.measureText(text).width;
        this.#context.fillStyle = "rgba(6, 17, 24, 0.82)";
        this.#context.fillRect(x - textWidth / 2 - 10, y - object.radius - 38, textWidth + 20, 24);
        this.#context.fillStyle = "#dcf7ff";
        this.#context.fillText(text, x - textWidth / 2, y - object.radius - 21);
      }
      this.#context.restore();
    }
  }

  #drawHand(hand: HandFeatures, isLocked: boolean): void {
    if (!hand.isTracked) {
      return;
    }

    const x = hand.position.x * this.#canvas.width;
    const y = hand.position.y * this.#canvas.height;

    this.#context.save();
    this.#context.strokeStyle = isLocked ? "#ffd47e" : "#dcf7ff";
    this.#context.lineWidth = 2;
    this.#context.beginPath();
    this.#context.arc(x, y, 18 + hand.pinchDistance * 120, 0, Math.PI * 2);
    this.#context.stroke();
    this.#context.globalAlpha = 0.35 + hand.steadiness * 0.4;
    this.#context.beginPath();
    this.#context.arc(x, y, 30 + hand.holdProgress * 44, 0, Math.PI * 2);
    this.#context.stroke();
    this.#context.restore();
  }

  #drawEventFlash(snapshot: GameSnapshot): void {
    let color: string | null = null;
    let alpha = 0;

    if (snapshot.attentionWarningActive) {
      color = "255, 0, 0";
      alpha = 0.26 + Math.abs(Math.sin(performance.now() / 120)) * 0.18;
    } else if (snapshot.event === "success") {
      color = "121, 240, 211";
      alpha = 0.11;
    } else if (snapshot.event === "failure" || snapshot.event === "warning") {
      color = "255, 140, 140";
      alpha = 0.08;
    } else if (snapshot.event === "complete") {
      color = "255, 212, 126";
      alpha = 0.12;
    }

    if (!color) {
      return;
    }

    this.#context.save();
    this.#context.fillStyle = `rgba(${color}, ${alpha})`;
    this.#context.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
    this.#context.restore();
  }

  #drawHud(snapshot: GameSnapshot, hand: HandFeatures, settings: RuntimeSettings): void {
    this.#context.save();
    this.#context.fillStyle = "#dcf7ff";
    this.#context.font = "600 24px Avenir Next";
    this.#context.fillText(`Score ${snapshot.score}`, 32, 44);
    this.#context.fillText(`Level ${snapshot.level}`, 32, 78);
    this.#context.fillText(`Focus ${snapshot.focusStreak}`, 32, 112);
    this.#context.fillText(`Remaining ${snapshot.placementsRemaining}`, 32, 146);

    this.#context.fillStyle = "#8fbec9";
    this.#context.font = "500 20px Avenir Next";
    this.#context.fillText(getStatusLabel(snapshot.event), 32, this.#canvas.height - 28);
    this.#context.fillText(`Grip ${hand.gripState}  Steady ${hand.steadiness.toFixed(2)}  Align ${snapshot.targetAlignment.toFixed(2)}`, 32, this.#canvas.height - 58);
    this.#context.fillText(`Round Time ${snapshot.roundTimeRemaining.toFixed(1)}s`, 32, this.#canvas.height - 88);
    this.#context.fillText(`${settings.focusAssist ? `Focus Zone ${snapshot.attentionLock.toFixed(2)}` : "Free Lift Mode"}  Slow ${settings.slowMode ? "on" : "off"}`, 32, this.#canvas.height - 118);
    this.#context.fillText(
      snapshot.attentionMode === "camera"
        ? `Eyes ${snapshot.attentionWarningActive ? "down" : "up"}  Down Time ${snapshot.attentionDownSeconds.toFixed(1)}s`
        : "Eye focus unavailable in fallback mode",
      32,
      this.#canvas.height - 148
    );

    const meterX = this.#canvas.width - 220;
    const meterY = 34;
    const meterWidth = 164;
    const meterHeight = 12;
    this.#context.fillStyle = "rgba(220, 247, 255, 0.12)";
    this.#context.fillRect(meterX, meterY, meterWidth, meterHeight);
    this.#context.fillStyle = "#79f0d3";
    this.#context.fillRect(meterX, meterY, meterWidth * snapshot.roundProgress, meterHeight);
    this.#context.fillStyle = "#dcf7ff";
    this.#context.fillText("Round", meterX - 72, meterY + 12);

    const focusX = this.#canvas.width - 220;
    const focusY = 68;
    this.#context.fillStyle = "rgba(220, 247, 255, 0.12)";
    this.#context.fillRect(focusX, focusY, meterWidth, meterHeight);
    this.#context.fillStyle = snapshot.focusMeter > 40 ? "#ffd47e" : "#ff8c8c";
    this.#context.fillRect(focusX, focusY, meterWidth * (snapshot.focusMeter / 100), meterHeight);
    this.#context.fillStyle = "#dcf7ff";
    this.#context.fillText("Focus", focusX - 68, focusY + 12);

    if (snapshot.calmWindowRemaining > 0) {
      this.#context.fillStyle = "rgba(220, 247, 255, 0.8)";
      this.#context.font = "600 18px Avenir Next";
      this.#context.fillText(`Reset ${snapshot.calmWindowRemaining.toFixed(1)}s`, this.#canvas.width - 214, 112);
    }
    if (settings.visualOnly) {
      this.#context.fillStyle = "rgba(220, 247, 255, 0.8)";
      this.#context.font = "600 18px Avenir Next";
      this.#context.fillText("Visual-only mode", this.#canvas.width - 220, this.#canvas.height - 28);
    }
    this.#context.restore();
  }
}
