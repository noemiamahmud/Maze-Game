import type { GameEvent, OscPayload } from "../types";
import { createOscMessages } from "./oscMapping";

export interface OscBridge {
  publish(payload: OscPayload): void;
  getStatus(): string;
}

type BridgeMode = "console" | "websocket";

type BridgeConfig = {
  throttleMs: number;
  websocketUrl: string;
};

const defaultConfig: BridgeConfig = {
  throttleMs: 60,
  websocketUrl: "ws://127.0.0.1:8765"
};

export class ConsoleOscBridge implements OscBridge {
  #lastPublish = 0;
  #previousEvent: GameEvent | null = null;

  publish(payload: OscPayload): void {
    const now = performance.now();
    if (now - this.#lastPublish < defaultConfig.throttleMs) {
      return;
    }

    this.#lastPublish = now;
    console.debug("OSC payload", createOscMessages(payload, this.#previousEvent));
    this.#previousEvent = payload.game.event;
  }

  getStatus(): string {
    return "console";
  }
}

export class WebSocketOscBridge implements OscBridge {
  #config: BridgeConfig;
  #socket: WebSocket | null = null;
  #lastPublish = 0;
  #previousEvent: GameEvent | null = null;
  #status = "connecting";

  constructor(config?: Partial<BridgeConfig>) {
    this.#config = { ...defaultConfig, ...config };
    this.#connect();
  }

  publish(payload: OscPayload): void {
    const now = performance.now();
    if (now - this.#lastPublish < this.#config.throttleMs) {
      return;
    }

    if (!this.#socket || this.#socket.readyState !== WebSocket.OPEN) {
      return;
    }

    this.#lastPublish = now;
    this.#socket.send(
      JSON.stringify({
        type: "osc-bundle",
        payload: {
          messages: createOscMessages(payload, this.#previousEvent)
        }
      })
    );
    this.#previousEvent = payload.game.event;
  }

  getStatus(): string {
    return this.#status;
  }

  #connect(): void {
    this.#socket = new WebSocket(this.#config.websocketUrl);
    this.#socket.addEventListener("open", () => {
      this.#status = "relay connected";
    });
    this.#socket.addEventListener("close", () => {
      this.#status = "relay disconnected";
      window.setTimeout(() => this.#connect(), 1500);
    });
    this.#socket.addEventListener("error", () => {
      this.#status = "relay error";
    });
  }
}

export const createOscBridge = (): OscBridge => {
  const search = new URLSearchParams(window.location.search);
  const mode = (search.get("bridge") as BridgeMode | null) ?? "websocket";
  const websocketUrl = search.get("bridgeUrl") ?? defaultConfig.websocketUrl;

  if (mode === "console") {
    return new ConsoleOscBridge();
  }

  return new WebSocketOscBridge({ websocketUrl });
};
