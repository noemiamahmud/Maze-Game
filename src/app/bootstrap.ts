import { createOscBridge } from "../bridge/oscBridge";
import { defaultRuntimeSettings, gameConfig } from "../config/gameConfig";
import { createInitialObjects, createInitialTargets } from "../game/spawn";
import { TelekinesisGame } from "../game/telekinesisGame";
import { CanvasRenderer } from "../render/canvasRenderer";
import { TrackingPreviewRenderer } from "../render/trackingPreviewRenderer";
import { emptyHandFeatures, extractHandFeatures } from "../tracking/featureExtraction";
import type { HandTracker } from "../tracking/handTracker";
import { MediaPipeHandTracker } from "../tracking/mediaPipeHandTracker";
import { PointerHandTracker } from "../tracking/pointerHandTracker";
import { HandFeatureSmoother } from "../tracking/smoothing";
import type { RuntimeSettings } from "../types";

const buildShell = (): {
  canvas: HTMLCanvasElement;
  previewCanvas: HTMLCanvasElement;
  video: HTMLVideoElement;
  status: HTMLDivElement;
  statValues: Record<string, HTMLElement>;
} => {
  const root = document.querySelector<HTMLDivElement>("#app");
  if (!root) {
    throw new Error("Missing app root.");
  }

  root.innerHTML = `
    <div class="shell">
      <aside class="panel">
        <div class="eyebrow">Neurointeractive Prototype</div>
        <h1>Telekinesis Training Loop</h1>
        <p>Use a camera-tracked hand or pointer fallback to lift a floating orb and settle it into the target field.</p>
        <ul>
          <li>Pinch or mouse press to acquire an object</li>
          <li>Guide it with smooth motion rather than direct dragging</li>
          <li>Release over the target to score a focused placement</li>
        </ul>
        <div class="stat-grid">
          <div class="stat-card"><span>Input Source</span><strong data-stat="source">booting</strong></div>
          <div class="stat-card"><span>Grip</span><strong data-stat="grip">open</strong></div>
          <div class="stat-card"><span>Pinch</span><strong data-stat="pinch">0.00</strong></div>
          <div class="stat-card"><span>Velocity</span><strong data-stat="velocity">0.00</strong></div>
          <div class="stat-card"><span>Bridge</span><strong data-stat="bridge">booting</strong></div>
        </div>
        <div class="control-stack">
          <label class="control-row">Input Sensitivity <input data-setting="inputSensitivity" type="range" min="0.6" max="1.8" step="0.05" value="1" /></label>
          <label class="control-row">Pinch Threshold <input data-setting="pinchThreshold" type="range" min="0.03" max="0.12" step="0.005" value="0.06" /></label>
          <label class="control-row">Target Scale <input data-setting="targetScale" type="range" min="0.8" max="1.8" step="0.1" value="1" /></label>
          <label class="control-row">Focus Zone <input data-setting="focusZoneRadius" type="range" min="0.08" max="0.22" step="0.01" value="0.14" /></label>
          <label class="toggle-row"><input data-setting="slowMode" type="checkbox" /> Slow Mode</label>
          <label class="toggle-row"><input data-setting="visualOnly" type="checkbox" /> Visual Only</label>
          <label class="toggle-row"><input data-setting="focusAssist" type="checkbox" checked /> Focus Assist</label>
          <div class="button-row">
            <button data-action="recalibrate" type="button">Recalibrate</button>
            <button data-action="reset" type="button">Reset Round</button>
          </div>
        </div>
      </aside>
      <main class="stage">
        <video playsinline muted style="display:none"></video>
        <canvas></canvas>
        <div class="preview-shell">
          <canvas class="preview-canvas"></canvas>
        </div>
        <div class="status">Initializing tracking...</div>
      </main>
    </div>
  `;

  const canvas = root.querySelector<HTMLCanvasElement>("canvas");
  const previewCanvas = root.querySelector<HTMLCanvasElement>(".preview-canvas");
  const video = root.querySelector<HTMLVideoElement>("video");
  const status = root.querySelector<HTMLDivElement>(".status");

  if (!canvas || !previewCanvas || !video || !status) {
    throw new Error("UI bootstrap failed.");
  }

  const statValues = {
    source: root.querySelector<HTMLElement>("[data-stat=source]"),
    grip: root.querySelector<HTMLElement>("[data-stat=grip]"),
    pinch: root.querySelector<HTMLElement>("[data-stat=pinch]"),
    velocity: root.querySelector<HTMLElement>("[data-stat=velocity]"),
    bridge: root.querySelector<HTMLElement>("[data-stat=bridge]")
  };

  if (Object.values(statValues).some((entry) => !entry)) {
    throw new Error("Missing stat UI nodes.");
  }

  return {
    canvas,
    previewCanvas,
    video,
    status,
    statValues: statValues as Record<string, HTMLElement>
  };
};

const createTracker = async (video: HTMLVideoElement): Promise<{ tracker: HandTracker; source: string }> => {
  try {
    const tracker = new MediaPipeHandTracker();
    await tracker.init(video);
    return { tracker, source: "MediaPipe" };
  } catch (error) {
    console.warn("Falling back to pointer tracker", error);
    const tracker = new PointerHandTracker();
    await tracker.init(video);
    return { tracker, source: "Pointer" };
  }
};

export const bootstrap = async (): Promise<void> => {
  const { canvas, previewCanvas, video, status, statValues } = buildShell();
  const renderer = new CanvasRenderer(canvas);
  const previewRenderer = new TrackingPreviewRenderer(previewCanvas);
  const trackerSetup = await createTracker(video);
  const tracker = trackerSetup.tracker;
  const smoother = new HandFeatureSmoother();
  const game = new TelekinesisGame(createInitialObjects(), createInitialTargets());
  const oscBridge = createOscBridge();
  const settings: RuntimeSettings = { ...defaultRuntimeSettings };

  let lastTimestamp = performance.now();
  let lastPosition: { x: number; y: number } | null = null;
  let previousGrip = "open";

  game.setSettings(settings);

  const readSettings = (): void => {
    const root = document.querySelector("#app");
    if (!root) {
      return;
    }

    const getInput = (name: keyof RuntimeSettings): HTMLInputElement | null =>
      root.querySelector<HTMLInputElement>(`[data-setting="${name}"]`);

    settings.inputSensitivity = Number(getInput("inputSensitivity")?.value ?? settings.inputSensitivity);
    settings.pinchThreshold = Number(getInput("pinchThreshold")?.value ?? settings.pinchThreshold);
    settings.targetScale = Number(getInput("targetScale")?.value ?? settings.targetScale);
    settings.focusZoneRadius = Number(getInput("focusZoneRadius")?.value ?? settings.focusZoneRadius);
    settings.slowMode = Boolean(getInput("slowMode")?.checked);
    settings.visualOnly = Boolean(getInput("visualOnly")?.checked);
    settings.focusAssist = Boolean(getInput("focusAssist")?.checked);
    game.setSettings(settings);
  };

  document.querySelectorAll<HTMLInputElement>("[data-setting]").forEach((input) => {
    input.addEventListener("input", readSettings);
    input.addEventListener("change", readSettings);
  });

  document.querySelector<HTMLButtonElement>("[data-action=recalibrate]")?.addEventListener("click", () => {
    smoother.reset();
    lastPosition = null;
    previousGrip = "open";
    status.textContent = "Calibration reset. Recenter your hand.";
  });

  document.querySelector<HTMLButtonElement>("[data-action=reset]")?.addEventListener("click", () => {
    game.resetRound();
    game.setSettings(settings);
    status.textContent = "Round reset.";
  });

  status.textContent = `${trackerSetup.source} tracking ready`;

  const frameLoop = async (timestamp: number): Promise<void> => {
    const deltaSeconds = Math.min((timestamp - lastTimestamp) / 1000, 1 / 20) * (settings.slowMode ? 0.68 : 1);
    lastTimestamp = timestamp;

    const trackingFrame = await tracker.getFrame(timestamp);
    const rawHandFrame = trackingFrame.hand;
    const nextHand = rawHandFrame
      ? extractHandFeatures(rawHandFrame, lastPosition, deltaSeconds, settings)
      : emptyHandFeatures();
    if (nextHand.isTracked) {
      if ((previousGrip === "open" || previousGrip === "hover") && nextHand.gripState === "pinch") {
        nextHand.gestureEvent = "acquire";
      } else if ((previousGrip === "pinch" || previousGrip === "closed") && nextHand.gripState === "open") {
        nextHand.gestureEvent = "release";
      } else {
        nextHand.gestureEvent = "hold";
      }
      previousGrip = nextHand.gripState;
    } else {
      nextHand.gestureEvent = "lost";
    }
    const hand = smoother.update(nextHand);
    lastPosition = hand.isTracked ? hand.position : lastPosition;

    const snapshot = game.update(hand, trackingFrame.attention, deltaSeconds);
    renderer.render(snapshot, hand, settings);
    previewRenderer.render(video, rawHandFrame, hand, trackingFrame.attention);
    status.textContent =
      snapshot.event === "tracking_lost"
        ? "Tracking lost. Use pointer fallback or recenter hand."
        : `${trackerSetup.source} control active`;

    statValues.source.textContent = hand.source;
    statValues.grip.textContent = hand.gripState;
    statValues.pinch.textContent = hand.pinchDistance.toFixed(2);
    statValues.velocity.textContent = hand.velocity.toFixed(2);
    statValues.bridge.textContent = oscBridge.getStatus();

    if (!settings.visualOnly) {
      oscBridge.publish({
        hand,
        game: {
          score: snapshot.score,
          focusStreak: snapshot.focusStreak,
          focusMeter: snapshot.focusMeter,
          activeLock: snapshot.activeObjectId !== null,
          targetAlignment: snapshot.targetAlignment,
          roundProgress: snapshot.roundProgress,
          roundTimeRemaining: snapshot.roundTimeRemaining,
          activeSequenceIndex: snapshot.activeSequenceIndex,
          event: snapshot.event
        }
      });
    }

    requestAnimationFrame((nextTimestamp) => {
      void frameLoop(nextTimestamp);
    });
  };

  canvas.width = gameConfig.viewport.width;
  canvas.height = gameConfig.viewport.height;

  requestAnimationFrame((timestamp) => {
    void frameLoop(timestamp);
  });
};
