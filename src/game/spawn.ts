import type { HazardZone, TargetZone, TelekinesisObject, WallObstacle } from "../types";

const palette = ["#ffd47e", "#ff9db4", "#6aa5ff", "#79f0d3", "#ffb36b", "#c09dff", "#9bf3b0"];

export const createInitialTargets = (): TargetZone[] => createLevelTargets();

export const createInitialObjects = (): TelekinesisObject[] => createLevelObjects(1);

export const createLevelTargets = (): TargetZone[] => [
  {
    id: "target-a",
    position: { x: 0.88, y: 0.5 },
    radius: 58,
    color: "#79f0d3"
  }
];

export const createLevelObjects = (level: number): TelekinesisObject[] => {
  const objectCount = level % 2 === 0 ? 2 : 1;
  const objects: TelekinesisObject[] = [];

  for (let index = 0; index < objectCount; index += 1) {
    objects.push({
      id: `orb-${level}-${index + 1}`,
      label: `Object ${String(index + 1).padStart(2, "0")}`,
      position: {
        x: 0.15 + index * 0.1,
        y: 0.38 + index * 0.16
      },
      velocity: { x: 0, y: 0 },
      radius: 26 - index * 2,
      color: palette[index % palette.length],
      targetId: "target-a",
      isSelected: false,
      isPlaced: false,
      role: "focus",
      sequenceIndex: index,
      liftCharge: 0,
      wobblePhase: index * 0.6
    });
  }

  return objects;
};

export const createLevelWalls = (level: number): WallObstacle[] => {
  const walls: WallObstacle[] = [
    {
      id: `wall-${level}-a`,
      position: { x: 0.39, y: 0.32 },
      size: { x: 0.04, y: 0.42 }
    }
  ];

  if (level >= 2) {
    walls.push({
      id: `wall-${level}-b`,
      position: { x: 0.56, y: 0.66 },
      size: { x: 0.04, y: 0.46 }
    });
    walls.push({
      id: `wall-${level}-c`,
      position: { x: 0.67, y: 0.28 },
      size: { x: 0.18, y: 0.04 }
    });
  }

  if (level >= 3) {
    walls.push({
      id: `wall-${level}-d`,
      position: { x: 0.73, y: 0.74 },
      size: { x: 0.2, y: 0.04 }
    });
  }

  if (level >= 4) {
    walls.push({
      id: `wall-${level}-e`,
      position: { x: 0.5, y: 0.5 },
      size: { x: 0.12, y: 0.04 }
    });
  }

  return walls;
};

export const createLevelHazards = (level: number): HazardZone[] => {
  if (level < 3) {
    return [];
  }

  const hazards: HazardZone[] = [
    {
      id: `hazard-${level}-a`,
      position: { x: 0.46, y: 0.76 },
      size: { x: 0.16, y: 0.06 }
    }
  ];

  if (level >= 4) {
    hazards.push({
      id: `hazard-${level}-b`,
      position: { x: 0.73, y: 0.48 },
      size: { x: 0.06, y: 0.2 }
    });
  }

  return hazards;
};
