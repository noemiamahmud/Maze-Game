import type { TrackingFrame } from "../types";
import type { HandTracker } from "./handTracker";

export class PointerHandTracker implements HandTracker {
  #pointer = { x: 0.5, y: 0.5, down: false };
  #ready = false;

  async init(video: HTMLVideoElement): Promise<void> {
    const target = video.parentElement ?? document.body;

    target.addEventListener("pointermove", (event) => {
      const rect = target.getBoundingClientRect();
      this.#pointer.x = (event.clientX - rect.left) / rect.width;
      this.#pointer.y = (event.clientY - rect.top) / rect.height;
    });
    target.addEventListener("pointerdown", () => {
      this.#pointer.down = true;
    });
    target.addEventListener("pointerup", () => {
      this.#pointer.down = false;
    });

    this.#ready = true;
  }

  async getFrame(): Promise<TrackingFrame> {
    if (!this.#ready) {
      return {
        hand: null,
        attention: {
          mode: "unavailable",
          isFaceVisible: false,
          isLookingDown: false,
          eyePoint: null
        }
      };
    }

    const pinchOffset = this.#pointer.down ? 0.01 : 0.09;
    const x = this.#pointer.x;
    const y = this.#pointer.y;

    return {
      hand: {
        handedness: "right",
        confidence: 0.9,
        source: "pointer",
        landmarks: [
          { x, y: y + 0.1, z: 0 },
          { x: x - 0.05, y: y + 0.04, z: 0 },
          { x: x - 0.03, y: y, z: 0 },
          { x: x - 0.02, y, z: 0 },
          { x: x - pinchOffset, y, z: 0 },
          { x: x + 0.02, y: y + 0.03, z: 0 },
          { x: x + 0.04, y, z: 0 },
          { x: x + 0.05, y: y - 0.04, z: 0 },
          { x: x + pinchOffset, y: y - 0.07, z: 0 },
          { x: x + 0.01, y: y + 0.03, z: 0 },
          { x: x + 0.03, y, z: 0 },
          { x: x + 0.05, y: y - 0.05, z: 0 },
          { x: x + 0.06, y: y - 0.1, z: 0 },
          { x: x - 0.01, y: y + 0.03, z: 0 },
          { x, y, z: 0 },
          { x: x + 0.01, y: y - 0.04, z: 0 },
          { x: x + 0.02, y: y - 0.08, z: 0 },
          { x: x - 0.03, y: y + 0.04, z: 0 },
          { x: x - 0.02, y: y + 0.01, z: 0 },
          { x: x - 0.01, y: y - 0.03, z: 0 },
          { x: x, y: y - 0.05, z: 0 }
        ]
      },
      attention: {
        mode: "unavailable",
        isFaceVisible: false,
        isLookingDown: false,
        eyePoint: null
      }
    };
  }
}
