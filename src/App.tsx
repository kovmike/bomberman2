import { useEffect } from "react";
import { useUnit } from "effector-react";
import "./styles.css";
import {
  game,
  $winFlag,
  $loseFlag,
  movePlayer,
  bombTimer,
  bangTimer,
  moveMonster,
  playerAPI,
} from "./model";

const CELL_CLASS: Record<string, string> = {
  " ": "cell cell-floor",
  "█": "cell cell-wall",
  "□": "cell cell-box",
  P: "cell cell-player",
  "☻": "cell cell-monster",
  "*": "cell cell-bomb",
  "+": "cell cell-flame",
};

export default function App() {
  const [pG, winFlag, loseFlag] = useUnit([game, $winFlag, $loseFlag]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      switch (event.key.toLowerCase()) {
        case "a":
          movePlayer({ x: -1, y: 0 });
          break;
        case "w":
          movePlayer({ y: -1, x: 0 });
          break;
        case "s":
          movePlayer({ y: 1, x: 0 });
          break;
        case "d":
          movePlayer({ x: 1, y: 0 });
          break;
        case " ":
          event.preventDefault();
          playerAPI.setBomb();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKey);
    const interval = window.setInterval(() => {
      moveMonster();
      bombTimer();
      bangTimer();
    }, 400);

    return () => {
      window.removeEventListener("keydown", handleKey);
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div className="App">
      <header className="App-header">
        <h1>Bomberman</h1>
        <p>Controls — WASD, bomb — SPACE</p>
        {winFlag && <div className="status status-win">You win!</div>}
        {loseFlag && <div className="status status-lose">You DIED!</div>}
      </header>
      <div className="board-wrap">
        <div className="board" role="grid">
          {pG.map((row, y) => (
            <div className="row" role="row" key={y}>
              {row.map((cell, x) => (
                <div
                  className={CELL_CLASS[cell] ?? "cell cell-floor"}
                  role="gridcell"
                  key={x}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
