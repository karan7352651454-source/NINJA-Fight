
"use strict";

// ======================================
// NINJA FIGHT - FRESH GAME ENGINE
// ======================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

if (!ctx) throw new Error("Canvas not supported");

// ======================================
// BACKGROUND
// ======================================

const bg = new Image();
bg.src = "bg.png";

// ======================================
// ANIMATIONS
// ======================================

const animations = {
  idle: ["idle1.png", "idle2.png", "idle3.png"],
  run: ["run1.png", "run2.png", "run3.png", "run4.png"],
  jump: ["jump1.png", "jump2.png", "jump3.png"],
  fall: ["fall1.png", "fall2.png"],
  attack: ["attack1.png", "attack2.png", "attack3.png", "attack4.png"]
};

// ======================================
// IMAGE LOADING
// ======================================

const images = {};

for (const state in animations) {
  images[state] = animations[state].map(src => {
    const img = new Image();
    img.src = src;
    return img;
  });
}

function isLoaded(img) {
  return img && img.complete && img.naturalWidth > 0;
}

// ======================================
// GAME VARIABLES
// ======================================

let W = 0;
let H = 0;
let DPR = 1;
let groundY = 0;
let lastTime = 0;

const player = {
  x: 0,
  y: 0,

  vy: 0,

  speed: 300,
  jumpPower: 680,
  gravity: 1800,

  facing: 1,

  state: "idle",
  frame: 0,
  timer: 0,

  attacking: false,
  onGround: true
};

const keys = {};

// ======================================
// RESIZE
// ======================================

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

  player.x = Math.max(40, Math.min(W - 40, player.x));

  if (player.onGround) {
    player.y = groundY;
  } else {
    player.y = Math.min(player.y, groundY);
  }
}

window.addEventListener("resize", resize);

// ======================================
// KEYBOARD CONTROLS
// ======================================

window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();

  if (
    ["arrowleft", "arrowright", "arrowup", " "].includes(k)
  ) {
    e.preventDefault();
  }

  keys[k] = true;

  if (k === " " && !e.repeat) attack();

  if (
    (k === "w" || k === "arrowup") &&
    !e.repeat
  ) {
    jump();
  }
});

window.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

window.addEventListener("blur", () => {
  Object.keys(keys).forEach(k => keys[k] = false);
});

// ======================================
// MOBILE MOVEMENT CONTROLS
// ======================================

function bindButton(id, key) {
  const el = document.getElementById(id);

  if (!el) return;

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    keys[key] = true;

    if (el.setPointerCapture) {
      el.setPointerCapture(e.pointerId);
    }
  });

  ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => {
    el.addEventListener(type, () => {
      keys[key] = false;
    });
  });
}

bindButton("leftBtn", "arrowleft");
bindButton("rightBtn", "arrowright");

// ======================================
// JUMP BUTTON
// ======================================

const jumpBtn = document.getElementById("jumpBtn");

if (jumpBtn) {
  jumpBtn.addEventListener("pointerdown", e => {
    e.preventDefault();
    jump();
  });
}

// ======================================
// ATTACK BUTTON
// ======================================

const attackBtn = document.getElementById("attackBtn");

if (attackBtn) {
  attackBtn.addEventListener("pointerdown", e => {
    e.preventDefault();
    attack();
  });
}

// ======================================
// STATE MANAGEMENT
// ======================================

function setState(state) {
  if (player.state === state) return;

  player.state = state;
  player.frame = 0;
  player.timer = 0;
}

// ======================================
// JUMP
// ======================================

function jump() {
  if (!player.onGround) return;

  player.vy = -player.jumpPower;
  player.onGround = false;
  player.attacking = false;

  setState("jump");
}

// ======================================
// ATTACK
// ======================================

function attack() {
  if (!player.onGround || player.attacking) return;

  player.attacking = true;
  player.frame = 0;
  player.timer = 0;

  setState("attack");
}

// ======================================
// UPDATE GAME
// ======================================

function update(dt) {

  let direction = 0;

  if (keys.arrowleft || keys.a) direction--;
  if (keys.arrowright || keys.d) direction++;

  // MOVEMENT
  if (!player.attacking) {
    if (direction !== 0) {
      player.x += direction * player.speed * dt;
      player.facing = direction;
    }
  }

  // SCREEN BOUNDARIES
  player.x = Math.max(
    40,
    Math.min(W - 40, player.x)
  );

  // JUMP PHYSICS
  if (!player.onGround) {

    player.vy += player.gravity * dt;
    player.y += player.vy * dt;

    if (player.y >= groundY) {
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
    }
  }

  // ==================================
  // ATTACK ANIMATION
  // ==================================

  if (player.attacking) {

    player.timer += dt;

    const attackSpeed = 0.16;

    while (player.timer >= attackSpeed) {

      player.timer -= attackSpeed;
      player.frame++;

      if (player.frame >= animations.attack.length) {

        player.attacking = false;
        player.frame = 0;
        player.timer = 0;

        setState(
          direction !== 0 ? "run" : "idle"
        );

        break;
      }
    }

    return;
  }

  // ==================================
  // AIR ANIMATION
  // ==================================

  if (!player.onGround) {

    if (player.vy < 0) {
      setState("jump");
    } else {
      setState("fall");
    }

  } else {

    setState(
      direction !== 0 ? "run" : "idle"
    );
  }

  // ==================================
  // NORMAL ANIMATION
  // ==================================

  const animationSpeed = {
    idle: 0.16,
    run: 0.09,
    jump: 0.12,
    fall: 0.12
  };

  const frames = animations[player.state];
  const speed = animationSpeed[player.state] || 0.12;

  player.timer += dt;

  while (player.timer >= speed) {
    player.timer -= speed;
    player.frame = (player.frame + 1) % frames.length;
  }
}

// ======================================
// DRAW BACKGROUND
// ======================================

function drawBackground() {

  if (isLoaded(bg)) {
    ctx.drawImage(bg, 0, 0, W, H);
  } else {
    ctx.fillStyle = "#10152a";
    ctx.fillRect(0, 0, W, H);
  }
}

// ======================================
// GET SAFE PLAYER IMAGE
// ======================================

function getPlayerImage() {

  const list = images[player.state] || [];

  // Current animation frame
  const current = list[player.frame];

  if (isLoaded(current)) {
    return current;
  }

  // Fallback to idle animation
  const idleFrames = images.idle || [];

  for (const img of idleFrames) {
    if (isLoaded(img)) return img;
  }

  // Last fallback: any loaded sprite
  for (const state in images) {
    for (const img of images[state]) {
      if (isLoaded(img)) return img;
    }
  }

  return null;
}

// ======================================
// DRAW PLAYER
// ======================================

function drawPlayer() {

  const img = getPlayerImage();

  // Never draw an incomplete image
  if (!img) return;

  // CONSISTENT CHARACTER HEIGHT
  const targetHeight = Math.min(H * 0.48, 330);

  const scale = targetHeight / img.naturalHeight;

  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;

  ctx.save();

  ctx.translate(player.x, player.y);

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

// ======================================
// MAIN GAME LOOP
// ======================================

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

// ======================================
// START GAME
// ======================================

resize();

player.x = W * 0.25;
player.y = groundY;

requestAnimationFrame(loop);
