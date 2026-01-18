/* Simplified, stable Flappy Bird
   - No leaderboard, no username UI
   - Start overlay + Start button (works)
   - Space/Pointer to flap
   - Stable loop with dt clamping
*/

/* Canvas */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const WIDTH = canvas.width;   // 400
const HEIGHT = canvas.height; // 600

/* Overlay / UI */
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('startBtn');
const panelTitle = document.getElementById('panelTitle');
const panelText = document.getElementById('panelText');

/* Game constants */
const GRAVITY = 900;
const FLAP_V = -300;
const MAX_FALL = 900;
const PIPE_SPEED_BASE = 120;
const PIPE_WIDTH = 60;
const PIPE_BASE_GAP = 160;
const PIPE_MIN_GAP = 110;
const PIPE_SPAWN_INTERVAL = 1.6;
const MAX_PIPES = 6;
const DT_MAX = 0.05; // clamp dt to avoid huge jumps

/* Game state */
let bird = { x: 90, y: HEIGHT/2, r: 14, vy: 0, rotation: 0 };
let pipes = [];
let score = 0;
let pipeSpeed = PIPE_SPEED_BASE;
let spawnTimer = 0;
let spawnInterval = PIPE_SPAWN_INTERVAL;
let running = false;
let gameOver = false;
let lastTime = 0;

/* Input wiring */
startBtn.addEventListener('click', startGame);
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); flapAction(); });
window.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); flapAction(); }});
document.body.addEventListener('touchmove', function(e){ if (e.target === canvas) e.preventDefault(); }, {passive:false});

/* Utility */
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function circleRectCollision(cx, cy, r, rx, ry, rw, rh){
  const nx = clamp(cx, rx, rx + rw);
  const ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx; const dy = cy - ny;
  return (dx*dx + dy*dy) <= (r*r);
}

/* Game control */
function resetGameState() {
  bird.y = HEIGHT / 2;
  bird.vy = 0;
  bird.rotation = 0;
  pipes = [];
  score = 0;
  pipeSpeed = PIPE_SPEED_BASE;
  spawnTimer = 0;
  spawnInterval = PIPE_SPAWN_INTERVAL;
  gameOver = false;
}

function startGame() {
  resetGameState();
  running = true;
  overlay.style.display = 'none';
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function flapAction() {
  if (!running || gameOver) {
    if (gameOver) startGame(); // restart on flap after game over
    return;
  }
  bird.vy = FLAP_V;
  // optional tiny sound (best-effort)
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)();
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.value = 0.02;
    o.connect(g); g.connect(a.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.06); o.stop(a.currentTime + 0.07);
  } catch(e){}
}

/* Pipes */
function spawnPipe() {
  if (pipes.length >= MAX_PIPES) pipes.shift();
  const minTop = 40;
  const maxTop = HEIGHT - 120 - PIPE_BASE_GAP;
  const topH = Math.floor(Math.random() * (Math.max(minTop, maxTop) - minTop + 1)) + minTop;
  const gap = Math.max(PIPE_MIN_GAP, PIPE_BASE_GAP - Math.floor(score * 0.5));
  pipes.push({ x: WIDTH + 20, w: PIPE_WIDTH, topHeight: topH, bottomY: topH + gap, scored: false });
}

/* Game over */
function handleGameOver() {
  gameOver = true;
  running = false;
  overlay.style.display = 'flex';
  panelTitle.textContent = `Score: ${score}`;
  panelText.textContent = 'Game Over — click Start or tap to restart.';
}

/* Update */
function update(dtRaw) {
  if (!running || gameOver) return;
  const dt = Math.min(dtRaw, DT_MAX);

  bird.vy += GRAVITY * dt;
  bird.vy = clamp(bird.vy, -Infinity, MAX_FALL);
  bird.y += bird.vy * dt;

  const maxTilt = Math.PI * 0.45;
  bird.rotation = clamp((bird.vy / MAX_FALL) * maxTilt, -Math.PI/3, maxTilt);

  spawnTimer += dt;
  if (spawnTimer >= spawnInterval) {
    spawnTimer -= spawnInterval;
    spawnPipe();
    if (spawnTimer >= spawnInterval) spawnTimer = 0;
  }

  pipeSpeed = PIPE_SPEED_BASE + score * 3;
  for (let i = pipes.length - 1; i >= 0; i--) {
    const p = pipes[i];
    p.x -= pipeSpeed * dt;

    if (!p.scored && (p.x + p.w) < bird.x) {
      p.scored = true;
      score++;
    }

    if (p.x + p.w < -120) pipes.splice(i,1);
  }

  for (const p of pipes) {
    if (circleRectCollision(bird.x, bird.y, bird.r, p.x, 0, p.w, p.topHeight)) { handleGameOver(); return; }
    if (circleRectCollision(bird.x, bird.y, bird.r, p.x, p.bottomY, p.w, HEIGHT - p.bottomY - 80)) { handleGameOver(); return; }
  }

  if (bird.y + bird.r >= HEIGHT) { bird.y = HEIGHT - bird.r; handleGameOver(); return; }
  if (bird.y - bird.r <= 0) { bird.y = bird.r + 1; bird.vy = 0; }
}

/* Rendering */
function clear() { ctx.clearRect(0,0,WIDTH,HEIGHT); }
function drawBackground() {
  ctx.fillStyle = '#70c5ce'; ctx.fillRect(0,0,WIDTH,HEIGHT);
  ctx.fillStyle = '#d7a16a'; ctx.fillRect(0, HEIGHT - 80, WIDTH, 80);
}
function drawPipes() {
  ctx.fillStyle = '#2e8b57';
  for (const p of pipes) {
    ctx.fillRect(Math.round(p.x), 0, p.w, p.topHeight);
    ctx.fillRect(Math.round(p.x), Math.round(p.bottomY), p.w, HEIGHT - p.bottomY - 80);
    // rim
    ctx.fillStyle = '#3fb070';
    ctx.fillRect(Math.round(p.x + 4), Math.max(2, p.topHeight - 12), p.w - 8, 8);
    ctx.fillStyle = '#2e8b57';
  }
}
function drawBird() {
  // shadow
  ctx.beginPath(); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.ellipse(bird.x + 6, bird.y + 8, bird.r * 0.9, bird.r * 0.5, 0, 0, Math.PI*2); ctx.fill();
  ctx.save(); ctx.translate(bird.x, bird.y); ctx.rotate(bird.rotation);
  ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.ellipse(0,0,bird.r, bird.r*0.85, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.ellipse(-2,4,bird.r*0.6,bird.r*0.45,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(bird.r*0.45, -bird.r*0.15, bird.r*0.2, bird.r*0.22, 0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#ff8c2a'; ctx.beginPath(); ctx.moveTo(bird.r*0.9,0); ctx.lineTo(bird.r*1.5,-5); ctx.lineTo(bird.r*1.5,6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawUI() {
  ctx.font = '18px sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(`Score: ${score}`, 12, 30);
  ctx.fillStyle = '#fff'; ctx.fillText(`Score: ${score}`, 10, 28);
}

/* Main loop */
function loop(now) {
  try {
    if (!lastTime) lastTime = now;
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(rawDt, DT_MAX);

    update(dt);
    clear();
    drawBackground();
    drawPipes();
    drawBird();
    drawUI();

    if (!gameOver) requestAnimationFrame(loop);
  } catch (err) {
    console.error('Loop error:', err);
    handleGameOver();
  }
}

/* Initial overlay / draw */
panelTitle.textContent = 'Tap to Start';
panelText.textContent = 'Press Space or click to fly.';
overlay.style.display = 'flex';

clear();
drawBackground();
drawPipes();
drawBird();
drawUI();







