
"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const bg = new Image();
bg.src = "bg.png";

const animations = {
  idle: ["idle1.png","idle2.png","idle3.png"],
  run: ["run1.png","run2.png","run3.png","run4.png"],
  jump: ["jump1.png","jump2.png","jump3.png"],
  fall: ["fall1.png","fall2.png"],
  attack: ["attack1.png","attack2.png","attack3.png","attack4.png"]
};

// Preload all sprites
const images = {};
for (const state in animations) {
  images[state] = animations[state].map(src => {
    const img = new Image();
    img.src = src;
    return img;
  });
}

let W, H, DPR, groundY;
let lastTime = 0;

function resize() {
  W = innerWidth;
  H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, 1.5);

  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  groundY = H * 0.84;
  player.y = Math.min(player.y, groundY);
}
addEventListener("resize", resize);

const player = {
  x: 220,
  y: 0,
  vx: 0,
  vy: 0,
  speed: 300,
  jumpPower: 680,
  facing: 1,
  state: "idle",
  frame: 0,
  timer: 0,
  attacking: false,
  onGround: true
};

const keys = {};

addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  keys[k] = true;

  if (["arrowleft","arrowright","arrowup"," "].includes(k))
    e.preventDefault();

  if (k === " " && !e.repeat) attack();
  if ((k === "w" || k === "arrowup") && !e.repeat) jump();
});

addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    keys[key] = true;
  });

  ["pointerup","pointercancel","pointerleave"].forEach(type => {
    el.addEventListener(type, () => keys[key] = false);
  });
}

// Works if these button IDs exist in your HTML
bindButton("leftBtn", "arrowleft");
bindButton("rightBtn", "arrowright");

const jumpBtn = document.getElementById("jumpBtn");
if (jumpBtn) jumpBtn.addEventListener("pointerdown", e => {
  e.preventDefault();
  jump();
});

const attackBtn = document.getElementById("attackBtn");
if (attackBtn) attackBtn.addEventListener("pointerdown", e => {
  e.preventDefault();
  attack();
});

function setState(s) {
  if (player.state === s) return;
  player.state = s;
  player.frame = 0;
  player.timer = 0;
}

function jump() {
  if (player.onGround) {
    player.vy = -player.jumpPower;
    player.onGround = false;
    player.attacking = false;
    setState("jump");
  }
}

function attack() {
  if (!player.onGround || player.attacking) return;
  player.attacking = true;
  setState("attack");
}

function update(dt) {
  // Movement
  let direction = 0;

  if (keys.arrowleft || keys.a) direction--;
  if (keys.arrowright || keys.d) direction++;

  if (!player.attacking) {
    if (direction !== 0) {
      player.x += direction * player.speed * dt;
      player.facing = direction;
    }
  }

  player.x = Math.max(40, Math.min(W - 40, player.x));

  // Jump physics
  if (!player.onGround) {
    player.vy += 1800 * dt;
    player.y += player.vy * dt;

    if (player.vy > 0) setState("fall");

    if (player.y >= groundY) {
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
      player.attacking = false;
      setState("idle");
    }
  }

  // Animation
  const frames = animations[player.state];
  const speed = {
    idle: 0.16,
    run: 0.09,
    jump: 0.12,
    fall: 0.12,
    attack: 0.075
  }[player.state];

  player.timer += dt;

  if (player.timer >= speed) {
    player.timer = 0;

    if (player.state === "attack") {
      player.frame++;
      if (player.frame >= frames.length) {
        player.attacking = false;
        player.frame = 0;
        setState("idle");
      }
    } else {
      player.frame = (player.frame + 1) % frames.length;
    }
  }

  if (player.onGround && !player.attacking) {
    setState(direction !== 0 ? "run" : "idle");
  }
}

function drawBackground() {
  if (bg.complete && bg.naturalWidth) {
    ctx.drawImage(bg, 0, 0, W, H);
  } else {
    ctx.fillStyle = "#10152a";
    ctx.fillRect(0, 0, W, H);
  }
}

function drawPlayer() {
  const list = images[player.state];
  const img = list[player.frame];

  if (!img || !img.complete || !img.naturalWidth) return;

  // Consistent character height across all animations
  const cfg = 0.42;
  const drawW = img.naturalWidth * cfg;
  const drawH = img.naturalHeight * cfg;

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

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
  lastTime = time;

  update(dt);

  ctx.clearRect(0, 0, W, H);
  drawBackground();
  drawPlayer();

  requestAnimationFrame(loop);
}

resize();
player.y = groundY;
requestAnimationFrame(loop);
