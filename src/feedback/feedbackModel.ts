import type { GameEvent } from "../types";

export const getStatusLabel = (event: GameEvent): string => {
  switch (event) {
    case "tracking_lost":
      return "Tracking lost. Recenter your hand or use pointer mode.";
    case "hovering":
      return "Hovering object. Pinch to lift it.";
    case "locked":
      return "Telekinetic lock engaged. Keep the motion steady.";
    case "success":
      return "Placement stabilized.";
    case "failure":
      return "Release missed the target. Reacquire and settle the orb.";
    case "warning":
      return "Focus assist requires the object to align with the current attention zone.";
    case "round_reset":
      return "Take the reset beat. The next cue will appear shortly.";
    case "complete":
      return "Round complete. Controlled attention sustained.";
    default:
      return "Guide the orb with a pinch or pointer press.";
  }
};
