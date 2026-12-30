import * as Phaser from 'phaser';

// Times are milliseconds. The 'power' sound is timed to match CHARGE_MS.
const CHARGE_MS = 900;
const SETTLE_MS = 500;
const FLICKER_MS = 90;
const ZOOM = 1.6;

/**
 * Shows the player bursting into fire form. The caller freezes the game first.
 * onBurst runs when the new form appears, onDone when play can carry on.
 */
export function playTransformation(
  scene: Phaser.Scene,
  player: Phaser.Physics.Arcade.Sprite,
  onBurst: () => void,
  onDone: () => void,
): void {
  const camera = scene.cameras.main;
  const { x, y } = player;
  const feet = y + player.displayHeight / 2;

  // A stand-in is animated so that the player's physics body never changes size.
  const actor = scene.add
    .image(x, feet, 'player')
    .setOrigin(0.5, 1)
    .setFlipX(player.flipX)
    .setDepth(16);
  player.setVisible(false);

  const shade = scene.add
    .rectangle(0, 0, scene.scale.width, scene.scale.height, 0x14060a)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(14)
    .setAlpha(0);
  scene.tweens.add({ targets: shade, alpha: 0.7, duration: 250 });
  camera.zoomTo(ZOOM, 350, 'Sine.easeInOut');

  const embers = scene.add
    .particles(x, feet, 'fireball', {
      x: { min: -34, max: 34 },
      speedY: { min: -190, max: -80 },
      scale: { start: 0.9, end: 0 },
      lifespan: 650,
      frequency: 22,
    })
    .setDepth(15);

  const flicker = scene.time.addEvent({
    delay: FLICKER_MS,
    loop: true,
    callback: () =>
      actor.setTexture(actor.texture.key === 'player' ? 'player-fire' : 'player'),
  });
  scene.tweens.add({ targets: actor, scale: 2, duration: CHARGE_MS, ease: 'Quad.easeIn' });

  scene.time.delayedCall(CHARGE_MS, () => {
    flicker.remove();
    embers.stop();
    actor.setTexture('player-fire');
    onBurst();

    camera.flash(300, 255, 200, 110);
    camera.shake(300, 0.012);
    camera.zoomTo(1, SETTLE_MS, 'Sine.easeInOut');

    const burst = scene.add
      .particles(x, y, 'fireball', {
        speed: { min: 140, max: 420 },
        scale: { start: 1.4, end: 0 },
        lifespan: 700,
        emitting: false,
      })
      .setDepth(15);
    burst.explode(45);

    for (const [delay, color] of [[0, 0xffd84a], [120, 0xe0483e]]) {
      const ring = scene.add.circle(x, y, 40).setStrokeStyle(6, color).setDepth(15).setScale(0.2);
      scene.tweens.add({
        targets: ring,
        scale: 5,
        alpha: 0,
        delay,
        duration: 550,
        ease: 'Quad.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    const label = scene.add
      .text(x, y - 70, 'FIRE POWER!', {
        fontFamily: 'monospace',
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#ffd84a',
        stroke: '#a02018',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(17)
      .setScale(0);
    scene.tweens.add({ targets: label, scale: 1, duration: 300, ease: 'Back.easeOut' });
    scene.tweens.add({
      targets: label,
      y: label.y - 30,
      alpha: 0,
      delay: 700,
      duration: 400,
      onComplete: () => label.destroy(),
    });

    scene.tweens.add({ targets: actor, scale: 1, duration: SETTLE_MS, ease: 'Back.easeIn' });
    scene.tweens.add({ targets: shade, alpha: 0, duration: SETTLE_MS });

    scene.time.delayedCall(SETTLE_MS, () => {
      actor.destroy();
      shade.destroy();
      player.setVisible(true);
      onDone();
    });
    // Leave time for the last particles to fade.
    scene.time.delayedCall(1000, () => {
      embers.destroy();
      burst.destroy();
    });
  });
}
