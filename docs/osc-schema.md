# OSC Schema

TouchDesigner should receive a small, stable set of normalized values:

- `/telekinesis/hand/x` `0..1`
- `/telekinesis/hand/y` `0..1`
- `/telekinesis/hand/pinch` `0..1`
- `/telekinesis/hand/openness` `0..1`
- `/telekinesis/hand/velocity` `0..1`
- `/telekinesis/lock/active` `0|1`
- `/telekinesis/lock/strength` `0..1`
- `/telekinesis/target/alignment` `0..1`
- `/telekinesis/score` integer
- `/telekinesis/focus_streak` integer
- `/telekinesis/focus_meter` `0..100`
- `/telekinesis/round_progress` `0..1`
- `/telekinesis/round_time` seconds remaining
- `/telekinesis/sequence/index` integer
- `/telekinesis/event/success` trigger
- `/telekinesis/event/failure` trigger
- `/telekinesis/event/warning` trigger
- `/telekinesis/event/round_reset` trigger
- `/telekinesis/event/complete` trigger

## Transport

The browser app sends JSON-encoded OSC bundles over WebSocket to a local relay, and the relay forwards UDP OSC to downstream tools:

- browser app -> `ws://127.0.0.1:8765`
- relay -> TouchDesigner UDP OSC `127.0.0.1:7000`
- relay -> VCV Rack UDP OSC `127.0.0.1:7001`

Run the relay with `npm run bridge`.

Relay payload shape:

```json
{
  "type": "osc-bundle",
  "payload": {
    "messages": [
      {
        "address": "/telekinesis/hand/x",
        "args": [0.41],
        "target": "both"
      }
    ]
  }
}
```

Recommended first mappings:

- hand height -> filter cutoff or pitch
- pinch strength -> amplitude or reverb send
- velocity -> modulation depth
- lock active -> sustained gate
- success event -> envelope trigger
- focus streak -> harmonic richness or texture density
