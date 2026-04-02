import type { GameEvent, OscPayload } from "../types";

export type OscAtom = number | string;

export type OscMessage = {
  address: string;
  args: OscAtom[];
  target: "touchdesigner" | "vcv" | "both";
};

const eventAddressMap: Record<GameEvent, string | null> = {
  idle: null,
  tracking_lost: "/telekinesis/event/tracking_lost",
  hovering: "/telekinesis/event/hovering",
  locked: "/telekinesis/event/locked",
  success: "/telekinesis/event/success",
  failure: "/telekinesis/event/failure",
  warning: "/telekinesis/event/warning",
  round_reset: "/telekinesis/event/round_reset",
  complete: "/telekinesis/event/complete"
};

export const createOscMessages = (payload: OscPayload, previousEvent: GameEvent | null): OscMessage[] => {
  const messages: OscMessage[] = [
    { address: "/telekinesis/hand/x", args: [payload.hand.position.x], target: "both" },
    { address: "/telekinesis/hand/y", args: [payload.hand.position.y], target: "both" },
    { address: "/telekinesis/hand/pinch", args: [payload.hand.pinchDistance], target: "both" },
    { address: "/telekinesis/hand/openness", args: [payload.hand.openness], target: "both" },
    { address: "/telekinesis/hand/velocity", args: [payload.hand.velocity], target: "both" },
    { address: "/telekinesis/hand/steadiness", args: [payload.hand.steadiness], target: "both" },
    { address: "/telekinesis/hand/depth", args: [payload.hand.depth], target: "touchdesigner" },
    { address: "/telekinesis/lock/active", args: [payload.game.activeLock ? 1 : 0], target: "both" },
    { address: "/telekinesis/lock/strength", args: [payload.game.targetAlignment], target: "both" },
    { address: "/telekinesis/target/alignment", args: [payload.game.targetAlignment], target: "both" },
    { address: "/telekinesis/score", args: [payload.game.score], target: "touchdesigner" },
    { address: "/telekinesis/focus_streak", args: [payload.game.focusStreak], target: "both" },
    { address: "/telekinesis/focus_meter", args: [payload.game.focusMeter], target: "both" },
    { address: "/telekinesis/round_progress", args: [payload.game.roundProgress], target: "touchdesigner" },
    { address: "/telekinesis/round_time", args: [payload.game.roundTimeRemaining], target: "touchdesigner" },
    { address: "/telekinesis/sequence/index", args: [payload.game.activeSequenceIndex], target: "touchdesigner" }
  ];

  const eventAddress = previousEvent !== payload.game.event ? eventAddressMap[payload.game.event] : null;
  if (eventAddress) {
    messages.push({ address: eventAddress, args: [1], target: "both" });
    messages.push({ address: "/telekinesis/event/name", args: [payload.game.event], target: "touchdesigner" });
  }

  return messages;
};
