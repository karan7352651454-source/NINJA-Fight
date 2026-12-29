const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Background
const bg = new Image();
bg.src = "bg.png";

// Player Position
let playerX = canvas.width / 2;
let groundY = 500; // Ground level
let playerY = groundY;
let speed = 6;
let facingRight = true;

// States
let state = "idle";
let frame = 0;
let frameTimer = 0;

// Animations (Aapke exact file names)
const animations = {
  idle: ["idle1.png", "idle2.png", "idle3.png"],
  run: ["run1.png", "run2.png", "run3.png", "run4.png"],
  jump: ["jump1.png", "jump2.png", "jump3.png"],
  fall: ["fall1.png", "fall2.png"],
  attack: ["attack1.png", "attack2.png", "attack3.png", "attack4.png"]
};

// Image preload
const images = {};
for (let key in animations) {
  images[key] = animations[key].map(src => {
    const img = new Image();
    img.src = src;
    return img;
  });
}

// Har state ke liye scale/offset tuning
// (Character ground par sahi baithe)
const stateConfig = {
  idle: { scale: 0.42, offsetX: 0, offsetY: 0 },
  run:  { scale: 0.42, offsetX: 0, offsetY: 0 },
  jump: { scale: 0.42, offsetX: 0, offsetY: 0 },
  fall: { scale: 0.42, offsetX: 0, offsetY: 0 },
  attack: { scale: 0.48, offsetX: 0, offsetY: 0 } // Attack thoda bada
};

// Controls
const keys = {};
window.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === " ") {
    state = "attack";
    frame = 0;
  }
  if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") {
    if (state !== "jump" && state !== "fall") {
      state = "jump";
      frame = 0;
    }
  }
});
window.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

function update() {
  // Left / Right
  if (keys["arrowright"] || keys["d"]) {
    playerX += speed;
    facingRight = true;
    if (state !== "attack" && state !== "jump" && state !== "fall") state = "run";
  } else if (keys["arrowleft"] || keys["a"]) {
    playerX -= speed;
    facingRight = false;
    if (state !== "attack" && state !== "jump" && state !== "fall") state = "run";
  } else {
    if (state !== "attack" && state !== "jump" && state !== "fall") state = "idle";
  }

  // Jump & Fall
  if (state === "jump") {
    playerY -= 8;
    if (playerY < groundY - 220) state = "fall";
  }
  if (state === "fall") {
    playerY += 8;
    if (playerY >= groundY) {
      playerY = groundY;
      state = "idle";
    }
  }

  // Attack khatam
  if (state === "attack" && frame === animations.attack.length - 1) {
    setTimeout(() => {
      if (state === "attack") state = "idle";
    }, 60);
  }

  // Frame animation
  frameTimer++;
  if (frameTimer > 7) {
    frameTimer = 0;
    frame++;
    if (state === "attack") {
      if (frame >= animations.attack.length) frame = animations.attack.length - 1;
    } else {
      if (frame >= animations[state].length) frame = 0;
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background
  if (bg.complete) {
    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const img = images[state][frame];
  if (img && img.complete) {
    const cfg = stateConfig[state];
    const drawW = img.width * cfg.scale;
    const drawH = img.height * cfg.scale;

    // Center anchor + ground anchor
    const drawX = playerX - drawW / 2 + cfg.offsetX;
    const drawY = playerY - drawH + cfg.offsetY;

    ctx.save();
    if (!facingRight) {
      ctx.scale(-1, 1);
      ctx.drawImage(img, -drawX - drawW, drawY, drawW, drawH);
    } else {
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }
    ctx.restore();
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();
