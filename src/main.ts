import * as Phaser from 'phaser';
import { GameScene } from './GameScene';
import { TILE, level1 } from './level1';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 800,
  height: level1.height * TILE,
  backgroundColor: '#8fd3f4',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 1500 } } },
  scene: [GameScene],
});

// Handy for poking at the game from the browser console during development.
if (import.meta.env.DEV) Object.assign(window, { game });
