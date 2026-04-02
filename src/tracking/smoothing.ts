import { gameConfig } from "../config/gameConfig";
import type { HandFeatures } from "../types";

const lerp = (from: number, to: number, alpha: number): number => from + (to - from) * alpha;

export class HandFeatureSmoother {
  #last: HandFeatures | null = null;

  reset(): void {
    this.#last = null;
  }

  update(next: HandFeatures): HandFeatures {
    if (!this.#last || !next.isTracked) {
      this.#last = next;
      return next;
    }

    const alpha = gameConfig.tracking.smoothingAlpha;
    const smoothed: HandFeatures = {
      ...next,
      position: {
        x: lerp(this.#last.position.x, next.position.x, alpha),
        y: lerp(this.#last.position.y, next.position.y, alpha)
      },
      openness: lerp(this.#last.openness, next.openness, alpha),
      pinchDistance: lerp(this.#last.pinchDistance, next.pinchDistance, alpha),
      velocity: lerp(this.#last.velocity, next.velocity, alpha),
      depth: lerp(this.#last.depth, next.depth, alpha),
      confidence: lerp(this.#last.confidence, next.confidence, alpha),
      steadiness: lerp(this.#last.steadiness, next.steadiness, alpha),
      holdProgress: lerp(this.#last.holdProgress, next.holdProgress, alpha)
    };

    this.#last = smoothed;
    return smoothed;
  }
}
