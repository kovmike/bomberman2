import type { Cell, Monster } from "./types";

export const playGround = (n: number, m: number): string[][] => {
  return new Array(m).fill(" ").map((_row, index) => {
    if (index === 0 || index === m - 1) return new Array(n).fill("█");
    return new Array(n).fill(" ").map((_item, index) => {
      if (index === 0 || index === n - 1) return "█";
      return _item;
    });
  });
};

export const barrierGenerator = (
  count: number,
  maxX: number,
  maxY: number
): Cell[] => {
  return new Array(count).fill("").map(() => ({
    x: ~~(Math.random() * maxX) + 1,
    y: ~~(Math.random() * maxY) + 1,
  }));
};

export const monsters = (count: number, x: number, y: number): Monster[] => {
  return new Array(count).fill(" ").map(() => ({
    x: ~~(Math.random() * (x - 2)) + 1,
    y: ~~(Math.random() * (y - 2)) + 1,
    active: true,
  }));
};
