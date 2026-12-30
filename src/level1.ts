export const TILE = 32;

/** All positions are in tiles; row 0 is the top of the screen. */
export interface Level {
  width: number;
  height: number;
  /** Row of the top of the ground. */
  groundRow: number;
  spawnCol: number;
  flagCol: number;
  /** [first column, last column]. Gaps between segments are pits. */
  ground: [number, number][];
  /** Floating bricks: [column, row, width]. */
  platforms: [number, number, number][];
  /** Staircases rising to the right: [first column, number of steps]. */
  stairs: [number, number][];
  /** [column, row]. */
  coins: [number, number][];
  /** Fire flowers: [column, row]. */
  flowers: [number, number][];
  /** Starting columns of ground enemies. */
  enemies: number[];
}

export const level1: Level = {
  width: 110,
  height: 14,
  groundRow: 12,
  spawnCol: 2,
  flagCol: 102,
  ground: [
    [0, 21],
    [25, 44],
    [49, 71],
    [75, 109],
  ],
  platforms: [
    [10, 9, 4],
    [15, 6, 3],
    [30, 9, 3],
    [34, 6, 3],
    [53, 9, 4],
    [58, 6, 3],
    [79, 9, 3],
    [83, 7, 3],
  ],
  stairs: [
    [40, 3],
    [62, 3],
    [91, 4],
  ],
  coins: [
    [6, 11], [7, 11], [8, 11],
    [11, 8], [12, 8],
    [15, 5], [16, 5], [17, 5],
    [22, 9], [23, 8], [24, 9],
    [31, 8],
    [34, 5], [35, 5], [36, 5],
    [46, 7], [47, 7],
    [54, 8], [55, 8],
    [58, 5], [59, 5], [60, 5],
    [72, 9], [73, 8], [74, 9],
    [80, 8],
    [83, 6], [84, 6], [85, 6],
    [97, 11], [98, 11], [99, 11],
  ],
  flowers: [[13, 8]],
  enemies: [18, 33, 37, 56, 68, 82, 87],
};

export const TILE_EMPTY = -1;
export const TILE_GRASS = 0;
export const TILE_DIRT = 1;
export const TILE_BRICK = 2;

/** Turns a level description into the grid of tile indexes Phaser expects. */
export function buildTiles(level: Level): number[][] {
  const grid = Array.from({ length: level.height }, () =>
    new Array<number>(level.width).fill(TILE_EMPTY),
  );
  for (const [first, last] of level.ground) {
    for (let col = first; col <= last; col++) {
      for (let row = level.groundRow; row < level.height; row++) {
        grid[row][col] = row === level.groundRow ? TILE_GRASS : TILE_DIRT;
      }
    }
  }
  for (const [col, row, width] of level.platforms) {
    grid[row].fill(TILE_BRICK, col, col + width);
  }
  for (const [first, steps] of level.stairs) {
    for (let step = 0; step < steps; step++) {
      for (let up = 1; up <= step + 1; up++) {
        grid[level.groundRow - up][first + step] = TILE_BRICK;
      }
    }
  }
  return grid;
}
