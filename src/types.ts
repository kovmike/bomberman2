export interface Vec {
  x: number;
  y: number;
}

export interface Cell {
  x: number;
  y: number;
}

export interface Player {
  active: boolean;
  x: number;
  y: number;
}

export interface Monster {
  x: number;
  y: number;
  active: boolean;
}

export interface Bomb {
  planted: boolean;
  x: number;
  y: number;
  timer: number;
}

export interface Bang {
  timer: number;
  x: number;
  y: number;
}
