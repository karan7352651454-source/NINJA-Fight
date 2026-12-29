
"use strict";

// =====================================
// NINJA FIGHT - INFINITE WORLD ENGINE
// =====================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const bg = new Image();
bg.src = "bg.png";

const animations = {
  idle: ["idle1.png", "idle2.png", "idle3.png"],
  run: ["run1.png", "run2.png", "run3.png", "run4.png"],
  jump: ["jump1.png", "jump2.png", "jump3.png"],
  fall: ["fall1.png", "fall2.png"],
  attack: ["attack1.png", "attack2.png", "attack3.png", "attack4.png"]
};

// =====================================
// LOAD SPRITES
// =====================================

const images = {};

for (const state in animations) {
  images[state] = animations[state].map(src => {
    const img = new Image();
    img.src = src;
    return img;
  });
}

function loaded(img) {
  return img && img.complete && img.naturalWidth > 0;
}

// =====================================
// WORLD AND CAMERA
// =====================================

let W = 0;
let H = 0;
let DPR = 1;
let groundY = 0;
let lastTime = 0;

// Player position is now WORLD position
let cameraX = 0;

const CAMERA_TARGET = 0.28;
const BACKGROUND_PARALLAX = 0.35;

const player = {
  x: 0,
  y: 0,

  vx: 0,
  vy: 0,

  maxSpeed: 330,
  acceleration: 1500,
  airAcceleration: 850,
  friction: 1900,

  jumpPower: 650,
  gravity: 1800,
  holdGravity: 1050,
  jumpHoldTime: 0.25,
  jumpTimer: 0,

  jumpHeld: false,
  jumpCut: false,

  facing: 1,

  state: "idle",
  frame: 0,
  timer: 0,

  attacking: false,
  onGround: true
};

const keys = {};

// =====================================
// RESIZE
// =====================================

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;

  DPR = Math.min(window.devicePixelRatio || 1, 1.5);

  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);

  canvas.style.width = W + "px";
  canvas.style.height = H + "px";

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  groundY = H * 0.84;

  if (player.onGround) {
    player.y = groundY;
  }
}

window.addEventListener("resize", resize);

// =====================================
// INPUT
// =====================================

function setKey(key, value) {
  keys[key] = value;
}

window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();

  if (["arrowleft", "arrowright", "arrowup", " "].includes(k)) {
    e.preventDefault();
  }

  if (!keys[k]) {
    if (k === "arrowup" || k === "w") {
      jumpStart();
    }

    if (k === " ") {
      attack();
    }
  }

  keys[k] = true;
});

window.addEventListener("keyup", e => {
  const k = e.key.toLowerCase();
  keys[k] = false;

  if (k === "arrowup" || k === "w") {
    jumpRelease();
  }
});

window.addEventListener("blur", () => {
  Object.keys(keys).forEach(k => keys[k] = false);
  jumpRelease();
});

// =====================================
// MOBILE MOVEMENT
// =====================================

function bindMovement(id, key) {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    setKey(key, true);
    el.setPointerCapture?.(e.pointerId);
  });

  const release = () => setKey(key, false);

  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", release);
}

bindMovement("leftBtn", "arrowleft");
bindMovement("rightBtn", "arrowright");

// =====================================
// HOLD JUMP
// =====================================

const jumpBtn = document.getElementById("jumpBtn");

if (jumpBtn) {
  jumpBtn.addEventListener("pointerdown", e => {
    e.preventDefault();
    jumpBtn.setPointerCapture?.(e.pointerId);
    jumpStart();
  });

  jumpBtn.addEventListener("pointerup", jumpRelease);
  jumpBtn.addEventListener("pointercancel", jumpRelease);
  jumpBtn.addEventListener("lostpointercapture", jumpRelease);
}

// =====================================
// ATTACK
// =====================================

const attackBtn = document.getElementById("attackBtn");

if (attackBtn) {
  attackBtn.addEventListener("pointerdown", e => {
    e.preventDefault();
    attackBtn.setPointerCapture?.(e.pointerId);
    attack();
  });
}

// =====================================
// ANIMATION STATE
// =====================================

function setState(state) {
  if (player.state === state) return;

  player.state = state;
  player.frame = 0;
  player.timer = 0;
}

// =====================================
// JUMP
// =====================================

function jumpStart() {
  player.jumpHeld = true;

  if (!player.onGround) return;

  player.vy = -player.jumpPower;
  player.onGround = false;

  player.attacking = false;
  player.jumpTimer = 0;
  player.jumpCut = false;

  setState("jump");
}

function jumpRelease() {
  player.jumpHeld = false;

  if (!player.onGround && player.vy < 0 && !player.jumpCut) {
    player.vy *= 0.48;
    player.jumpCut = true;
  }
}

// =====================================
// ATTACK
// =====================================

function attack() {
  if (!player.onGround || player.attacking) return;

  player.attacking = true;
  player.frame = 0;
  player.timer = 0;

  setState("attack");
}

// =====================================
// PHYSICS
// =====================================

function updatePhysics(dt) {
  let direction = 0;

  if (keys.arrowleft || keys.a) direction--;
  if (keys.arrowright || keys.d) direction++;

  if (direction !== 0) {
    const accel = player.onGround
      ? player.acceleration
      : player.airAcceleration;

    player.vx += direction * accel * dt;

    player.vx = Math.max(
      -player.maxSpeed,
      Math.min(player.maxSpeed, player.vx)
    );

    player.facing = direction;
  } else {
    const friction = player.onGround
      ? player.friction
      : player.friction * 0.22;

    if (player.vx > 0) {
      player.vx = Math.max(0, player.vx - friction * dt);
    } else if (player.vx < 0) {
      player.vx = Math.min(0, player.vx + friction * dt);
    }
  }

  if (player.attacking) {
    player.vx = 0;
  }

  // WORLD MOVEMENT
  player.x += player.vx * dt;

  // Only stop at the beginning of the world.
  // No right-side screen boundary.
  player.x = Math.max(40, player.x);

  // JUMP PHYSICS
  if (!player.onGround) {
    player.jumpTimer += dt;

    let gravity = player.gravity;

    if (
      player.jumpHeld &&
      player.vy < 0 &&
      player.jumpTimer < player.jumpHoldTime
    ) {
      gravity = player.holdGravity;
    }

    player.vy += gravity * dt;
    player.y += player.vy * dt;

    if (player.y >= groundY) {
      player.y = groundY;
      player.vy = 0;
      player.vx *= 0.85;
      player.onGround = true;
      player.jumpHeld = false;
      player.jumpCut = false;
    }
  }
}

// =====================================
// CAMERA FOLLOW
// =====================================

function updateCamera() {
  const targetX = Math.max(
    0,
    player.x - W * CAMERA_TARGET
  );

  cameraX = targetX;
}

// =====================================
// ANIMATION
// =====================================

function updateAnimation(dt, direction) {
  if (player.attacking) {
    player.timer += dt;

    while (player.timer >= 0.16) {
      player.timer -= 0.16;
      player.frame++;

      if (player.frame >= animations.attack.length) {
        player.attacking = false;
        player.frame = 0;
        player.timer = 0;
        setState("idle");
        break;
      }
    }

    return;
  }

  if (!player.onGround) {
    setState(player.vy < 0 ? "jump" : "fall");
  } else if (Math.abs(player.vx) > 15 || direction !== 0) {
    setState("run");
  } else {
    setState("idle");
  }

  const speeds = {
    idle: 0.16,
    run: 0.09,
    jump: 0.12,
    fall: 0.12
  };

  const speed = speeds[player.state] || 0.12;

  player.timer += dt;

  const frames = animations[player.state];

  while (player.timer >= speed) {
    player.timer -= speed;
    player.frame = (player.frame + 1) % frames.length;
  }
}

// =====================================
// INFINITE BACKGROUND
// =====================================

function drawBackground() {
  if (!loaded(bg)) {
    ctx.fillStyle = "#10152a";
    ctx.fillRect(0, 0, W, H);
    return;
  }

  // Keep background aspect ratio
  const tileHeight = H;
  const tileWidth = bg.naturalWidth * (tileHeight / bg.naturalHeight);

  // Parallax scrolling
  const offset = -(
    (cameraX * BACKGROUND_PARALLAX) % tileWidth
  );

  let x = offset;

  while (x < W) {
    ctx.drawImage(
      bg,
      x,
      0,
      tileWidth,
      tileHeight
    );

    x += tileWidth;
  }
}

// =====================================
// PLAYER IMAGE
// =====================================

function getPlayerImage() {
  const currentList = images[player.state] || [];
  const current = currentList[player.frame];

  if (loaded(current)) return current;

  for (const img of images.idle) {
    if (loaded(img)) return img;
  }

  return null;
}

// =====================================
// DRAW PLAYER
// =====================================

function drawPlayer() {
  const img = getPlayerImage();
  if (!img) return;

  const targetHeight = Math.min(H * 0.48, 330);

  const scale = targetHeight / img.naturalHeight;

  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;

  // WORLD POSITION converted to SCREEN POSITION
  const screenX = player.x - cameraX;

  ctx.save();

  ctx.translate(screenX, player.y);
  ctx.scale(player.facing, 1);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    img,
    -drawW / 2,
    -drawH,
    drawW,
    drawH
  );

  ctx.restore();
}

// =====================================
// UPDATE
// =====================================

function update(dt) {
  const direction =
    (keys.arrowright || keys.d ? 1 : 0) -
    (keys.arrowleft || keys.a ? 1 : 0);

  updatePhysics(dt);
  updateCamera();
  updateAnimation(dt, direction);
}

// =====================================
// GAME LOOP
// =====================================

function loop(time) {
  const dt = Math.min(
    (time - lastTime) / 1000 || 0,
    0.033
  );

  lastTime = time;

  update(dt);

  ctx.clearRect(0, 0, W, H);

  drawBackground();
  drawPlayer();

  requestAnimationFrame(loop);
}

// =====================================
// START GAME
// =====================================

resize();

player.x = W * 0.25;
player.y = groundY;

updateCamera();

requestAnimationFrame(loop);
