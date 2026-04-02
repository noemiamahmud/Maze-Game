import { FaceLandmarker, FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { TrackingFrame } from "../types";
import type { HandTracker } from "./handTracker";

const TASKS_BASE_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm";
const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export class MediaPipeHandTracker implements HandTracker {
  #landmarker: HandLandmarker | null = null;
  #faceLandmarker: FaceLandmarker | null = null;
  #video: HTMLVideoElement | null = null;

  async init(video: HTMLVideoElement): Promise<void> {
    this.#video = video;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }
    });

    video.srcObject = stream;
    await video.play();

    const fileset = await FilesetResolver.forVisionTasks(TASKS_BASE_URL);
    this.#landmarker = await HandLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: HAND_MODEL_URL
      },
      runningMode: "VIDEO",
      numHands: 1
    });

    this.#faceLandmarker = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: FACE_MODEL_URL
      },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: true
    });
  }

  async getFrame(timestamp: number): Promise<TrackingFrame> {
    if (!this.#landmarker || !this.#faceLandmarker || !this.#video) {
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

    const handResults = this.#landmarker.detectForVideo(this.#video, timestamp);
    const faceResults = this.#faceLandmarker.detectForVideo(this.#video, timestamp);
    const faceLandmarks = faceResults.faceLandmarks[0];
    const blendshapes = faceResults.faceBlendshapes[0]?.categories ?? [];
    const leftDown = blendshapes.find((entry) => entry.categoryName === "eyeLookDownLeft")?.score ?? 0;
    const rightDown = blendshapes.find((entry) => entry.categoryName === "eyeLookDownRight")?.score ?? 0;

    const attention = {
      mode: "camera" as const,
      isFaceVisible: Boolean(faceLandmarks),
      isLookingDown: (leftDown + rightDown) / 2 > 0.35,
      eyePoint: faceLandmarks
        ? {
            x: (faceLandmarks[33].x + faceLandmarks[263].x) / 2,
            y: (faceLandmarks[33].y + faceLandmarks[263].y) / 2
          }
        : null
    };

    if (!handResults.landmarks.length) {
      return {
        hand: null,
        attention
      };
    }

    const landmarks = handResults.landmarks[0];
    const handednessCategory = handResults.handedness[0]?.[0];

    return {
      hand: {
        landmarks: landmarks.map((point) => ({ x: point.x, y: point.y, z: point.z })),
        handedness: handednessCategory?.categoryName === "Left" ? "left" : "right",
        confidence: handednessCategory?.score ?? 0.85,
        source: "mediapipe"
      },
      attention
    };
  }
}
