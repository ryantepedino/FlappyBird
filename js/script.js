console.log("✅ script.js carregado");

// Canvas
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// Imagens (caminho relativo ao index.html)
const bg = new Image();        bg.src = "./assets/img/bg.png";
const chao = new Image();      chao.src = "./assets/img/chao.png";
const birdImg = new Image();   birdImg.src = "./assets/img/bird.png";
const pipeTop = new Image();   pipeTop.src = "./assets/img/canocima.png";
const pipeBottom = new Image();pipeBottom.src = "./assets/img/canobaixo.png"; // << corrigido

// Sons
const fly = new Audio("./assets/sfx/fly.mp3");
const scoreSfx = new Audio("./assets/sfx/score.mp3");

// Estados do jogo
const STATE = { READY: 0, PLAYING: 1, GAMEOVER: 2 };
let state = STATE.READY;

// Mundo
const G = 0.35;          // gravidade
const JUMP = -6.5;       // força do pulo
const groundSpeed = 1.8;
const pipeSpeed = 2.2;
const pipeGap = 95;      // espaço entre canos
const pipeSpacing = 140; // distância horizontal entre pares
const pipeStartX = canvas.width + 20;

// Placar
let score = 0;
let best = Number(localStorage.getItem("flappy_best") || 0);

// Bird
const bird = {
  x: 50,
  y: canvas.height / 2,
  vy: 0,
  w: 34,
  h: 24,
  reset() {
    this.x = 50;
    this.y = canvas.height / 2;
    this.vy = 0;
  },
  jump() {
    this.vy = JUMP;
    try { fly.currentTime = 0; fly.play(); } catch {}
  },
  update() {
    this.vy += G;
    this.y += this.vy;

    // teto
    if (this.y < 0) {
      this.y = 0;
      this.vy = 0;
    }

    // chão
    const groundY = canvas.height - chao.height;
    if (this.y + this.h > groundY) {
      this.y = groundY - this.h;
      this.vy = 0;
      if (state === STATE.PLAYING) state = STATE.GAMEOVER;
    }
  },
  draw() {
    ctx.drawImage(birdImg, this.x, this.y, this.w, this.h);
  },
  hitbox() {
    const pad = 2;
    return { x: this.x + pad, y: this.y + pad, w: this.w - pad * 2, h: this.h - pad * 2 };
  }
};

// Chão rolando
let groundOffset = 0;
function updateGround() {
  groundOffset = (groundOffset - groundSpeed) % chao.width;
}
function drawBackgroundAndGround() {
  ctx.drawImage(bg, 0, 0);
  const groundY = canvas.height - chao.height;
  ctx.drawImage(chao, groundOffset, groundY);
  ctx.drawImage(chao, groundOffset + chao.width, groundY);
}

// Canos
const pipes = [];
function resetPipes() {
  pipes.length = 0;
  for (let i = 0; i < 3; i++) {
    const x = pipeStartX + i * pipeSpacing;
    pipes.push(makePipePair(x));
  }
}
function makePipePair(x) {
  const minTop = 30;
  const maxTop = canvas.height - chao.height - pipeGap - 30;
  const topHeight = Math.floor(Math.random() * (maxTop - minTop + 1)) + minTop;
  return {
    x,
    top: { x, y: topHeight - pipeTop.height, w: pipeTop.width, h: pipeTop.height },
    bottom: { x, y: topHeight + pipeGap, w: pipeBottom.width, h: pipeBottom.height },
    passed: false
  };
}
function updatePipes() {
  for (const p of pipes) {
    p.x -= pipeSpeed;
    p.top.x = p.x;
    p.bottom.x = p.x;
  }
  if (pipes.length && pipes[0].x + pipeTop.width < -20) {
    pipes.shift();
    const lastX = pipes[pipes.length - 1].x;
    pipes.push(makePipePair(lastX + pipeSpacing));
  }
}
function drawPipes() {
  for (const p of pipes) {
    ctx.drawImage(pipeTop, p.x, p.top.y);
    ctx.drawImage(pipeBottom, p.x, p.bottom.y);
  }
}

// Colisão AABB
function rectsIntersect(a, b) {
  return !(a.x + a.w <= b.x || a.x >= b.x + b.w || a.y + a.h <= b.y || a.y >= b.y + b.h);
}
function checkCollision() {
  const hb = bird.hitbox();
  for (const p of pipes) {
    const topRect = { x: p.top.x, y: p.top.y, w: pipeTop.width, h: pipeTop.height };
    const botRect = { x: p.bottom.x, y: p.bottom.y, w: pipeBottom.width, h: pipeBottom.height };
    if (rectsIntersect(hb, topRect) || rectsIntersect(hb, botRect)) {
      state = STATE.GAMEOVER;
      return;
    }
  }
}

// Pontuação
function updateScore() {
  for (const p of pipes) {
    const birdCenter = bird.x + bird.w / 2;
    const pipeCenter = p.x + pipeTop.width / 2;
    if (!p.passed && birdCenter > pipeCenter) {
      p.passed = true;
      score++;
      try { scoreSfx.currentTime = 0; scoreSfx.play(); } catch {}
      if (score > best) {
        best = score;
        localStorage.setItem("flappy_best", String(best));
      }
    }
  }
}

// UI
function drawScore() {
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "rgba(0,0,0,.5)";
  ctx.lineWidth = 4;
  ctx.font = "bold 28px Arial";
  ctx.textAlign = "center";
  if (state === STATE.PLAYING) {
    ctx.strokeText(score, canvas.width / 2, 50);
    ctx.fillText(score, canvas.width / 2, 50);
  } else {
    ctx.font = "bold 22px Arial";
    const cx = canvas.width / 2;
    const cy = 120;
    ctx.strokeText(`Score: ${score}`, cx, cy);
    ctx.fillText(`Score: ${score}`, cx, cy);
    ctx.strokeText(`Best: ${best}`, cx, cy + 30);
    ctx.fillText(`Best: ${best}`, cx, cy + 30);
  }
}

function drawOverlays() {
  ctx.textAlign = "left";
  if (state === STATE.READY) {
    ctx.fillStyle = "#111";
    ctx.font = "16px Arial";
    ctx.fillText("Pressione Espaço / Clique para começar", 16, 40);
  }
  if (state === STATE.GAMEOVER) {
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "20px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Game Over!", canvas.width / 2, 180);
    ctx.font = "16px Arial";
    ctx.fillText("Clique ou Espaço para reiniciar", canvas.width / 2, 210);
  }
}

// Input
function handleAction() {
  if (state === STATE.READY) {
    state = STATE.PLAYING;
    score = 0;
    bird.reset();
    resetPipes();
    bird.jump();
    return;
  }
  if (state === STATE.PLAYING) {
    bird.jump();
    return;
  }
  if (state === STATE.GAMEOVER) {
    state = STATE.READY;
    bird.reset();
    return;
  }
}
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    handleAction();
  }
});
window.addEventListener("mousedown", handleAction);
window.addEventListener("touchstart", (e) => { e.preventDefault(); handleAction(); }, { passive: false });

// Loop
function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackgroundAndGround();

  if (state === STATE.PLAYING) {
    bird.update();
    updateGround();
    updatePipes();
    checkCollision();
    updateScore();
  }

  drawPipes();
  bird.draw();
  drawScore();
  drawOverlays();

  requestAnimationFrame(loop);
}

// Espera os assets para iniciar o loop
let assetsLoaded = 0;
[bg, chao, birdImg, pipeTop, pipeBottom].forEach(img => {
  img.onload = () => {
    assetsLoaded++;
    if (assetsLoaded === 5) {
      resetPipes();
      loop();
    }
  };
  img.onerror = () => console.error("Falha ao carregar algum asset.");
});
