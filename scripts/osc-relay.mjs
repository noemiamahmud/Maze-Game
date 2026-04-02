import osc from "osc";
import { WebSocketServer } from "ws";

const wsPort = Number(process.env.TELEKINESIS_WS_PORT ?? 8765);
const tdHost = process.env.TOUCHDESIGNER_HOST ?? "127.0.0.1";
const tdPort = Number(process.env.TOUCHDESIGNER_OSC_PORT ?? 7000);
const rackHost = process.env.VCV_RACK_HOST ?? "127.0.0.1";
const rackPort = Number(process.env.VCV_RACK_OSC_PORT ?? 7001);

const touchDesignerPort = new osc.UDPPort({
  localAddress: "127.0.0.1",
  localPort: 0,
  remoteAddress: tdHost,
  remotePort: tdPort
});

const vcvRackPort = new osc.UDPPort({
  localAddress: "127.0.0.1",
  localPort: 0,
  remoteAddress: rackHost,
  remotePort: rackPort
});

touchDesignerPort.on("error", (error) => {
  console.error("TouchDesigner UDP port error", error.message);
});

vcvRackPort.on("error", (error) => {
  console.error("VCV Rack UDP port error", error.message);
});

touchDesignerPort.open();
vcvRackPort.open();

const server = new WebSocketServer({ host: "127.0.0.1", port: wsPort });

const sendBundle = (messages, udpPort) => {
  udpPort.send({
    timeTag: osc.timeTag(0),
    packets: messages.map((message) => ({
      address: message.address,
      args: message.args
    }))
  });
};

server.on("connection", (socket) => {
  socket.send(
    JSON.stringify({
      type: "bridge-status",
      payload: {
        connected: true,
        wsPort,
        touchDesigner: `${tdHost}:${tdPort}`,
        vcvRack: `${rackHost}:${rackPort}`
      }
    })
  );

  socket.on("message", (buffer) => {
    try {
      const message = JSON.parse(buffer.toString());
      if (message.type !== "osc-bundle" || !Array.isArray(message.payload?.messages)) {
        return;
      }

      const messages = message.payload.messages;
      if (messages.length === 0) {
        return;
      }

      const tdMessages = messages.filter((entry) => entry.target === "touchdesigner" || entry.target === "both");
      const rackMessages = messages.filter((entry) => entry.target === "vcv" || entry.target === "both");

      if (tdMessages.length > 0) {
        sendBundle(tdMessages, touchDesignerPort);
      }

      if (rackMessages.length > 0) {
        sendBundle(rackMessages, vcvRackPort);
      }
    } catch (error) {
      console.error("Invalid bridge payload", error);
    }
  });
});

server.on("listening", () => {
  console.log(`Telekinesis bridge listening on ws://127.0.0.1:${wsPort}`);
  console.log(`TouchDesigner OSC target ${tdHost}:${tdPort}`);
  console.log(`VCV Rack OSC target ${rackHost}:${rackPort}`);
});

server.on("error", (error) => {
  console.error("WebSocket relay error", error.message);
});
