import * as Phaser from 'phaser';
import { TILE } from './level1';

/** Draws the placeholder art. Replace with loaded images when you have real sprites. */
export function createTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('tiles')) return;

  const draw = (
    key: string,
    width: number,
    height: number,
    paint: (g: Phaser.GameObjects.Graphics) => void,
  ) => {
    const g = scene.add.graphics();
    paint(g);
    g.generateTexture(key, width, height);
    g.destroy();
  };

  // Tile order must match the TILE_* constants in level1.ts.
  draw('tiles', TILE * 3, TILE, (g) => {
    g.fillStyle(0x9a6240).fillRect(0, 0, TILE * 2, TILE);
    g.fillStyle(0x7f4e32);
    g.fillRect(6, 18, 6, 4).fillRect(20, 24, 6, 4);
    g.fillRect(TILE + 6, 6, 6, 4).fillRect(TILE + 20, 18, 6, 4);
    g.fillStyle(0x58b04a).fillRect(0, 0, TILE, 10);
    g.fillStyle(0x7ad06a).fillRect(0, 0, TILE, 4);

    const x = TILE * 2;
    g.fillStyle(0x8a4a2a).fillRect(x, 0, TILE, TILE);
    g.fillStyle(0xd98a4e);
    g.fillRect(x + 1, 1, 30, 14);
    g.fillRect(x + 1, 17, 14, 14).fillRect(x + 17, 17, 14, 14);
  });

  // Faces right; flipped when walking left.
  const drawPlayer = (key: string, shirt: number, cap: number) =>
    draw(key, 24, 32, (g) => {
      g.fillStyle(shirt).fillRoundedRect(1, 4, 22, 24, 6);
      g.fillStyle(0xffe0bd).fillRect(9, 9, 14, 9);
      g.fillStyle(0x1b2430).fillRect(17, 11, 3, 5);
      g.fillStyle(cap).fillRect(1, 2, 22, 5);
      g.fillStyle(0x1b2430).fillRect(3, 28, 7, 4).fillRect(14, 28, 7, 4);
    });
  drawPlayer('player', 0x2f5fd0, 0xffc83d);
  drawPlayer('player-fire', 0xe0483e, 0xffffff);

  draw('flower', 24, 28, (g) => {
    g.fillStyle(0x3a8f3a).fillRect(10, 14, 4, 14);
    g.fillEllipse(6, 23, 10, 5).fillEllipse(18, 23, 10, 5);
    g.fillStyle(0xe0483e).fillEllipse(12, 9, 24, 18);
    g.fillStyle(0xffd84a).fillEllipse(12, 9, 16, 11);
    g.fillStyle(0x1b2430).fillRect(8, 7, 2, 5).fillRect(14, 7, 2, 5);
  });

  draw('fireball', 12, 12, (g) => {
    g.fillStyle(0xe0483e).fillCircle(6, 6, 6);
    g.fillStyle(0xffd84a).fillCircle(6, 6, 3);
  });

  draw('enemy', 28, 24, (g) => {
    g.fillStyle(0x7a3fa0).fillRoundedRect(0, 0, 28, 20, 8);
    g.fillStyle(0xffffff).fillRect(6, 7, 6, 6).fillRect(16, 7, 6, 6);
    g.fillStyle(0x1b2430).fillRect(8, 9, 3, 4).fillRect(17, 9, 3, 4);
    g.fillRect(3, 20, 8, 4).fillRect(17, 20, 8, 4);
  });

  draw('coin', 16, 20, (g) => {
    g.fillStyle(0xd99a10).fillEllipse(8, 10, 16, 20);
    g.fillStyle(0xffd84a).fillEllipse(8, 10, 11, 15);
  });
}
