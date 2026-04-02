# Architecture

## Module Responsibilities

- `src/tracking`
  - camera or simulated hand input
  - landmark-to-feature extraction
  - smoothing and tracking-loss handling
- `src/game`
  - object spawning
  - object selection, levitation, release, scoring
  - pacing and future progression rules
- `src/feedback`
  - interaction-state driven labels and color cues
  - future hooks for particles, streaks, and HUD effects
- `src/render`
  - canvas rendering of objects, targets, HUD, and hand attractor
- `src/bridge`
  - normalized outbound payloads for TouchDesigner / OSC
- `src/config`
  - tunable thresholds, physics feel, target sizing, and accessibility values
- `src/types`
  - shared contracts across tracking, gameplay, render, and bridge systems
- `src/app`
  - application bootstrap and frame loop orchestration

## Runtime Flow

1. `HandTracker` returns either landmark-driven or simulated hand samples.
2. `featureExtraction` converts raw input into normalized control features.
3. `Smoother` reduces jitter and tracks velocity over time.
4. `TelekinesisGame` interprets gestures to select, lift, and place objects.
5. `CanvasRenderer` presents world state and clear feedback.
6. `OscBridge` publishes high-value metrics for later TouchDesigner routing.

## Phase Map

- Phase 1
  - architecture
  - folder layout
  - shared contracts
- Phase 2
  - hand tracking adapters
  - feature extraction and smoothing
- Phase 3
  - telekinesis object loop
  - scoring and release logic
- Phase 4
  - progression rules
  - distractors and sequence tasks
- Phase 5
  - particles
  - motion trails
  - stronger HUD language
- Phase 6
  - real OSC transport
  - TouchDesigner mapping patch
- Phase 7
  - visual-focus zone and optional gaze/head inputs
- Phase 8
  - calibration UI
  - accessibility presets
- Phase 9
  - setup and contributor documentation
