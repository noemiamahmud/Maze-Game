# Developer Notes

## Primary Tuning Surfaces

### Gesture thresholds

Edit [src/config/gameConfig.ts](/Users/noemiamahmud/Motion-Tracker/src/config/gameConfig.ts):

- `tracking.pinchThreshold`
- `tracking.closedThreshold`
- `tracking.smoothingAlpha`
- `tracking.reacquireGraceSeconds`
- `defaultRuntimeSettings`

The in-app sliders change runtime values, but these files define the defaults.

### Object physics feel

Edit [src/game/telekinesisGame.ts](/Users/noemiamahmud/Motion-Tracker/src/game/telekinesisGame.ts):

- lift spring multiplier inside `#updateObjects`
- damping via `gameConfig.telekinesis.dragDamping`
- release easing and near-target pull inside `#updateObjects`
- wall collision handling in `#resolveWallCollisions`

If carry motion feels too twitchy, reduce acceleration before touching smoothing.

### Level difficulty

Edit [src/game/spawn.ts](/Users/noemiamahmud/Motion-Tracker/src/game/spawn.ts):

- `createLevelObjects`
- `createLevelWalls`
- `createLevelHazards`
- target placement in `createLevelTargets`

This file is the main source of level geometry and pacing.

### Attention behavior

Edit:

- [src/tracking/mediaPipeHandTracker.ts](/Users/noemiamahmud/Motion-Tracker/src/tracking/mediaPipeHandTracker.ts)
- [src/game/telekinesisGame.ts](/Users/noemiamahmud/Motion-Tracker/src/game/telekinesisGame.ts)

Key points:

- MediaPipe face blendshape threshold for looking down
- seconds before warning activates
- warning reset behavior
- optional focus-assist gating

### Visual feedback

Edit [src/render/canvasRenderer.ts](/Users/noemiamahmud/Motion-Tracker/src/render/canvasRenderer.ts):

- overlay intensity
- target glow
- hazard rendering
- HUD text
- attention warning flash

### Corner live video

Edit [src/render/trackingPreviewRenderer.ts](/Users/noemiamahmud/Motion-Tracker/src/render/trackingPreviewRenderer.ts):

- preview size
- hand overlay style
- eye indicator
- preview labels

## OSC / Audio Mapping

Edit [src/bridge/oscMapping.ts](/Users/noemiamahmud/Motion-Tracker/src/bridge/oscMapping.ts).

This is where gameplay variables are translated into outbound OSC messages.

Useful mappings already exposed:

- hand position
- pinch/open state
- velocity / steadiness
- lock active
- target alignment
- score / focus streak / focus meter
- round progress / time
- event triggers

Recommended audio concepts:

- hand height -> pitch or filter cutoff
- pinch strength -> amplitude
- steadiness -> modulation smoothness
- success events -> trigger envelopes
- focus meter -> texture density

Keep the sound reinforcing and readable. Avoid chaotic mappings.

## TouchDesigner Role

TouchDesigner is the preferred live bridge layer because it is better suited than the browser app for:

- routing OSC to multiple downstream tools
- visual debugging of control streams
- remapping signals without code changes
- integrating visuals, timing, and audio control

## VCV Rack Role

VCV Rack should be treated as the downstream audio engine. This project does not directly depend on a specific Rack patch; the relay and OSC schema are designed so mappings can be changed outside the gameplay code.

## Lost Tracking Behavior

The system currently handles tracking loss by:

- keeping a grace period before failure
- surfacing a clear warning in the HUD
- falling back to pointer mode when full camera tracking is unavailable

If you make tracking stricter, keep the UX forgiving.

## Future Expansion

Reasonable next steps:

- richer particle/audio reward feedback
- real gaze estimation or head-orientation fallback module
- session logging / analytics
- more nuanced maze generation
- multiple target types
- adaptive difficulty
- more explicit therapeutic-style round structures

Keep new systems modular. The current codebase is organized so tracking, gameplay, rendering, and bridge logic can evolve independently.
