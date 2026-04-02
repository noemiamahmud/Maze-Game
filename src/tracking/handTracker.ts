import type { TrackingFrame } from "../types";

export interface HandTracker {
  init(video: HTMLVideoElement): Promise<void>;
  getFrame(timestamp: number): Promise<TrackingFrame>;
}
