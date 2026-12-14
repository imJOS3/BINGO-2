const LETTERS = ["B", "I", "N", "G", "O"];
const ROWS = [0, 1, 2, 3, 4];

const isFree = (letter, row) => letter === "N" && row === 2;

const columnCells = (letter) => ROWS.map((row) => [letter, row]);

const customCells = (pattern) => {
  if (!Array.isArray(pattern)) return [];
  const cells = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      if (pattern[row]?.[col]) cells.push([LETTERS[col], row]);
    }
  }
  return cells;
};

/**
 * Cells required by a win mode (1–9). Mirrors the server's
 * `utils/bingoCard/winPattern.js#patternCells`: an empty or invalid custom
 * pattern (mode 9) falls back to the full card.
 */
export const patternCells = (gameModeId, winPattern) => {
  const mode = Number(gameModeId) || 1;

  if (mode === 9) {
    const cells = customCells(winPattern);
    if (cells.length) return cells;
  }

  switch (mode) {
    case 2:
      return LETTERS.map((letter, i) => [letter, i]);
    case 3:
      return LETTERS.map((letter, i) => [letter, 4 - i]);
    case 4:
      return columnCells("B");
    case 5:
      return columnCells("I");
    case 6:
      return columnCells("N");
    case 7:
      return columnCells("G");
    case 8:
      return columnCells("O");
    default:
      return LETTERS.flatMap(columnCells);
  }
};

const isMarked = (selectedCard, selectedNumbers, letter, row) => {
  if (isFree(letter, row)) return true;
  const number = selectedCard?.numbers?.[letter]?.[row];
  if (number == null) return false;
  return Boolean(selectedNumbers?.[`${letter}-${number}`]);
};

/**
 * Client-side hint: does the card's marks cover the round's figure?
 * The server is the authority and judges against called balls, not marks.
 */
export function checkBingoWin(selectedCard, selectedNumbers, gameModeId, winPattern) {
  if (!selectedCard?.numbers) return false;
  return patternCells(gameModeId, winPattern).every(([letter, row]) =>
    isMarked(selectedCard, selectedNumbers, letter, row)
  );
}

export const GAME_MODE_UI = {
  1: { mode: "full", message: "Llena todo el cartón" },
  2: { mode: "rightDiagonal", message: "Completa la diagonal derecha" },
  3: { mode: "leftDiagonal", message: "Completa la diagonal izquierda" },
  4: { mode: "BsingleColumn", message: "Completa la columna B" },
  5: { mode: "IsingleColumn", message: "Completa la columna I" },
  6: { mode: "NsingleColumn", message: "Completa la columna N" },
  7: { mode: "GsingleColumn", message: "Completa la columna G" },
  8: { mode: "OsingleColumn", message: "Completa la columna O" },
  9: { mode: "custom", message: "Completa el patrón personalizado" },
};
