import type { AttentionObservation, HandFeatures, RawHandFrame } from "../types";

export class TrackingPreviewRenderer {
  #canvas: HTMLCanvasElement;
  #context: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#canvas.width = 320;
    this.#canvas.height = 220;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Preview canvas context unavailable.");
    }

    this.#context = context;
  }

  render(video: HTMLVideoElement, frame: RawHandFrame | null, hand: HandFeatures, attention: AttentionObservation): void {
    const context = this.#context;
    const width = this.#canvas.width;
    const height = this.#canvas.height;

    context.clearRect(0, 0, width, height);
    this.#drawVideoOrFallback(video, frame);
    this.#drawOverlay(frame, hand, attention);
    this.#drawLabel(frame, hand, attention);
  }

  #drawVideoOrFallback(video: HTMLVideoElement, frame: RawHandFrame | null): void {
    const context = this.#context;
    const width = this.#canvas.width;
    const height = this.#canvas.height;

    if (video.readyState >= 2 && frame?.source === "mediapipe") {
      context.save();
      context.translate(width, 0);
      context.scale(-1, 1);
      context.drawImage(video, 0, 0, width, height);
      context.restore();
      return;
    }

    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "rgba(14, 38, 49, 0.98)");
    gradient.addColorStop(1, "rgba(3, 9, 13, 1)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    context.strokeStyle = "rgba(220, 247, 255, 0.08)";
    context.lineWidth = 1;
    for (let x = 24; x < width; x += 24) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = 24; y < height; y += 24) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
  }

  #drawOverlay(frame: RawHandFrame | null, hand: HandFeatures, attention: AttentionObservation): void {
    const context = this.#context;
    const width = this.#canvas.width;
    const height = this.#canvas.height;

    if (frame?.landmarks?.length) {
      const connections: Array<[number, number]> = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [5, 9], [9, 10], [10, 11], [11, 12],
        [9, 13], [13, 14], [14, 15], [15, 16],
        [13, 17], [17, 18], [18, 19], [19, 20],
        [0, 17]
      ];

      context.save();
      context.strokeStyle = "rgba(121, 240, 211, 0.85)";
      context.lineWidth = 2;
      for (const [from, to] of connections) {
        const a = frame.landmarks[from];
        const b = frame.landmarks[to];
        context.beginPath();
        context.moveTo((1 - a.x) * width, a.y * height);
        context.lineTo((1 - b.x) * width, b.y * height);
        context.stroke();
      }

      for (const landmark of frame.landmarks) {
        context.fillStyle = "rgba(220, 247, 255, 0.95)";
        context.beginPath();
        context.arc((1 - landmark.x) * width, landmark.y * height, 3.2, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }

    if (hand.isTracked) {
      const handX = hand.source === "mediapipe" ? hand.position.x * width : (1 - hand.position.x) * width;
      context.save();
      context.strokeStyle = "rgba(255, 212, 126, 0.9)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(handX, hand.position.y * height, 14 + hand.holdProgress * 16, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }

    if (attention.eyePoint) {
      context.save();
      context.strokeStyle = attention.isLookingDown ? "rgba(255, 140, 140, 0.95)" : "rgba(121, 240, 211, 0.95)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc((1 - attention.eyePoint.x) * width, attention.eyePoint.y * height, 10, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
  }

  #drawLabel(frame: RawHandFrame | null, hand: HandFeatures, attention: AttentionObservation): void {
    const context = this.#context;
    const height = this.#canvas.height;

    context.save();
    context.fillStyle = "rgba(6, 17, 24, 0.72)";
    context.fillRect(10, 10, 132, 46);
    context.fillStyle = "#dcf7ff";
    context.font = "600 14px Avenir Next";
    context.fillText("Tracking View", 20, 29);
    context.fillStyle = "#8fbec9";
    context.font = "500 12px Avenir Next";
    context.fillText(frame?.source === "mediapipe" ? "Camera + landmarks" : "Fallback hand map", 20, 46);

    if (attention.mode === "camera") {
      context.fillStyle = attention.isLookingDown ? "#ff8c8c" : "#79f0d3";
      context.font = "600 12px Avenir Next";
      context.fillText(attention.isLookingDown ? "Eyes down" : "Eyes up", 220, 29);
    }

    if (!hand.isTracked) {
      context.fillStyle = "rgba(6, 17, 24, 0.72)";
      context.fillRect(12, height - 42, 170, 26);
      context.fillStyle = "#ff8c8c";
      context.font = "600 12px Avenir Next";
      context.fillText("No hand currently tracked", 22, height - 24);
    }

    context.restore();
  }
}
