/* ============================================================
   NINJA FIGHT 2.0
   Infinite side-scrolling world, player physics, enemy AI,
   sword attacks, active dash skill, HUD, mobile controls.
   Assets expected in the same folder:
   bg.png, idle1-3.png, run1-4.png, jump1-3.png,
   fall1-2.png, attack1-4.png
   ============================================================ */

"use strict";

// ------------------------------------------------------------
// DOM REFERENCES
// ------------------------------------------------------------

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const ui = {
  playerHealth: document.getElementById("playerHealth"),
  playerHealthText: document.getElementById("playerHealthText"),
  enemyHealth: document.getElementById("enemyHealth"),
  enemyHealthText: document.getElementById("enemyHealthText"),
  scoreText: document.getElementById("scoreText"),
  skillCooldown: document.getElementById("skillCooldown"),
  skillBtn: document.getElementById("skillBtn"),
  toast: document.getElementById("toast"),
  pausePanel: document.getElementById("pausePanel"),
  gameOverPanel: document.getElementById("gameOverPanel"),
  gameOverTitle: document.getElementById("gameOverTitle"),
  gameOverMessage: document.getElementById("gameOverMessage"),
  finalScore: document.getElementById("finalScore")
};

// ------------------------------------------------------------
// ASSET LOADING
// ------------------------------------------------------------

const backgroundImage = new Image();
backgroundImage.src = "bg.png";

const animationFiles = {
  idle: ["idle1.png", "idle2.png", "idle3.png"],
  run: ["run1.png", "run2.png", "run3.png", "run4.png"],
  jump: ["jump1.png", "jump2.png", "jump3.png"],
  fall: ["fall1.png", "fall2.png"],
  attack: ["attack1.png", "attack2.png", "attack3.png", "attack4.png"]
};

const sprites = {};

for (const stateName of Object.keys(animationFiles)) {
  sprites[stateName] = animationFiles[stateName].map((fileName) => {
    const image = new Image();
    image.src = fileName;
    return image;
  });
}

function imageIsReady(image) {
  return Boolean(image && image.complete && image.naturalWidth > 0);
}

function getSprite(stateName, frameIndex) {
  const list = sprites[stateName] || [];
  const candidate = list[frameIndex];

  if (imageIsReady(candidate)) {
    return candidate;
  }

  const idleFallback = sprites.idle || [];

  for (const idleImage of idleFallback) {
    if (imageIsReady(idleImage)) {
      return idleImage;
    }
  }

  return null;
}

// ------------------------------------------------------------
// GAME CONFIGURATION
// ------------------------------------------------------------

const CONFIG = {
  groundRatio: 0.84,
  playerScreenRatio: 0.28,
  cameraSmoothness: 12,
  backgroundParallax: 0.55,
  maxDpr: 1.5,
  maxFrameTime: 0.033,
  worldStart: 40,
  enemySpawnDistance: 620,
  enemyRespawnDistance: 850,
  enemyMaxHealth: 100,
  playerMaxHealth: 100,
  attackOneDamage: 16,
  attackTwoDamage: 30,
  skillDamage: 38,
  attackOneRange: 105,
  attackTwoRange: 125,
  skillRange: 155,
  skillCooldown: 5.0,
  enemyAttackDamage: 8,
  enemyAttackRange: 85,
  enemyAttackCooldown: 1.35,
  invulnerabilityTime: 0.65,
  worldLimit: 100000000
};

// ------------------------------------------------------------
// CANVAS AND WORLD VARIABLES
// ------------------------------------------------------------

let screenWidth = 0;
let screenHeight = 0;
let pixelRatio = 1;
let groundY = 0;
let previousFrameTime = 0;
let cameraX = 0;
let gamePaused = false;
let gameOver = false;
let score = 0;
let toastTimer = 0;
let backgroundTileWidth = 0;
let backgroundTileHeight = 0;

// ------------------------------------------------------------
// PLAYER OBJECT
// ------------------------------------------------------------

const player = {
  x: CONFIG.worldStart,
  y: 0,
  width: 72,
  height: 130,
  vx: 0,
  vy: 0,
  maxSpeed: 330,
  acceleration: 1500,
  airAcceleration: 850,
  groundFriction: 1900,
  airFriction: 420,
  jumpPower: 650,
  gravity: 1800,
  holdGravity: 1050,
  jumpHoldTime: 0.25,
  jumpTimer: 0,
  jumpHeld: false,
  jumpCut: false,
  onGround: true,
  facing: 1,
  state: "idle",
  frame: 0,
  animationTimer: 0,
  attacking: false,
  attackType: "",
  attackTimer: 0,
  attackDuration: 0,
  attackHasHit: false,
  skillActive: false,
  skillTimer: 0,
  skillDirection: 1,
  skillCooldownTimer: 0,
  health: CONFIG.playerMaxHealth,
  invulnerabilityTimer: 0,
  damageFlash: 0,
  hitStun: 0
};

// ------------------------------------------------------------
// ENEMY OBJECT
// ------------------------------------------------------------

const enemy = {
  x: CONFIG.worldStart + CONFIG.enemySpawnDistance,
  y: 0,
  width: 76,
  height: 132,
  vx: 0,
  vy: 0,
  maxSpeed: 145,
  acceleration: 520,
  facing: -1,
  health: CONFIG.enemyMaxHealth,
  maxHealth: CONFIG.enemyMaxHealth,
  alive: true,
  state: "idle",
  frame: 0,
  animationTimer: 0,
  attackTimer: 0,
  attackCooldown: 0.5,
  hitFlash: 0,
  hurtTimer: 0,
  respawnTimer: 0,
  lastHitByPlayer: false
};

// ------------------------------------------------------------
// INPUT STATE
// ------------------------------------------------------------

const input = {
  left: false,
  right: false,
  jump: false
};

const keyboard = Object.create(null);

function setInput(name, pressed) {
  input[name] = Boolean(pressed);
}

// ------------------------------------------------------------
// SMALL MATH HELPERS
// ------------------------------------------------------------

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function approach(value, target, amount) {
  if (value < target) {
    return Math.min(target, value + amount);
  }

  if (value > target) {
    return Math.max(target, value - amount);
  }

  return target;
}

function distanceBetween(a, b) {
  return Math.abs(a - b);
}

function signOr(value, fallback) {
  if (value === 0) {
    return fallback;
  }

  return Math.sign(value);
}

// ------------------------------------------------------------
// RESIZE
// ------------------------------------------------------------

function resizeCanvas() {
  screenWidth = window.innerWidth;
  screenHeight = window.innerHeight;
  pixelRatio = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);

  canvas.width = Math.round(screenWidth * pixelRatio);
  canvas.height = Math.round(screenHeight * pixelRatio);
  canvas.style.width = `${screenWidth}px`;
  canvas.style.height = `${screenHeight}px`;

  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  groundY = screenHeight * CONFIG.groundRatio;

  if (player.onGround) {
    player.y = groundY;
  }

  if (enemy.alive) {
    enemy.y = groundY;
  }

  calculateBackgroundTileSize();
}

function calculateBackgroundTileSize() {
  if (!imageIsReady(backgroundImage)) {
    backgroundTileWidth = screenWidth;
    backgroundTileHeight = screenHeight;
    return;
  }

  backgroundTileHeight = screenHeight;
  const scale = backgroundTileHeight / backgroundImage.naturalHeight;
  backgroundTileWidth = backgroundImage.naturalWidth * scale;
}

window.addEventListener("resize", resizeCanvas);

// ------------------------------------------------------------
// KEYBOARD CONTROLS
// ------------------------------------------------------------

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (
    key === "arrowleft" ||
    key === "arrowright" ||
    key === "arrowup" ||
    key === " "
  ) {
    event.preventDefault();
  }

  if (!keyboard[key]) {
    if (key === "arrowup" || key === "w") {
      startJump();
    }

    if (key === "j") {
      performAttackOne();
    }

    if (key === "k") {
      performAttackTwo();
    }

    if (key === "l") {
      performActiveSkill();
    }

    if (key === " ") {
      performAttackOne();
    }
  }

  keyboard[key] = true;
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  keyboard[key] = false;

  if (key === "arrowup" || key === "w") {
    releaseJump();
  }
});

window.addEventListener("blur", () => {
  keyboardReset();
  releaseJump();
  input.left = false;
  input.right = false;
});

// ------------------------------------------------------------
// RESET KEYBOARD
// ------------------------------------------------------------

function keyboardReset() {
  for (const key of Object.keys(keyboard)) {
    keyboard[key] = false;
  }
}

// ------------------------------------------------------------
// GENERIC POINTER BUTTON
// ------------------------------------------------------------

function bindHoldButton(elementId, onPress, onRelease) {
  const button = document.getElementById(elementId);

  if (!button) {
    return;
  }

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();

    button.classList.add("pressed");

    if (button.setPointerCapture) {
      button.setPointerCapture(event.pointerId);
    }

    if (onPress) {
      onPress(event);
    }
  });

  const releaseHandler = (event) => {
    if (event) {
      event.preventDefault();
    }

    button.classList.remove("pressed");

    if (onRelease) {
      onRelease(event);
    }
  };

  button.addEventListener("pointerup", releaseHandler);
  button.addEventListener("pointercancel", releaseHandler);
  button.addEventListener("lostpointercapture", releaseHandler);
}

// ------------------------------------------------------------
// MOVEMENT BUTTONS
// ------------------------------------------------------------

bindHoldButton(
  "leftBtn",
  () => setInput("left", true),
  () => setInput("left", false)
);

bindHoldButton(
  "rightBtn",
  () => setInput("right", true),
  () => setInput("right", false)
);

// ------------------------------------------------------------
// JUMP BUTTON
// ------------------------------------------------------------

bindHoldButton(
  "jumpBtn",
  () => startJump(),
  () => releaseJump()
);

// ------------------------------------------------------------
// ATTACK BUTTONS
// ------------------------------------------------------------

bindHoldButton(
  "attackBtn",
  () => performAttackOne(),
  null
);

bindHoldButton(
  "attack2Btn",
  () => performAttackTwo(),
  null
);

bindHoldButton(
  "skillBtn",
  () => performActiveSkill(),
  null
);

// ------------------------------------------------------------
// PAUSE AND MENU BUTTONS
// ------------------------------------------------------------

document.getElementById("pauseBtn").addEventListener("click", pauseGame);
document.getElementById("resumeBtn").addEventListener("click", resumeGame);
document.getElementById("restartBtn").addEventListener("click", restartGame);
document.getElementById("playAgainBtn").addEventListener("click", restartGame);

// ------------------------------------------------------------
// PLAYER ANIMATION STATE
// ------------------------------------------------------------

function setPlayerState(nextState) {
  if (player.state === nextState) {
    return;
  }

  player.state = nextState;
  player.frame = 0;
  player.animationTimer = 0;
}

// ------------------------------------------------------------
// JUMP START
// ------------------------------------------------------------

function startJump() {
  if (gamePaused || gameOver) {
    return;
  }

  player.jumpHeld = true;

  if (!player.onGround || player.hitStun > 0) {
    return;
  }

  player.vy = -player.jumpPower;
  player.onGround = false;
  player.jumpTimer = 0;
  player.jumpCut = false;
  player.attacking = false;
  player.skillActive = false;

  setPlayerState("jump");
}

// ------------------------------------------------------------
// JUMP RELEASE
// ------------------------------------------------------------

function releaseJump() {
  player.jumpHeld = false;

  if (
    !player.onGround &&
    player.vy < 0 &&
    !player.jumpCut
  ) {
    player.vy *= 0.48;
    player.jumpCut = true;
  }
}

// ------------------------------------------------------------
// PLAYER ATTACK START
// ------------------------------------------------------------

function beginPlayerAttack(type, duration) {
  if (gamePaused || gameOver) {
    return false;
  }

  if (!player.onGround || player.hitStun > 0) {
    return false;
  }

  if (player.attacking || player.skillActive) {
    return false;
  }

  player.attacking = true;
  player.attackType = type;
  player.attackTimer = 0;
  player.attackDuration = duration;
  player.attackHasHit = false;

  player.frame = 0;
  player.animationTimer = 0;
  setPlayerState("attack");

  return true;
}

// ------------------------------------------------------------
// ATTACK ONE - QUICK SLASH
// ------------------------------------------------------------

function performAttackOne() {
  beginPlayerAttack("quick", 0.48);
}

// ------------------------------------------------------------
// ATTACK TWO - HEAVY SLASH
// ------------------------------------------------------------

function performAttackTwo() {
  beginPlayerAttack("heavy", 0.72);
}

// ------------------------------------------------------------
// ACTIVE SKILL - DASH STRIKE
// ------------------------------------------------------------

function performActiveSkill() {
  if (gamePaused || gameOver) {
    return;
  }

  if (player.skillCooldownTimer > 0) {
    showToast("SKILL RECHARGING");
    return;
  }

  if (!player.onGround || player.hitStun > 0) {
    return;
  }

  if (player.attacking || player.skillActive) {
    return;
  }

  player.skillActive = true;
  player.skillTimer = 0;
  player.skillDirection = player.facing;
  player.skillCooldownTimer = CONFIG.skillCooldown;
  player.attackHasHit = false;

  player.vx = player.skillDirection * 780;

  showToast("DASH STRIKE!");
}

// ------------------------------------------------------------
// ATTACK COLLISION CHECK
// ------------------------------------------------------------

function playerCanHitEnemy(range) {
  if (!enemy.alive) {
    return false;
  }

  const horizontalDistance = Math.abs(enemy.x - player.x);
  const verticalDistance = Math.abs(enemy.y - player.y);

  const enemyInFront =
    Math.sign(enemy.x - player.x) === player.facing;

  return (
    horizontalDistance <= range &&
    verticalDistance < 90 &&
    enemyInFront
  );
}

// ------------------------------------------------------------
// APPLY PLAYER ATTACK DAMAGE
// ------------------------------------------------------------

function applyPlayerAttackDamage(damage, range, knockback) {
  if (player.attackHasHit) {
    return;
  }

  if (!playerCanHitEnemy(range)) {
    return;
  }

  player.attackHasHit = true;

  damageEnemy(damage, knockback);
}

// ------------------------------------------------------------
// ENEMY DAMAGE
// ------------------------------------------------------------

function damageEnemy(damage, knockback) {
  if (!enemy.alive) {
    return;
  }

  enemy.health = Math.max(0, enemy.health - damage);
  enemy.hitFlash = 0.18;
  enemy.hurtTimer = 0.22;
  enemy.vx = player.facing * knockback;

  showToast(`-${damage} DAMAGE`);

  if (enemy.health <= 0) {
    defeatEnemy();
  }

  updateHUD();
}

// ------------------------------------------------------------
// ENEMY DEFEAT
// ------------------------------------------------------------

function defeatEnemy() {
  enemy.alive = false;
  enemy.vx = 0;
  enemy.vy = 0;
  enemy.respawnTimer = 2.0;

  score += 100;

  showToast("+100 SCORE");
  updateHUD();
}

// ------------------------------------------------------------
// ENEMY RESPAWN
// ------------------------------------------------------------

function respawnEnemy() {
  enemy.alive = true;
  enemy.health = enemy.maxHealth;
  enemy.x = player.x + CONFIG.enemyRespawnDistance;
  enemy.y = groundY;
  enemy.vx = 0;
  enemy.vy = 0;
  enemy.facing = -1;
  enemy.state = "idle";
  enemy.frame = 0;
  enemy.animationTimer = 0;
  enemy.attackCooldown = 0.8;
  enemy.hitFlash = 0;
  enemy.hurtTimer = 0;

  showToast("RIVAL APPROACHING");
  updateHUD();
}

// ------------------------------------------------------------
// ENEMY AI UPDATE
// ------------------------------------------------------------

function updateEnemyAI(dt) {
  if (!enemy.alive || gameOver) {
    return;
  }

  if (enemy.hurtTimer > 0) {
    enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dt);
    enemy.vx = approach(enemy.vx, 0, 900 * dt);
    enemy.x += enemy.vx * dt;
    return;
  }

  const difference = player.x - enemy.x;
  const absoluteDistance = Math.abs(difference);

  enemy.facing = difference < 0 ? -1 : 1;

  if (absoluteDistance > CONFIG.enemyAttackRange) {
    const direction = Math.sign(difference);

    enemy.vx += direction * enemy.acceleration * dt;
    enemy.vx = clamp(
      enemy.vx,
      -enemy.maxSpeed,
      enemy.maxSpeed
    );

    enemy.state = "run";
  } else {
    enemy.vx = approach(enemy.vx, 0, 1200 * dt);
    enemy.state = "idle";

    if (enemy.attackCooldown <= 0) {
      enemyAttack();
      enemy.attackCooldown = CONFIG.enemyAttackCooldown;
    }
  }

  enemy.x += enemy.vx * dt;

  enemy.attackCooldown = Math.max(
    0,
    enemy.attackCooldown - dt
  );

  enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
}

// ------------------------------------------------------------
// ENEMY ATTACK
// ------------------------------------------------------------

function enemyAttack() {
  if (!enemy.alive || player.invulnerabilityTimer > 0) {
    return;
  }

  const distance = Math.abs(player.x - enemy.x);

  if (distance > CONFIG.enemyAttackRange) {
    return;
  }

  const verticalDistance = Math.abs(player.y - enemy.y);

  if (verticalDistance > 75) {
    return;
  }

  player.health = Math.max(
    0,
    player.health - CONFIG.enemyAttackDamage
  );

  player.invulnerabilityTimer = CONFIG.invulnerabilityTime;
  player.damageFlash = 0.22;
  player.vx = (player.x < enemy.x ? -1 : 1) * 180;

  showToast("YOU GOT HIT");
  updateHUD();

  if (player.health <= 0) {
    endGame(false);
  }
}

// ------------------------------------------------------------
// PLAYER PHYSICS
// ------------------------------------------------------------

function updatePlayerPhysics(dt) {
  let direction = 0;

  if (input.left || keyboard.arrowleft || keyboard.a) {
    direction -= 1;
  }

  if (input.right || keyboard.arrowright || keyboard.d) {
    direction += 1;
  }

  if (direction !== 0 && !player.attacking && !player.skillActive) {
    const acceleration = player.onGround
      ? player.acceleration
      : player.airAcceleration;

    player.vx += direction * acceleration * dt;

    player.vx = clamp(
      player.vx,
      -player.maxSpeed,
      player.maxSpeed
    );

    player.facing = direction;
  } else if (!player.skillActive) {
    const friction = player.onGround
      ? player.groundFriction
      : player.airFriction;

    player.vx = approach(
      player.vx,
      0,
      friction * dt
    );
  }

  if (player.attacking) {
    player.vx = approach(player.vx, 0, 1800 * dt);
  }

  if (player.skillActive) {
    player.skillTimer += dt;
    player.vx = player.skillDirection * 780;

    if (player.skillTimer >= 0.23) {
      player.skillActive = false;
      player.vx *= 0.25;
    }

    if (!player.attackHasHit) {
      applyPlayerAttackDamage(
        CONFIG.skillDamage,
        CONFIG.skillRange,
        420
      );
    }
  }

  player.x += player.vx * dt;
  player.x = clamp(player.x, CONFIG.worldStart, CONFIG.worldLimit);

  if (!player.onGround) {
    player.jumpTimer += dt;

    let gravityValue = player.gravity;

    if (
      player.jumpHeld &&
      player.vy < 0 &&
      player.jumpTimer < player.jumpHoldTime
    ) {
      gravityValue = player.holdGravity;
    }

    player.vy += gravityValue * dt;
    player.y += player.vy * dt;

    if (player.y >= groundY) {
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
      player.jumpHeld = false;
      player.jumpCut = false;
      player.vx *= 0.85;
    }
  }

  player.invulnerabilityTimer = Math.max(
    0,
    player.invulnerabilityTimer - dt
  );

  player.damageFlash = Math.max(0, player.damageFlash - dt);
  player.hitStun = Math.max(0, player.hitStun - dt);
}

// ------------------------------------------------------------
// PLAYER ATTACK UPDATE
// ------------------------------------------------------------

function updatePlayerAttack(dt) {
  if (!player.attacking) {
    return;
  }

  player.attackTimer += dt;

  if (player.attackType === "quick") {
    if (player.attackTimer >= 0.15 && player.attackTimer <= 0.29) {
      applyPlayerAttackDamage(
        CONFIG.attackOneDamage,
        CONFIG.attackOneRange,
        230
      );
    }
  }

  if (player.attackType === "heavy") {
    if (player.attackTimer >= 0.28 && player.attackTimer <= 0.48) {
      applyPlayerAttackDamage(
        CONFIG.attackTwoDamage,
        CONFIG.attackTwoRange,
        360
      );
    }
  }

  const animationFrame = Math.min(
    3,
    Math.floor((player.attackTimer / player.attackDuration) * 4)
  );

  player.frame = animationFrame;

  if (player.attackTimer >= player.attackDuration) {
    player.attacking = false;
    player.attackType = "";
    player.attackTimer = 0;
    player.frame = 0;
    setPlayerState("idle");
  }
}

// ------------------------------------------------------------
// PLAYER ANIMATION UPDATE
// ------------------------------------------------------------

function updatePlayerAnimation(dt, direction) {
  if (player.attacking) {
    return;
  }

  if (player.skillActive) {
    setPlayerState("run");
    return;
  }

  if (!player.onGround) {
    setPlayerState(player.vy < 0 ? "jump" : "fall");
  } else if (Math.abs(player.vx) > 15 || direction !== 0) {
    setPlayerState("run");
  } else {
    setPlayerState("idle");
  }

  const frameDurations = {
    idle: 0.16,
    run: 0.09,
    jump: 0.12,
    fall: 0.12
  };

  const duration = frameDurations[player.state] || 0.12;
  const frameList = animationFiles[player.state];

  player.animationTimer += dt;

  while (player.animationTimer >= duration) {
    player.animationTimer -= duration;
    player.frame = (player.frame + 1) % frameList.length;
  }
}

// ------------------------------------------------------------
// ENEMY ANIMATION UPDATE
// ------------------------------------------------------------

function updateEnemyAnimation(dt) {
  if (!enemy.alive) {
    return;
  }

  if (enemy.hurtTimer > 0) {
    enemy.state = "idle";
    return;
  }

  const moving = Math.abs(enemy.vx) > 12;
  enemy.state = moving ? "run" : "idle";

  const frameList = animationFiles[enemy.state];
  const duration = enemy.state === "run" ? 0.12 : 0.18;

  enemy.animationTimer += dt;

  while (enemy.animationTimer >= duration) {
    enemy.animationTimer -= duration;
    enemy.frame = (enemy.frame + 1) % frameList.length;
  }
}

// ------------------------------------------------------------
// CAMERA UPDATE
// ------------------------------------------------------------

function updateCamera(dt) {
  const targetCameraX = Math.max(
    0,
    player.x - screenWidth * CONFIG.playerScreenRatio
  );

  const smoothing = 1 - Math.exp(-CONFIG.cameraSmoothness * dt);

  cameraX += (targetCameraX - cameraX) * smoothing;
}

// ------------------------------------------------------------
// WORLD TO SCREEN COORDINATE
// ------------------------------------------------------------

function worldToScreenX(worldX) {
  return worldX - cameraX;
}

// ------------------------------------------------------------
// BACKGROUND DRAW
// ------------------------------------------------------------

function drawBackground() {
  if (!imageIsReady(backgroundImage)) {
    drawFallbackBackground();
    return;
  }

  if (backgroundTileWidth <= 0) {
    calculateBackgroundTileSize();
  }

  const parallaxOffset = cameraX * CONFIG.backgroundParallax;
  const tileWidth = backgroundTileWidth;

  const normalizedOffset =
    ((parallaxOffset % tileWidth) + tileWidth) % tileWidth;

  let drawX = -normalizedOffset;

  while (drawX < screenWidth) {
    ctx.drawImage(
      backgroundImage,
      drawX,
      0,
      tileWidth,
      screenHeight
    );

    drawX += tileWidth;
  }
}

// ------------------------------------------------------------
// FALLBACK BACKGROUND
// ------------------------------------------------------------

function drawFallbackBackground() {
  const gradient = ctx.createLinearGradient(
    0,
    0,
    0,
    screenHeight
  );

  gradient.addColorStop(0, "#182b4c");
  gradient.addColorStop(0.65, "#263b4b");
  gradient.addColorStop(1, "#101b24");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, screenWidth, screenHeight);

  ctx.fillStyle = "#344b3d";
  ctx.fillRect(
    0,
    groundY + 8,
    screenWidth,
    screenHeight - groundY
  );
}

// ------------------------------------------------------------
// GROUND DRAW
// ------------------------------------------------------------

function drawGround() {
  const groundTop = groundY + 4;

  ctx.fillStyle = "rgba(20, 35, 28, 0.18)";
  ctx.fillRect(
    0,
    groundTop,
    screenWidth,
    screenHeight - groundTop
  );

  ctx.fillStyle = "rgba(25, 75, 48, 0.48)";
  ctx.fillRect(0, groundTop, screenWidth, 5);

  const spacing = 80;
  const offset = -((cameraX % spacing + spacing) % spacing);

  ctx.strokeStyle = "rgba(220, 255, 220, 0.12)";
  ctx.lineWidth = 2;

  for (let x = offset; x < screenWidth; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, groundTop + 12);
    ctx.lineTo(x - 22, groundTop + 24);
    ctx.stroke();
  }
}

// ------------------------------------------------------------
// PLAYER DRAW
// ------------------------------------------------------------

function drawPlayer() {
  const image = getSprite(player.state, player.frame);

  if (!image) {
    drawFallbackFighter(
      worldToScreenX(player.x),
      player.y,
      player.facing,
      "#19c9c5",
      false
    );
    return;
  }

  const targetHeight = Math.min(screenHeight * 0.48, 330);
  const scale = targetHeight / image.naturalHeight;
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  const screenX = worldToScreenX(player.x);

  ctx.save();

  if (player.invulnerabilityTimer > 0 && Math.floor(player.invulnerabilityTimer * 18) % 2 === 0) {
    ctx.globalAlpha = 0.48;
  }

  if (player.damageFlash > 0) {
    ctx.filter = "brightness(1.8)";
  }

  ctx.translate(screenX, player.y);
  ctx.scale(player.facing, 1);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    image,
    -drawWidth / 2,
    -drawHeight,
    drawWidth,
    drawHeight
  );

  ctx.restore();

  drawPlayerSkillEffect(screenX);
  drawPlayerAttackEffect(screenX);
}

// ------------------------------------------------------------
// PLAYER ATTACK EFFECT
// ------------------------------------------------------------

function drawPlayerAttackEffect(screenX) {
  if (!player.attacking && !player.skillActive) {
    return;
  }

  const y = player.y - 72;

  ctx.save();
  ctx.translate(screenX, y);
  ctx.scale(player.facing, 1);

  if (player.skillActive) {
    ctx.strokeStyle = "rgba(50, 230, 255, 0.9)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(22, 0, 48, -0.8, 0.8);
    ctx.stroke();
  } else {
    ctx.strokeStyle = player.attackType === "heavy"
      ? "rgba(255, 199, 74, 0.95)"
      : "rgba(255, 255, 255, 0.9)";

    ctx.lineWidth = player.attackType === "heavy" ? 8 : 5;
    ctx.beginPath();
    ctx.arc(20, 0, 42, -0.9, 0.9);
    ctx.stroke();
  }

  ctx.restore();
}

// ------------------------------------------------------------
// SKILL EFFECT
// ------------------------------------------------------------

function drawPlayerSkillEffect(screenX) {
  if (!player.skillActive) {
    return;
  }

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#3ee6ed";

  ctx.beginPath();
  ctx.ellipse(
    screenX - player.facing * 35,
    player.y - 38,
    42,
    12,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.restore();
}

// ------------------------------------------------------------
// ENEMY DRAW
// ------------------------------------------------------------

function drawEnemy() {
  if (!enemy.alive) {
    return;
  }

  const screenX = worldToScreenX(enemy.x);
  const image = getSprite(enemy.state, enemy.frame);

  if (!image) {
    drawFallbackFighter(
      screenX,
      enemy.y,
      enemy.facing,
      "#b12bda",
      true
    );
    return;
  }

  const targetHeight = Math.min(screenHeight * 0.46, 320);
  const scale = targetHeight / image.naturalHeight;
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;

  ctx.save();

  // A purple/cool tint makes the shared sprite look like a rival.
  ctx.filter = enemy.hitFlash > 0
    ? "brightness(2.0)"
    : "hue-rotate(115deg) saturate(1.5)";

  ctx.translate(screenX, enemy.y);
  ctx.scale(enemy.facing, 1);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    image,
    -drawWidth / 2,
    -drawHeight,
    drawWidth,
    drawHeight
  );

  ctx.restore();

  drawEnemyHealthBar(screenX);
}

// ------------------------------------------------------------
// ENEMY HEALTH BAR ABOVE ENEMY
// ------------------------------------------------------------

function drawEnemyHealthBar(screenX) {
  const width = 64;
  const height = 6;
  const top = enemy.y - enemy.height - 14;
  const left = screenX - width / 2;
  const ratio = enemy.health / enemy.maxHealth;

  ctx.fillStyle = "rgba(0,0,0,.65)";
  ctx.fillRect(left, top, width, height);

  ctx.fillStyle = "#ff5264";
  ctx.fillRect(left, top, width * ratio, height);

  ctx.strokeStyle = "rgba(255,255,255,.7)";
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, width, height);
}

// ------------------------------------------------------------
// FALLBACK FIGHTER DRAW
// ------------------------------------------------------------

function drawFallbackFighter(x, y, facing, color, rival) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);

  ctx.fillStyle = color;
  ctx.fillRect(-18, -92, 36, 62);

  ctx.fillStyle = rival ? "#24102d" : "#10252c";
  ctx.fillRect(-20, -30, 15, 28);
  ctx.fillRect(5, -30, 15, 28);

  ctx.fillStyle = "#f1c7a4";
  ctx.beginPath();
  ctx.arc(0, -105, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = rival ? "#5a1b77" : "#111827";
  ctx.fillRect(-20, -119, 40, 9);

  ctx.strokeStyle = rival ? "#efb4ff" : "#9fffff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(12, -72);
  ctx.lineTo(42, -48);
  ctx.stroke();

  ctx.restore();
}

// ------------------------------------------------------------
// HUD UPDATE
// ------------------------------------------------------------

function updateHUD() {
  const playerRatio = player.health / CONFIG.playerMaxHealth;
  const enemyRatio = enemy.alive
    ? enemy.health / enemy.maxHealth
    : 0;

  ui.playerHealth.style.width = `${clamp(playerRatio * 100, 0, 100)}%`;
  ui.enemyHealth.style.width = `${clamp(enemyRatio * 100, 0, 100)}%`;

  ui.playerHealthText.textContent =
    `${player.health} / ${CONFIG.playerMaxHealth}`;

  ui.enemyHealthText.textContent = enemy.alive
    ? `${enemy.health} / ${enemy.maxHealth}`
    : "DEFEATED";

  ui.scoreText.textContent = `SCORE: ${score}`;

  if (player.skillCooldownTimer > 0) {
    ui.skillCooldown.textContent =
      `${player.skillCooldownTimer.toFixed(1)}s`;

    ui.skillBtn.classList.add("cooling");
  } else {
    ui.skillCooldown.textContent = "READY";
    ui.skillBtn.classList.remove("cooling");
  }
}

// ------------------------------------------------------------
// TOAST MESSAGE
// ------------------------------------------------------------

function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("show");
  toastTimer = 1.0;
}

function updateToast(dt) {
  if (toastTimer <= 0) {
    return;
  }

  toastTimer -= dt;

  if (toastTimer <= 0) {
    ui.toast.classList.remove("show");
  }
}

// ------------------------------------------------------------
// PAUSE GAME
// ------------------------------------------------------------

function pauseGame() {
  if (gameOver) {
    return;
  }

  gamePaused = true;
  ui.pausePanel.classList.remove("hidden");
}

// ------------------------------------------------------------
// RESUME GAME
// ------------------------------------------------------------

function resumeGame() {
  if (gameOver) {
    return;
  }

  gamePaused = false;
  ui.pausePanel.classList.add("hidden");
  previousFrameTime = performance.now();
}

// ------------------------------------------------------------
// RESTART GAME
// ------------------------------------------------------------

function restartGame() {
  gamePaused = false;
  gameOver = false;

  player.x = CONFIG.worldStart;
  player.y = groundY;
  player.vx = 0;
  player.vy = 0;
  player.health = CONFIG.playerMaxHealth;
  player.onGround = true;
  player.facing = 1;
  player.state = "idle";
  player.frame = 0;
  player.animationTimer = 0;
  player.attacking = false;
  player.attackType = "";
  player.attackTimer = 0;
  player.attackHasHit = false;
  player.skillActive = false;
  player.skillTimer = 0;
  player.skillCooldownTimer = 0;
  player.jumpHeld = false;
  player.jumpCut = false;
  player.invulnerabilityTimer = 0;
  player.damageFlash = 0;
  player.hitStun = 0;

  enemy.x = CONFIG.worldStart + CONFIG.enemySpawnDistance;
  enemy.y = groundY;
  enemy.health = enemy.maxHealth;
  enemy.alive = true;
  enemy.vx = 0;
  enemy.vy = 0;
  enemy.facing = -1;
  enemy.state = "idle";
  enemy.frame = 0;
  enemy.animationTimer = 0;
  enemy.attackCooldown = 0.5;
  enemy.hitFlash = 0;
  enemy.hurtTimer = 0;
  enemy.respawnTimer = 0;

  score = 0;
  cameraX = 0;

  input.left = false;
  input.right = false;
  input.jump = false;

  keyboardReset();

  ui.pausePanel.classList.add("hidden");
  ui.gameOverPanel.classList.add("hidden");

  updateHUD();
  previousFrameTime = performance.now();
}

// ------------------------------------------------------------
// GAME OVER
// ------------------------------------------------------------

function endGame(playerWon) {
  if (gameOver) {
    return;
  }

  gameOver = true;
  gamePaused = true;

  ui.gameOverTitle.textContent = playerWon ? "VICTORY!" : "GAME OVER";
  ui.gameOverMessage.textContent = playerWon
    ? "The rival has been defeated."
    : "Train again and return stronger.";

  ui.finalScore.textContent = `SCORE: ${score}`;
  ui.gameOverPanel.classList.remove("hidden");
}

// ------------------------------------------------------------
// ENEMY RESPAWN TIMER
// ------------------------------------------------------------

function updateEnemyRespawn(dt) {
  if (enemy.alive) {
    return;
  }

  enemy.respawnTimer -= dt;

  if (enemy.respawnTimer <= 0) {
    respawnEnemy();
  }
}

// ------------------------------------------------------------
// SKILL COOLDOWN UPDATE
// ------------------------------------------------------------

function updateCooldowns(dt) {
  player.skillCooldownTimer = Math.max(
    0,
    player.skillCooldownTimer - dt
  );
}

// ------------------------------------------------------------
// GAME UPDATE
// ------------------------------------------------------------

function updateGame(dt) {
  if (gamePaused || gameOver) {
    return;
  }

  const direction =
    ((input.right || keyboard.arrowright || keyboard.d) ? 1 : 0) -
    ((input.left || keyboard.arrowleft || keyboard.a) ? 1 : 0);

  updatePlayerPhysics(dt);
  updatePlayerAttack(dt);
  updatePlayerAnimation(dt, direction);

  updateEnemyAI(dt);
  updateEnemyAnimation(dt);
  updateEnemyRespawn(dt);

  updateCooldowns(dt);
  updateCamera(dt);
  updateToast(dt);

  updateHUD();
}

// ------------------------------------------------------------
// WORLD DRAW ORDER
// ------------------------------------------------------------

function renderGame() {
  ctx.clearRect(0, 0, screenWidth, screenHeight);

  drawBackground();
  drawGround();

  // Draw enemy before player when enemy is farther away.
  if (enemy.alive && enemy.x < player.x) {
    drawEnemy();
    drawPlayer();
  } else {
    drawPlayer();
    drawEnemy();
  }
}

// ------------------------------------------------------------
// MAIN GAME LOOP
// ------------------------------------------------------------

function gameLoop(timestamp) {
  const rawDelta = (timestamp - previousFrameTime) / 1000;
  const dt = clamp(rawDelta || 0, 0, CONFIG.maxFrameTime);

  previousFrameTime = timestamp;

  updateGame(dt);
  renderGame();

  requestAnimationFrame(gameLoop);
}

// ------------------------------------------------------------
// STARTUP
// ------------------------------------------------------------

function startGame() {
  resizeCanvas();

  player.x = CONFIG.worldStart + screenWidth * 0.28;
  player.y = groundY;

  enemy.x = player.x + CONFIG.enemySpawnDistance;
  enemy.y = groundY;

  updateCamera(1 / 60);
  updateHUD();

  previousFrameTime = performance.now();

  requestAnimationFrame(gameLoop);
}

// ------------------------------------------------------------
// BACKGROUND LOAD EVENT
// ------------------------------------------------------------

backgroundImage.addEventListener("load", () => {
  calculateBackgroundTileSize();
});

// ------------------------------------------------------------
// VISIBILITY SAFETY
// ------------------------------------------------------------

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    input.left = false;
    input.right = false;
    releaseJump();
    keyboardReset();
  }

  previousFrameTime = performance.now();
});

// ------------------------------------------------------------
// PREVENT PAGE SCROLL / DOUBLE TAP ZOOM
// ------------------------------------------------------------

document.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

document.addEventListener("gesturestart", (event) => {
  event.preventDefault();
});

// ------------------------------------------------------------
// INITIALIZE
// ------------------------------------------------------------

startGame();
