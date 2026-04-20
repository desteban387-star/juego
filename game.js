const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const startButton = document.getElementById('start-button');
const retryButton = document.getElementById('retry-button');
const menuButton = document.getElementById('menu-button');
const introScreen = document.getElementById('intro-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const scoreLabel = document.getElementById('score-label');
const livesLabel = document.getElementById('lives-label');
const levelLabel = document.getElementById('level-label');
const finalScore = document.getElementById('final-score');
const finalLevel = document.getElementById('final-level');
const savedLevelLabel = document.getElementById('saved-level');
const touchControls = document.getElementById('touch-controls');
const leftBtn = document.getElementById('left-btn');
const rightBtn = document.getElementById('right-btn');
const jumpBtn = document.getElementById('jump-btn');

const audioContext = new (window.AudioContext || window.webkitAudioContext)();
let musicGain;

const gameState = {
  width: canvas.width,
  height: canvas.height,
  score: 0,
  lives: 3,
  level: 1,
  isRunning: false,
  isGameOver: false,
  savedLevel: Number(localStorage.getItem('pixelQuestLevel') || '1'),
  keys: { left: false, right: false, jump: false },
  objects: [],
  platforms: [],
  enemies: [],
  stars: [],
  offsetX: 0,
  particles: [],
};

const player = {
  x: 100,
  y: 380,
  width: 34,
  height: 42,
  vx: 0,
  vy: 0,
  speed: 4.5,
  jumpForce: 15,
  grounded: false,
  color: '#38b6ff',
  frame: 0,
  anim: 0,
};

const levels = [
  {
    platforms: [
      { x: 0, y: 500, w: 960, h: 40 },
      { x: 200, y: 420, w: 180, h: 22 },
      { x: 460, y: 360, w: 180, h: 22, type: 'move', range: 180, speed: 1.4 },
      { x: 700, y: 310, w: 180, h: 22 },
      { x: 120, y: 260, w: 140, h: 22 },
      { x: 340, y: 190, w: 120, h: 22, type: 'move', range: 160, speed: 1.1 },
    ],
    enemies: [
      { x: 360, y: 320, w: 32, h: 32, dir: 1, range: 150, speed: 1.6 },
      { x: 740, y: 268, w: 32, h: 32, dir: -1, range: 120, speed: 1.4 },
    ],
    stars: [
      { x: 260, y: 380 },
      { x: 530, y: 300 },
      { x: 640, y: 260 },
      { x: 140, y: 220 },
      { x: 860, y: 460 },
    ],
    goal: { x: 900, y: 240, w: 40, h: 40 },
  },
  {
    platforms: [
      { x: 0, y: 500, w: 960, h: 40 },
      { x: 120, y: 420, w: 140, h: 22 },
      { x: 340, y: 370, w: 200, h: 22, type: 'move', range: 180, speed: 1.6 },
      { x: 610, y: 320, w: 180, h: 22 },
      { x: 820, y: 250, w: 120, h: 22 },
      { x: 520, y: 220, w: 100, h: 22, type: 'move', range: 140, speed: 1.2 },
    ],
    enemies: [
      { x: 190, y: 380, w: 32, h: 32, dir: 1, range: 120, speed: 1.8 },
      { x: 560, y: 280, w: 32, h: 32, dir: -1, range: 130, speed: 1.7 },
      { x: 860, y: 210, w: 32, h: 32, dir: 1, range: 90, speed: 2.0 },
    ],
    stars: [
      { x: 180, y: 380 },
      { x: 440, y: 330 },
      { x: 520, y: 180 },
      { x: 740, y: 260 },
      { x: 910, y: 210 },
      { x: 880, y: 460 },
    ],
    goal: { x: 900, y: 190, w: 40, h: 40 },
  },
];

const colors = {
  background: '#06111e',
  platform: '#0a2a45',
  platformEdge: '#1c4f87',
  enemy: '#ff6b6b',
  star: '#fbe35a',
  goal: '#7eff9b',
};

function createSound(type, freq, duration, volume = 0.14) {
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.value = freq;
  gainNode.gain.value = volume;
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function playMusic() {
  if (musicGain) return;
  const oscillator = audioContext.createOscillator();
  musicGain = audioContext.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = 120;
  oscillator.connect(musicGain);
  musicGain.connect(audioContext.destination);
  musicGain.gain.value = 0.04;
  oscillator.start();
  let time = 0;
  const pattern = [0.25, 0.5, 0.375, 0.125];
  const interval = setInterval(() => {
    if (!gameState.isRunning) return;
    const note = 110 + ((Math.sin(time) + 1) * 40);
    oscillator.frequency.setValueAtTime(note, audioContext.currentTime);
    time += 0.07;
  }, 220);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function rectsIntersect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function resetLevel() {
  const current = levels[Math.min(gameState.level - 1, levels.length - 1)];
  gameState.platforms = current.platforms.map(p => ({ ...p, originX: p.x }));
  gameState.enemies = current.enemies.map(e => ({ ...e, originX: e.x }));
  gameState.stars = current.stars.map(s => ({ ...s, collected: false }));
  gameState.objects = [];
  gameState.offsetX = 0;
  player.x = 100;
  player.y = 380;
  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
}

function beginGame() {
  gameState.score = 0;
  gameState.lives = 3;
  gameState.level = gameState.savedLevel;
  gameState.isGameOver = false;
  gameState.isRunning = true;
  resetLevel();
  introScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  updateUI();
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
  playMusic();
  requestAnimationFrame(loop);
}

function showGameOver() {
  gameState.isRunning = false;
  gameState.isGameOver = true;
  finalScore.textContent = gameState.score;
  finalLevel.textContent = gameState.level;
  gameoverScreen.classList.remove('hidden');
}

function nextLevel() {
  gameState.score += 250;
  gameState.level += 1;
  if (gameState.level > levels.length) {
    gameState.level = 1;
    gameState.score += 500;
  }
  localStorage.setItem('pixelQuestLevel', Math.max(gameState.savedLevel, gameState.level));
  gameState.savedLevel = Number(localStorage.getItem('pixelQuestLevel'));
  resetLevel();
}

function updateUI() {
  scoreLabel.textContent = gameState.score;
  livesLabel.textContent = gameState.lives;
  levelLabel.textContent = gameState.level;
  savedLevelLabel.textContent = gameState.savedLevel;
}

function spawnParticle(x, y, color) {
  gameState.particles.push({
    x,
    y,
    vx: (Math.random() - 0.5) * 2.5,
    vy: -Math.random() * 2.8 - 1.2,
    alpha: 1,
    size: 3 + Math.random() * 4,
    color,
  });
}

function updateParticles() {
  gameState.particles = gameState.particles.filter(p => p.alpha > 0);
  gameState.particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.08;
    p.alpha -= 0.02;
  });
}

function drawParticles() {
  gameState.particles.forEach(p => {
    ctx.fillStyle = `rgba(${parseInt(p.color.slice(1,3),16)}, ${parseInt(p.color.slice(3,5),16)}, ${parseInt(p.color.slice(5,7),16)}, ${p.alpha})`;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
}

function loop() {
  if (!gameState.isRunning) return;
  const gravity = 0.9;
  const friction = 0.87;
  
  player.vx *= friction;
  if (gameState.keys.left) player.vx -= 0.5;
  if (gameState.keys.right) player.vx += 0.5;
  if (gameState.keys.jump && player.grounded) {
    player.vy = -player.jumpForce;
    player.grounded = false;
    createSound('square', 260, 0.08, 0.16);
  }
  player.vy += gravity;
  if (player.vy > 20) player.vy = 20; // Cap falling speed to prevent falling through platforms
  player.x += player.vx;
  player.y += player.vy;

  const bob = Math.sin(Date.now() * 0.01) * 2;

  if (player.x < 0) player.x = 0;
  if (player.x + player.width > gameState.width) player.x = gameState.width - player.width;

  player.grounded = false;
  gameState.platforms.forEach(platform => {
    if (platform.type === 'move') {
      platform.x = platform.originX + Math.sin(Date.now() * 0.001 * platform.speed) * platform.range;
    }
    const collision = rectsIntersect(player, platform);
    if (collision && player.vy >= 0) {
      player.y = platform.y - player.height;
      player.vy = 0;
      player.grounded = true;
    }
  });

  // Additional check to ensure player lands on platforms
  gameState.platforms.forEach(platform => {
    if (player.y + player.height >= platform.y && player.y < platform.y + platform.h && player.x < platform.x + platform.w && player.x + player.width > platform.x && player.vy >= 0) {
      player.y = platform.y - player.height;
      player.vy = 0;
      player.grounded = true;
    }
  });

  // Ensure player doesn't fall through the ground
  if (player.y + player.height >= 500 && player.vy >= 0) {
    player.y = 500 - player.height;
    player.vy = 0;
    player.grounded = true;
  }

  gameState.enemies.forEach(enemy => {
    const rangeMin = enemy.originX - enemy.range / 2;
    const rangeMax = enemy.originX + enemy.range / 2;
    enemy.x += (enemy.dir * enemy.speed);
    if (enemy.x < rangeMin || enemy.x > rangeMax) {
      enemy.dir *= -1;
    }
    if (rectsIntersect({ x: player.x, y: player.y + bob, w: player.width, h: player.height }, { x: enemy.x - 5, y: enemy.y - 5, w: enemy.w + 10, h: enemy.h + 10 })) {
      gameState.lives -= 1;
      createSound('sawtooth', 140, 0.16, 0.18);
    }
  });

  gameState.stars.forEach(star => {
    if (!star.collected && rectsIntersect({ x: player.x, y: player.y + bob, w: player.width, h: player.height }, { x: star.x - 10, y: star.y - 10, w: 20, h: 20 })) {
      star.collected = true;
      gameState.score += 30;
      createSound('triangle', 720, 0.1, 0.15);
      for (let i = 0; i < 8; i++) spawnParticle(star.x, star.y, colors.star);
    }
  });

  const current = levels[Math.min(gameState.level - 1, levels.length - 1)];
  if (rectsIntersect({ x: player.x, y: player.y + bob, w: player.width, h: player.height }, current.goal)) {
    createSound('square', 520, 0.12, 0.16);
    nextLevel();
  }

  if (player.y > gameState.height) {
    gameState.lives -= 1;
    createSound('sawtooth', 120, 0.12, 0.16);
    player.x = 100;
    player.y = 380;
    player.vy = 0;
  }

  if (gameState.lives <= 0) {
    showGameOver();
  }

  updateUI();
  draw();
  updateParticles();
  requestAnimationFrame(loop);
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < gameState.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, gameState.height);
    ctx.stroke();
  }
  for (let y = 0; y < gameState.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(gameState.width, y);
    ctx.stroke();
  }
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, gameState.height);
  gradient.addColorStop(0, 'rgba(8, 23, 48, 0.84)');
  gradient.addColorStop(1, 'rgba(2, 8, 18, 1)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, gameState.width, gameState.height);
  ctx.fillStyle = 'rgba(52, 215, 255, 0.04)';
  for (let i = 0; i < 35; i++) {
    const x = (i * 60 + (Date.now() * 0.02)) % gameState.width;
    const y = (i * 42 + 160) % gameState.height;
    ctx.fillRect(x, y, 4, 24);
  }
}

function draw() {
  drawBackground();
  drawGrid();
  gameState.platforms.forEach(platform => {
    ctx.fillStyle = colors.platform;
    ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    ctx.strokeStyle = colors.platformEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(platform.x, platform.y, platform.w, platform.h);
  });

  gameState.enemies.forEach(enemy => {
    ctx.fillStyle = colors.enemy;
    ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
    ctx.fillStyle = '#21080a';
    ctx.fillRect(enemy.x + 6, enemy.y + 8, 6, 6);
    ctx.fillRect(enemy.x + enemy.w - 12, enemy.y + 8, 6, 6);
  });

  gameState.stars.forEach(star => {
    if (!star.collected) {
      ctx.fillStyle = colors.star;
      ctx.beginPath();
      ctx.moveTo(star.x, star.y - 12);
      ctx.lineTo(star.x + 6, star.y - 2);
      ctx.lineTo(star.x + 18, star.y - 2);
      ctx.lineTo(star.x + 9, star.y + 6);
      ctx.lineTo(star.x + 12, star.y + 18);
      ctx.lineTo(star.x, star.y + 10);
      ctx.lineTo(star.x - 12, star.y + 18);
      ctx.lineTo(star.x - 9, star.y + 6);
      ctx.lineTo(star.x - 18, star.y - 2);
      ctx.lineTo(star.x - 6, star.y - 2);
      ctx.closePath();
      ctx.fill();
    }
  });

  const current = levels[Math.min(gameState.level - 1, levels.length - 1)];
  ctx.fillStyle = colors.goal;
  ctx.fillRect(current.goal.x, current.goal.y, current.goal.w, current.goal.h);
  ctx.fillStyle = '#0f2515';
  ctx.fillRect(current.goal.x + 10, current.goal.y + 10, 20, 20);

  const bob = Math.sin(Date.now() * 0.01) * 2;
  ctx.fillStyle = player.color;
  ctx.fillRect(player.x, player.y + bob, player.width, player.height);
  ctx.fillStyle = '#031523';
  ctx.fillRect(player.x + 8, player.y + 12 + bob, 6, 8);
  ctx.fillRect(player.x + 20, player.y + 12 + bob, 6, 8);
  ctx.fillRect(player.x + 4, player.y + 28 + bob, 26, 4);

  drawParticles();
}

function setupInput() {
  window.addEventListener('keydown', event => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') gameState.keys.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') gameState.keys.right = true;
    if (event.code === 'ArrowUp' || event.code === 'Space' || event.code === 'KeyW') gameState.keys.jump = true;
  });
  window.addEventListener('keyup', event => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') gameState.keys.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') gameState.keys.right = false;
    if (event.code === 'ArrowUp' || event.code === 'Space' || event.code === 'KeyW') gameState.keys.jump = false;
  });

  leftBtn.addEventListener('touchstart', () => gameState.keys.left = true);
  leftBtn.addEventListener('touchend', () => gameState.keys.left = false);
  rightBtn.addEventListener('touchstart', () => gameState.keys.right = true);
  rightBtn.addEventListener('touchend', () => gameState.keys.right = false);
  jumpBtn.addEventListener('touchstart', () => gameState.keys.jump = true);
  jumpBtn.addEventListener('touchend', () => gameState.keys.jump = false);
}

startButton.addEventListener('click', () => {
  beginGame();
  if (window.innerWidth <= 760) touchControls.classList.remove('hidden');
});
retryButton.addEventListener('click', () => {
  gameState.lives = 3;
  gameState.score = 0;
  gameState.level = 1;
  gameState.isGameOver = false;
  gameState.isRunning = true;
  resetLevel();
  gameoverScreen.classList.add('hidden');
  updateUI();
  requestAnimationFrame(loop);
});
menuButton.addEventListener('click', () => {
  gameState.isRunning = false;
  gameState.isGameOver = false;
  introScreen.classList.remove('hidden');
  gameoverScreen.classList.add('hidden');
});

window.addEventListener('resize', () => {
  if (window.innerWidth <= 760) touchControls.classList.remove('hidden');
  else touchControls.classList.add('hidden');
});

function init() {
  savedLevelLabel.textContent = gameState.savedLevel;
  if (window.innerWidth <= 760) touchControls.classList.remove('hidden');
  setupInput();
  draw();
}

init();
