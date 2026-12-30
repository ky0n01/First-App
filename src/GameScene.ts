import * as Phaser from 'phaser';
import { TILE, buildTiles, level1 as level } from './level1';
import { Music } from './music';
import { playSound } from './sounds';
import { createTextures } from './textures';
import { playTransformation } from './transformation';

// Movement feel. Speeds are pixels per second, times are milliseconds.
const RUN_SPEED = 220;
const GROUND_ACCEL = 1400;
const AIR_ACCEL = 1000;
const GROUND_DRAG = 1600;
const AIR_DRAG = 400;
const MAX_FALL = 700;
const JUMP_SPEED = 620;
/** Letting go of jump early caps upward speed at this, giving a short hop. */
const JUMP_CUT_SPEED = 220;
/** You can still jump this long after walking off a ledge. */
const COYOTE_MS = 90;
/** A jump pressed this long before landing still counts. */
const JUMP_BUFFER_MS = 110;
const STOMP_BOUNCE = 380;
const ENEMY_SPEED = 55;
const FIREBALL_SPEED = 420;
const FIREBALL_BOUNCE = 260;
const FIREBALL_LIFE_MS = 2500;
const FIRE_COOLDOWN_MS = 250;
const START_LIVES = 3;

type State = 'playing' | 'transforming' |'dead' | 'gameover' | 'won';
type Sprite = Phaser.Physics.Arcade.Sprite;

const bodyOf = (sprite: Sprite) => sprite.body as Phaser.Physics.Arcade.Body;

export class GameScene extends Phaser.Scene {
  state: State = 'playing';
  lives = START_LIVES;
  coins = 0;
  player!: Sprite;
  enemies!: Phaser.Physics.Arcade.Group;

  /** True after eating a flower, until the player loses a life. */
  hasFire = false;
  fireballs!: Phaser.Physics.Arcade.Group;

  private layer!: Phaser.Tilemaps.TilemapLayer;
  private playerCollider!: Phaser.Physics.Arcade.Collider;
  private hud!: Phaser.GameObjects.Text;
  private music!: Music;
  private leftKeys: Phaser.Input.Keyboard.Key[] = [];
  private rightKeys: Phaser.Input.Keyboard.Key[] = [];
  private jumpKeys: Phaser.Input.Keyboard.Key[] = [];
  private coyote = 0;
  private jumpBuffer = 0;
  private jumping = false;
  private fireCooldown = 0;
  /** Keys still held when the scene restarted. */
  private heldCodes: number[] = [];

  constructor() {
    super('game');
  }

  init(data: { lives?: number; heldCodes?: number[] }): void {
    this.state = 'playing';
    this.lives = data.lives ?? START_LIVES;
    this.heldCodes = data.heldCodes ?? [];
    this.coins = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumping = false;
    this.hasFire = false;
    this.fireCooldown = 0;
  }

  create(): void {
    createTextures(this);

    const worldWidth = level.width * TILE;
    const worldHeight = level.height * TILE;
    const groundY = level.groundRow * TILE;

    for (let x = 100; x < worldWidth; x += 330) {
      this.add.ellipse(x, groundY + 60, 420, 300, 0x9fdc9a).setScrollFactor(0.4, 1);
    }

    const map = this.make.tilemap({
      data: buildTiles(level),
      tileWidth: TILE,
      tileHeight: TILE,
    });
    const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE)!;
    this.layer = map.createLayer(0, tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    this.layer.setCollisionByExclusion([-1]);

    this.createFlag(groundY);

    // Open top and bottom so the player can fall into pits.
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight, true, true, false, false);

    this.player = this.physics.add.sprite((level.spawnCol + 0.5) * TILE, groundY - 16, 'player');
    this.player.setCollideWorldBounds(true).setMaxVelocity(RUN_SPEED, MAX_FALL).setDepth(1);
    bodyOf(this.player).setSize(18, 28).setOffset(3, 4);
    this.playerCollider = this.physics.add.collider(this.player, this.layer);

    this.createCoins();
    this.createFlowers();
    this.createEnemies(groundY);
    this.createFireballs();

    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    this.hud = this.add
      .text(16, 12, '', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(10);
    this.updateHud();

    this.createControls();
    this.music = new Music(this);
  }

  update(_time: number, delta: number): void {
    this.updateEnemies();
    this.updateFireballs(delta);
    if (this.state === 'playing' || this.state === 'transforming') this.music.update();
    if (this.state !== 'playing') return;

    this.fireCooldown -= delta;
    this.updatePlayer(delta);

    if (this.player.y > level.height * TILE + 40) this.die();
    else if (this.player.x >= (level.flagCol + 0.5) * TILE) this.win();
  }

  private createFlag(groundY: number): void {
    const x = (level.flagCol + 0.5) * TILE;
    this.add.rectangle(x, groundY, 6, 220, 0xf2f2f2).setOrigin(0.5, 1);
    this.add.circle(x, groundY - 224, 8, 0xffd84a);
    this.add.triangle(x + 3, groundY - 214, 0, 0, 52, 18, 0, 36, 0xe0483e).setOrigin(0, 0);
  }

  private createCoins(): void {
    const coins = this.physics.add.staticGroup();
    for (const [col, row] of level.coins) {
      coins.create((col + 0.5) * TILE, (row + 0.5) * TILE, 'coin');
    }
    this.tweens.add({
      targets: coins.getChildren(),
      scaleX: 0.3,
      duration: 450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.physics.add.overlap(this.player, coins, (_player, coin) => {
      if (this.state !== 'playing') return;
      (coin as Sprite).disableBody(true, true);
      this.coins++;
      playSound(this, 'coin');
      this.updateHud();
    });
  }

  private createFlowers(): void {
    const flowers = this.physics.add.staticGroup();
    for (const [col, row] of level.flowers) {
      flowers.create((col + 0.5) * TILE, (row + 1) * TILE - 14, 'flower');
    }
    this.physics.add.overlap(this.player, flowers, (_player, flower) => {
      if (this.state !== 'playing') return;
      (flower as Sprite).disableBody(true, true);
      this.transform();
    });
  }

  /** Freezes the action while the player changes into fire form. */
  private transform(): void {
    this.state = 'transforming';
    this.physics.pause();
    playSound(this, 'power');
    playTransformation(
      this,
      this.player,
      () => {
        this.hasFire = true;
        this.player.setTexture('player-fire');
        this.updateHud();
      },
      () => {
        this.state = 'playing';
        // Forget jumps pressed while frozen.
        this.jumpBuffer = 0;
        this.physics.resume();
      },
    );
  }

  private createFireballs(): void {
    this.fireballs = this.physics.add.group();
    this.physics.add.collider(this.fireballs, this.layer);
    this.physics.add.overlap(this.fireballs, this.enemies, (fireball, enemy) =>
      this.burnEnemy(fireball as Sprite, enemy as Sprite),
    );
  }

  private createEnemies(groundY: number): void {
    this.enemies = this.physics.add.group();
    for (const col of level.enemies) {
      const enemy = this.enemies.create((col + 0.5) * TILE, groundY - 12, 'enemy') as Sprite;
      enemy.setData('dir', -1);
    }
    this.physics.add.collider(this.enemies, this.layer);
    this.physics.add.overlap(this.player, this.enemies, (_player, enemy) =>
      this.touchEnemy(enemy as Sprite),
    );
  }

  private createControls(): void {
    const keyboard = this.input.keyboard!;
    const { LEFT, RIGHT, UP, A, D, W, F, X, M, SPACE, ENTER } = Phaser.Input.Keyboard.KeyCodes;
    this.leftKeys = [LEFT, A].map((code) => keyboard.addKey(code));
    this.rightKeys = [RIGHT, D].map((code) => keyboard.addKey(code));
    this.jumpKeys = [UP, W, SPACE].map((code) => keyboard.addKey(code));
    // A restart makes new Key objects, which would otherwise miss keys already held.
    for (const key of [...this.leftKeys, ...this.rightKeys]) {
      key.isDown = this.heldCodes.includes(key.keyCode);
    }
    for (const key of this.jumpKeys) {
      key.on('down', () => (this.jumpBuffer = JUMP_BUFFER_MS));
    }
    for (const code of [F, X]) {
      keyboard.addKey(code).on('down', () => this.shoot());
    }
    keyboard.addKey(M).on('down', () => (this.sound.mute = !this.sound.mute));
    keyboard.addKey(ENTER).on('down', () => {
      if (this.state === 'won' || this.state === 'gameover') {
        this.restart(START_LIVES);
      }
    });
  }

  private restart(lives: number): void {
    const heldCodes = [...this.leftKeys, ...this.rightKeys]
      .filter((key) => key.isDown)
      .map((key) => key.keyCode);
    this.scene.restart({ lives, heldCodes });
  }

  private updatePlayer(delta: number): void {
    const body = bodyOf(this.player);
    const onGround = body.blocked.down;
    const held = (keys: Phaser.Input.Keyboard.Key[]) => keys.some((key) => key.isDown);

    const dir = Number(held(this.rightKeys)) - Number(held(this.leftKeys));
    this.player.setAccelerationX(dir * (onGround ? GROUND_ACCEL : AIR_ACCEL));
    this.player.setDragX(onGround ? GROUND_DRAG : AIR_DRAG);
    if (dir !== 0) {
      this.player.setFlipX(dir < 0);
      // Turning on the ground is immediate rather than an icy slide.
      if (onGround && body.velocity.x * dir < 0) this.player.setVelocityX(0);
    }

    this.coyote = onGround ? COYOTE_MS : this.coyote - delta;
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.player.setVelocityY(-JUMP_SPEED);
      playSound(this, 'jump');
      this.jumping = true;
      this.jumpBuffer = 0;
      this.coyote = 0;
    }
    this.jumpBuffer -= delta;

    if (body.velocity.y >= 0) this.jumping = false;
    if (this.jumping && !held(this.jumpKeys) && body.velocity.y < -JUMP_CUT_SPEED) {
      this.player.setVelocityY(-JUMP_CUT_SPEED);
    }
  }

  private updateEnemies(): void {
    const activeEdge = this.cameras.main.scrollX + this.cameras.main.width + TILE;
    for (const child of this.enemies.getChildren()) {
      const enemy = child as Sprite;
      const body = bodyOf(enemy);
      // Enemies wait until they are about to come on screen.
      if (!body.enable || enemy.x > activeEdge) continue;

      let dir = enemy.getData('dir') as number;
      if (body.blocked.left) dir = 1;
      else if (body.blocked.right) dir = -1;
      else if (body.blocked.down) {
        const aheadX = dir < 0 ? body.left - 2 : body.right + 2;
        if (!this.layer.getTileAtWorldXY(aheadX, body.bottom + 4)) dir = -dir;
      }
      enemy.setData('dir', dir);
      enemy.setVelocityX(dir * ENEMY_SPEED);
    }
  }

  private shoot(): void {
    if (this.state !== 'playing' || !this.hasFire || this.fireCooldown > 0) return;
    this.fireCooldown = FIRE_COOLDOWN_MS;
    const dir = this.player.flipX ? -1 : 1;
    // Starts inside the player's body so it can never appear inside a wall.
    const fireball = this.fireballs.create(
      this.player.x + dir * 3,
      this.player.y,
      'fireball',
    ) as Sprite;
    fireball.setMaxVelocity(FIREBALL_SPEED, 600).setVelocity(dir * FIREBALL_SPEED, 0);
    playSound(this, 'fire');
  }

  /** Fireballs bounce off the ground and walls until they burn out or leave the screen. */
  private updateFireballs(delta: number): void {
    const { left, right } = this.cameras.main.worldView;
    // Copied because destroying a fireball removes it from the group.
    for (const child of [...this.fireballs.getChildren()]) {
      const fireball = child as Sprite;
      const body = bodyOf(fireball);
      const age = ((fireball.getData('age') as number | undefined) ?? 0) + delta;
      fireball.setData('age', age);
      if (
        !fireball.active ||
        age > FIREBALL_LIFE_MS ||
        fireball.x < left - TILE ||
        fireball.x > right + TILE ||
        fireball.y > level.height * TILE + TILE
      ) {
        fireball.destroy();
        continue;
      }
      if (body.blocked.left) fireball.setVelocityX(FIREBALL_SPEED);
      else if (body.blocked.right) fireball.setVelocityX(-FIREBALL_SPEED);
      if (body.blocked.down) fireball.setVelocityY(-FIREBALL_BOUNCE);
    }
  }

  private burnEnemy(fireball: Sprite, enemy: Sprite): void {
    // One fireball defeats one enemy, even if it touches two at once.
    if (!fireball.active || !bodyOf(enemy).enable) return;
    fireball.disableBody(true, true);
    enemy.disableBody(false, false);
    enemy.setFlipY(true);
    this.tweens.add({
      targets: enemy,
      y: enemy.y + 40,
      alpha: 0,
      duration: 350,
      onComplete: () => enemy.destroy(),
    });
    playSound(this, 'burn');
  }

  private touchEnemy(enemy: Sprite): void {
    if (this.state !== 'playing') return;
    const player = bodyOf(this.player);
    const target = bodyOf(enemy);
    const stomped = player.velocity.y > 0 && player.bottom < target.top + target.height * 0.7;
    if (!stomped) {
      this.die();
      return;
    }

    enemy.disableBody(false, false);
    enemy.setScale(1, 0.4).setY(enemy.y + 7);
    this.time.delayedCall(300, () => enemy.destroy());
    this.jumping = false;
    this.player.setVelocityY(-STOMP_BOUNCE);
    playSound(this, 'stomp');
  }

  private die(): void {
    this.state = 'dead';
    this.music.stop();
    playSound(this, 'die');
    this.lives--;
    this.updateHud();
    this.cameras.main.stopFollow();
    this.playerCollider.destroy();
    this.player.setAccelerationX(0).setVelocity(0, -450).setFlipY(true);

    this.time.delayedCall(1100, () => {
      if (this.lives > 0) {
        this.restart(this.lives);
      } else {
        this.state = 'gameover';
        playSound(this, 'gameover');
        this.showMessage('GAME OVER', 'Press Enter to try again');
      }
    });
  }

  private win(): void {
    this.state = 'won';
    this.music.stop();
    playSound(this, 'win');
    this.player.setAccelerationX(0).setDragX(GROUND_DRAG);
    this.showMessage(
      'LEVEL CLEAR!',
      `Coins: ${this.coins}/${level.coins.length}   Press Enter to play again`,
    );
  }

  private updateHud(): void {
    const fire = this.hasFire ? '   Fire: F or X' : '';
    this.hud.setText(`Lives ${this.lives}   Coins ${this.coins}/${level.coins.length}${fire}`);
  }

  private showMessage(title: string, subtitle: string): void {
    const { width, height } = this.scale;
    const style = { fontFamily: 'monospace', color: '#ffffff', align: 'center' };
    this.add.rectangle(0, 0, width, height, 0x14202e, 0.65).setOrigin(0).setScrollFactor(0).setDepth(20);
    this.add
      .text(width / 2, height / 2 - 24, title, { ...style, fontSize: '48px' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
    this.add
      .text(width / 2, height / 2 + 28, subtitle, { ...style, fontSize: '18px' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
  }
}
