export type Team = 'left' | 'right';

export interface Entity {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  team: Team;
  health: number;
  maxHealth: number;
}

export interface Player extends Entity {
  vx: number;
  vy: number;
  isGrounded: boolean;
  gold: number;
  powerUpLevel: number;
  lastAttackTime: number;
}

export interface Minion extends Entity {
  speed: number;
  damage: number;
  type: 'basic' | 'fast' | 'tank';
}

export interface Tower extends Entity {
  range: number;
  damage: number;
  fireRate: number;
  lastFireTime: number;
}

export interface Base extends Entity {
  spawnTimer: number;
}

export interface PuzzleArea {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  active: boolean;
  type: 'math' | 'sequence' | 'speed';
  team: Team;
}

export interface GameState {
  players: Player[];
  minions: Minion[];
  towers: Tower[];
  bases: Base[];
  puzzles: PuzzleArea[];
  gold: { left: number; right: number };
  winner: Team | null;
  isPaused: boolean;
}
