import Phaser from '../lib/phaser.js';
import { SCENE_KEYS } from '../common/scene-keys.js';
import { ASSET_KEYS } from '../common/assets.js';

const HUD_FONT_SIZE = '44px';
const POINTS_PER_CATCH = 5;
const NEAR_MISS_BONUS = 2;
const BONUS_CATCH_DISTANCE = 60;
const POINTS_PER_SPEED_LEVEL = POINTS_PER_CATCH * 10;

export class GameScene extends Phaser.Scene {
  /** @type {Phaser.GameObjects.Image | null} */
  jar;

  /** @type {Phaser.Types.Input.Keyboard.CursorKeys | null} */
  cursors;

  /** @type {Phaser.GameObjects.Image[]} */
  fallingObjects;

  /** @type {string[]} */
  fallingObjectFrames;

  /** @type {Phaser.GameObjects.Text | null} */
  scoreText;

  /** @type {Phaser.GameObjects.Text | null} */
  livesText;

  /** @type {Phaser.GameObjects.Container | null} */
  gameOverContainer;

  /** @type {Phaser.Time.TimerEvent | null} */
  spawnTimer;

  /** @type {number} */
  score;

  /** @type {number} */
  lives;

  /** @type {boolean} */
  isGameOver;

  constructor() {
    super({
      key: SCENE_KEYS.GAME_SCENE,
    });

    this.jar = null;
    this.cursors = null;
    this.fallingObjects = [];
    this.fallingObjectFrames = [];
    this.scoreText = null;
    this.livesText = null;
    this.gameOverContainer = null;
    this.spawnTimer = null;
    this.score = 0;
    this.lives = 3;
    this.isGameOver = false;
  }

  /**
   * @public
   * Tied to the Phaser Scene lifecycle. Will run one time after the PRELOAD
   * logic is finished. Runs each time the Phaser Scene restarts.
   * @returns {void}
   */
  create() {
    // get scene width and height
    const { width, height } = this.scale;

    this.score = 0;
    this.lives = 3;
    this.isGameOver = false;

    // add game background
    this.add.image(width / 2, height / 2, ASSET_KEYS.BACKGROUND);
    // add player
    this.jar = this.add.image(width / 2, height - 100, ASSET_KEYS.JAR);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
    }

    this.scoreText = this.add.text(20, 20, 'Score: 0', {
      fontSize: HUD_FONT_SIZE,
      color: '#ffffff',
    });

    this.livesText = this.add.text(20, 72, 'Lives: 3', {
      fontSize: HUD_FONT_SIZE,
      color: '#ffffff',
    });

    this.fallingObjects = [];
    this.fallingObjectFrames = this.textures.get(ASSET_KEYS.OBJECTS).getFrameNames();

    this.spawnTimer = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: this.spawnFallingObject,
      callbackScope: this,
    });
  }

  /**
   * @param {number} time
   * @param {number} delta
   * @returns {void}
   */
  update(time, delta) {
    if (!this.jar || !this.cursors || this.isGameOver) {
      return;
    }

    const { width, height } = this.scale;
    const speedLevel = Math.floor(this.score / POINTS_PER_SPEED_LEVEL);
    const moveSpeed = 300 + speedLevel * 25;
    const fallSpeed = 200 + speedLevel * 25;
    const rotationSpeed = 120;

    if (this.cursors.left.isDown) {
      this.jar.x -= moveSpeed * (delta / 1000);
    }

    if (this.cursors.right.isDown) {
      this.jar.x += moveSpeed * (delta / 1000);
    }

    this.jar.x = Phaser.Math.Clamp(
      this.jar.x,
      this.jar.displayWidth / 2,
      width - this.jar.displayWidth / 2
    );

    const jarBounds = this.jar.getBounds();

    for (let index = this.fallingObjects.length - 1; index >= 0; index -= 1) {
      const fallingObject = this.fallingObjects[index];
      fallingObject.y += fallSpeed * (delta / 1000);
      fallingObject.angle += rotationSpeed * (delta / 1000);

      const objectBounds = fallingObject.getBounds();
      const hasCollision = Phaser.Geom.Intersects.RectangleToRectangle(jarBounds, objectBounds);

      if (hasCollision) {
        const catchDistanceFromBottom = height - fallingObject.y;
        const pointsEarned =
          POINTS_PER_CATCH + (catchDistanceFromBottom <= BONUS_CATCH_DISTANCE ? NEAR_MISS_BONUS : 0);

        fallingObject.destroy();
        this.fallingObjects.splice(index, 1);
        this.score += pointsEarned;

        if (this.scoreText) {
          this.scoreText.setText(`Score: ${this.score}`);
        }

        continue;
      }

      if (fallingObject.y > height + fallingObject.displayHeight) {
        fallingObject.destroy();
        this.fallingObjects.splice(index, 1);
        this.lives -= 1;

        if (this.livesText) {
          this.livesText.setText(`Lives: ${this.lives}`);
        }

        if (this.lives <= 0) {
          this.showGameOver();
          return;
        }
      }
    }
  }

  /**
   * @returns {void}
   */
  spawnFallingObject() {
    if (this.isGameOver) {
      return;
    }

    const { width } = this.scale;
    const frame = Phaser.Utils.Array.GetRandom(this.fallingObjectFrames);
    const fallingObject = this.add.image(
      Phaser.Math.Between(50, width - 50),
      -50,
      ASSET_KEYS.OBJECTS,
      frame
    ).setScale(0.75);

    this.fallingObjects.push(fallingObject);
  }

  /**
   * @returns {void}
   */
  showGameOver() {
    const { width, height } = this.scale;

    this.isGameOver = true;

    if (this.spawnTimer) {
      this.spawnTimer.remove(false);
    }

    for (const fallingObject of this.fallingObjects) {
      fallingObject.destroy();
    }

    this.fallingObjects = [];

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.65);
    const titleText = this.add.text(width / 2, height / 2 - 80, 'Game Over', {
      fontSize: '56px',
      color: '#ffffff',
    }).setOrigin(0.5);

    const scoreText = this.add.text(width / 2, height / 2, `Score: ${this.score}`, {
      fontSize: '36px',
      color: '#ffffff',
    }).setOrigin(0.5);

    const retryButton = this.add.text(width / 2, height / 2 + 90, 'Retry', {
      fontSize: '36px',
      color: '#000000',
      backgroundColor: '#ffd54f',
      padding: {
        left: 24,
        right: 24,
        top: 12,
        bottom: 12,
      },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    retryButton.on('pointerdown', () => {
      this.scene.restart();
    });

    this.gameOverContainer = this.add.container(0, 0, [overlay, titleText, scoreText, retryButton]);
  }
}
