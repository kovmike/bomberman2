import {
  createStore,
  createEvent,
  combine,
  sample,
  createApi,
  split,
} from "effector";
import { playGround, monsters, barrierGenerator } from "./generators";
import type { Bang, Bomb, Cell, Monster, Player, Vec } from "./types";

const DIMENSION = { x: 85, y: 15 };

const $emptyPG = createStore<string[][]>(playGround(DIMENSION.x, DIMENSION.y));
const $player = createStore<Player>({ active: true, x: 1, y: 1 });
const $bangStack = createStore<Bang[]>([]);
const $monsters = createStore<Monster[]>(
  monsters(8, DIMENSION.x, DIMENSION.y)
);
const $bombStack = createStore<Bomb[]>([]);
const $boxStack = createStore<Cell[]>(
  barrierGenerator(20, DIMENSION.x - 2, DIMENSION.y - 2)
);
const $wallStack = createStore<Cell[]>(
  barrierGenerator(15, DIMENSION.x - 2, DIMENSION.y - 2)
);
const $winFlag = createStore(false);
const $loseFlag = createStore(false);

const movePlayer = createEvent<Vec>();
const positionChanged = createEvent<Vec>();
const bombAddedToStack = createEvent<Bomb>();
const bombExploded = createEvent<Bomb[]>();
const bombTimerTick = createEvent();
const bombTimer = createEvent();
const bangTimer = createEvent();
const showBang = createEvent<Bomb[]>();
const bangTimerTick = createEvent();
const bangDump = createEvent();
const moveMonster = createEvent();
const newMonsterStack = createEvent<Monster[]>();
const monsterKilled = createEvent<Cell[]>();
const youWin = createEvent();
const youLose = createEvent();
const boxDestroyed = createEvent<Cell[]>();
const playerDead = createEvent();

const playerAPI = createApi($player, {
  moveLeft: (pos: Player, _: Vec): Player =>
    pos.x - 1 >= 1 ? { ...pos, x: pos.x - 1 } : pos,
  moveRight: (pos: Player, _: Vec): Player =>
    pos.x + 1 <= DIMENSION.x - 2 ? { ...pos, x: pos.x + 1 } : pos,
  moveUp: (pos: Player, _: Vec): Player =>
    pos.y - 1 >= 1 ? { ...pos, y: pos.y - 1 } : pos,
  moveDown: (pos: Player, _: Vec): Player =>
    pos.y + 1 <= DIMENSION.y - 2 ? { ...pos, y: pos.y + 1 } : pos,
  setBomb: (pos: Player): Player => pos,
});

$monsters
  .on(monsterKilled, (stack, victims) =>
    stack.filter(
      (monster) => !victims.some((v) => v.x === monster.x && v.y === monster.y)
    )
  )
  .on(newMonsterStack, (_, newStack) => newStack);

$bombStack
  .on(bombTimerTick, (stack) =>
    stack.map((bomb) => ({ ...bomb, timer: bomb.timer + 1 }))
  )
  .on(bombAddedToStack, (stack, newBomb) => [...stack, newBomb])
  .on(bombExploded, (stack) => stack.filter((bomb) => bomb.timer < 6));

$bangStack
  .on(showBang, (stack, [bang]) => [
    ...stack,
    { timer: 0, x: bang.x, y: bang.y },
  ])
  .on(bangTimerTick, (stack) =>
    stack.map((bang) => ({ ...bang, timer: bang.timer + 1 }))
  )
  .on(bangDump, (stack) => stack.filter((bang) => bang.timer < 4));

$boxStack.on(boxDestroyed, (stack, delBoxes) =>
  stack.filter((box) => !delBoxes.some((v) => v.x === box.x && v.y === box.y))
);
$winFlag.on(youWin, () => true);
$loseFlag.on(youLose, () => true);
$player.on(playerDead, (player) => ({ ...player, active: false }));

// planting a bomb (space) — only when the player is alive
sample({
  source: $player,
  clock: playerAPI.setBomb,
  filter: (player) => player.active,
  fn: (player) => ({ planted: true, x: player.x, y: player.y, timer: 0 }),
  target: bombAddedToStack,
});

// movement of monsters
sample({
  source: { $monsters, $boxStack, $wallStack },
  clock: moveMonster,
  fn: ({ $monsters, $boxStack, $wallStack }) =>
    $monsters.map((monster) => {
      const randAxis: "x" | "y" = Math.round(Math.random()) === 1 ? "x" : "y";

      const checkBarrier = (
        unmovedMonster: Monster,
        axis: "x" | "y",
        delta: number
      ): Monster => {
        const movedMonster: Monster = { ...unmovedMonster };
        movedMonster[axis] = unmovedMonster[axis] + delta;

        if (
          $boxStack.some(
            (box) => box.x === movedMonster.x && box.y === movedMonster.y
          ) ||
          $wallStack.some(
            (wall) => wall.x === movedMonster.x && wall.y === movedMonster.y
          )
        )
          return unmovedMonster;
        return movedMonster;
      };

      if (Math.round(Math.random()) === 1) {
        if (monster[randAxis] + 1 !== DIMENSION[randAxis] - 1) {
          return checkBarrier(monster, randAxis, 1);
        }
        return monster;
      }
      if (monster[randAxis] - 1 > 1) {
        return checkBarrier(monster, randAxis, -1);
      }
      return monster;
    }),
  target: newMonsterStack,
});

// movement of the player, interaction with obstacles
sample({
  source: { $player, $boxStack, $wallStack },
  clock: movePlayer,
  fn: ({ $player, $boxStack, $wallStack }, move: Vec): Vec => {
    if (
      $boxStack.some(
        (box) => box.x === $player.x + move.x && box.y === $player.y + move.y
      ) ||
      $wallStack.some(
        (wall) => wall.x === $player.x + move.x && wall.y === $player.y + move.y
      )
    )
      return { x: 0, y: 0 };
    return { x: move.x, y: move.y };
  },
  target: positionChanged,
});

split({
  source: positionChanged,
  match: {
    left: (pos) => pos.x === -1,
    right: (pos) => pos.x === 1,
    up: (pos) => pos.y === -1,
    down: (pos) => pos.y === 1,
  },
  cases: {
    left: playerAPI.moveLeft,
    right: playerAPI.moveRight,
    up: playerAPI.moveUp,
    down: playerAPI.moveDown,
  },
});

// bomb timer
sample({
  source: $bombStack,
  clock: bombTimer,
  filter: (bombStack) => bombStack.length > 0,
  fn: () => undefined,
  target: bombTimerTick,
});

// bomb explosion
sample({
  source: $bombStack,
  clock: bombTimerTick,
  fn: (bombStack) => bombStack.filter((bomb) => bomb.timer >= 6),
  target: bombExploded,
});

// activating the explosion
sample({
  source: bombExploded,
  filter: (exp) => exp.length !== 0,
  target: showBang,
});

// explosion display timer
sample({
  source: $bangStack,
  clock: bangTimer,
  filter: (bangStack) => bangStack.length > 0,
  fn: () => undefined,
  target: bangTimerTick,
});

// end of explosion display
sample({
  source: $bangStack,
  filter: (bangStack) => bangStack.some((bang) => bang.timer >= 4),
  fn: () => undefined,
  target: bangDump,
});

// win
sample({
  source: $monsters,
  filter: (monsters) => monsters.length === 0,
  fn: () => undefined,
  target: youWin,
});

// lose
sample({
  clock: youLose,
  target: playerDead,
});

// flame cells for the current bangs (stopping at walls)
const getFlameCells = (bangStack: Bang[], wallStack: Cell[]): Cell[] => {
  const flames: Cell[] = [];
  for (const bang of bangStack) {
    let wallBarrierUp = false;
    let wallBarrierDown = false;
    let wallBarrierRight = false;
    let wallBarrierLeft = false;
    for (let i = 1; i < 4; i++) {
      if (bang.x + i < DIMENSION.x - 1) {
        if (!wallBarrierRight)
          wallBarrierRight = wallStack.some(
            (w) => w.x === bang.x + i && w.y === bang.y
          );
        if (!wallBarrierRight) flames.push({ x: bang.x + i, y: bang.y });
      }
      if (bang.x - i > 0) {
        if (!wallBarrierLeft)
          wallBarrierLeft = wallStack.some(
            (w) => w.x === bang.x - i && w.y === bang.y
          );
        if (!wallBarrierLeft) flames.push({ x: bang.x - i, y: bang.y });
      }
      if (bang.y + i < DIMENSION.y - 1) {
        if (!wallBarrierDown)
          wallBarrierDown = wallStack.some(
            (w) => w.x === bang.x && w.y === bang.y + i
          );
        if (!wallBarrierDown) flames.push({ x: bang.x, y: bang.y + i });
      }
      if (bang.y - i > 0) {
        if (!wallBarrierUp)
          wallBarrierUp = wallStack.some(
            (w) => w.x === bang.x && w.y === bang.y - i
          );
        if (!wallBarrierUp) flames.push({ x: bang.x, y: bang.y - i });
      }
    }
  }
  return flames;
};

// explosion collisions (monsters, boxes, player)
const $explosionCollision = combine(
  {
    player: $player,
    monsters: $monsters,
    boxStack: $boxStack,
    wallStack: $wallStack,
    bangStack: $bangStack,
  },
  ({ player, monsters, boxStack, wallStack, bangStack }) => {
    const flameCells = getFlameCells(bangStack, wallStack);
    const killedMonsters: Cell[] = [];
    const destroyedBoxes: Cell[] = [];
    let playerHit = false;

    for (const cell of flameCells) {
      const monsterHere = monsters.some(
        (m) => m.active && m.x === cell.x && m.y === cell.y
      );
      if (monsterHere) {
        killedMonsters.push(cell);
        continue;
      }
      const boxHere = boxStack.some((b) => b.x === cell.x && b.y === cell.y);
      if (boxHere) {
        destroyedBoxes.push(cell);
        continue;
      }
      if (player.active && player.x === cell.x && player.y === cell.y) {
        playerHit = true;
      }
    }

    return { killedMonsters, destroyedBoxes, playerHit };
  }
);

sample({
  source: $explosionCollision,
  filter: (c) => c.killedMonsters.length > 0,
  fn: (c) => c.killedMonsters,
  target: monsterKilled,
});
sample({
  source: $explosionCollision,
  filter: (c) => c.destroyedBoxes.length > 0,
  fn: (c) => c.destroyedBoxes,
  target: boxDestroyed,
});
sample({
  source: $explosionCollision,
  filter: (c) => c.playerHit,
  fn: () => undefined,
  target: youLose,
});

// monster walked into the player
const $playerCollision = combine(
  { player: $player, monsters: $monsters },
  ({ player, monsters }) =>
    player.active &&
    monsters.some((m) => m.active && m.x === player.x && m.y === player.y)
);

sample({
  source: $playerCollision,
  filter: (hit) => hit,
  fn: () => undefined,
  target: youLose,
});

const game = combine(
  {
    emptyPG: $emptyPG,
    boxStack: $boxStack,
    wallStack: $wallStack,
    player: $player,
    monsters: $monsters,
    bombStack: $bombStack,
    bangStack: $bangStack,
  },
  ({
    emptyPG,
    boxStack,
    wallStack,
    player,
    monsters,
    bombStack,
    bangStack,
  }): string[][] => {
    const pG = emptyPG.map((line) => [...line]);

    boxStack.forEach((box) => (pG[box.y][box.x] = "□"));
    wallStack.forEach((wall) => (pG[wall.y][wall.x] = "█"));

    if (player.active) pG[player.y][player.x] = "P";

    for (const monster of monsters) {
      if (monster.active) pG[monster.y][monster.x] = "☻";
    }

    bombStack.forEach((bomb) => {
      pG[bomb.y][bomb.x] = "*";
    });

    const isWall = (row: number, col: number) => pG[row][col] === "█";

    bangStack.forEach((bang) => {
      let wallBarrierUp = false;
      let wallBarrierDown = false;
      let wallBarrierRight = false;
      let wallBarrierLeft = false;
      for (let i = 1; i < 4; i++) {
        if (bang.x + i < DIMENSION.x - 1) {
          if (!wallBarrierRight) wallBarrierRight = isWall(bang.y, bang.x + i);
          if (!wallBarrierRight && pG[bang.y][bang.x + i] === " ")
            pG[bang.y][bang.x + i] = "+";
        }
        if (bang.x - i > 0) {
          if (!wallBarrierLeft) wallBarrierLeft = isWall(bang.y, bang.x - i);
          if (!wallBarrierLeft && pG[bang.y][bang.x - i] === " ")
            pG[bang.y][bang.x - i] = "+";
        }
        if (bang.y + i < DIMENSION.y - 1) {
          if (!wallBarrierDown) wallBarrierDown = isWall(bang.y + i, bang.x);
          if (!wallBarrierDown && pG[bang.y + i][bang.x] === " ")
            pG[bang.y + i][bang.x] = "+";
        }
        if (bang.y - i > 0) {
          if (!wallBarrierUp) wallBarrierUp = isWall(bang.y - i, bang.x);
          if (!wallBarrierUp && pG[bang.y - i][bang.x] === " ")
            pG[bang.y - i][bang.x] = "+";
        }
      }
    });

    return pG;
  }
);

export {
  game,
  $winFlag,
  $loseFlag,
  movePlayer,
  bombTimer,
  bangTimer,
  moveMonster,
  playerAPI,
};



