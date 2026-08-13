'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const SKIN_PALETTES = {
  retro:  ['#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#7986cb', '#ffb74d'],
  neon:   ['#00e5ff', '#faff00', '#e040fb', '#39ff14', '#ff1744', '#5c6bff', '#ff9100'],
  pastel: ['#a8dadc', '#ffe8a3', '#d8bfd8', '#b5e2b5', '#f4a6a6', '#b8c6f0', '#f6c99a'],
  pixel:  ['#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#7986cb', '#ffb74d'],
};

const SKIN_GRID_COLORS = {
  retro: '#22222e',
  neon: '#0a2a33',
  pastel: '#3a3a4a',
  pixel: '#22222e',
};

const SKINS = Object.keys(SKIN_PALETTES);

let currentSkin = localStorage.getItem('tetrisSkin') || 'retro';
if (!SKIN_PALETTES[currentSkin]) currentSkin = 'retro';

let COLORS = [null, ...SKIN_PALETTES[currentSkin]];

function setSkin(skin) {
  if (!SKIN_PALETTES[skin]) return;
  currentSkin = skin;
  COLORS = [null, ...SKIN_PALETTES[skin]];
  localStorage.setItem('tetrisSkin', skin);
  document.body.setAttribute('data-skin', skin);
  if (skinSelect) skinSelect.value = skin;
  if (board) draw();
  if (next) drawNext();
}

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const RECORDS_KEY = 'tetris-records';
const BEST_COMBO_KEY = 'tetris-best-combo';
const BEST_LINES_KEY = 'tetris-best-lines';
const MAX_RECORDS = 5;

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const holdCanvas = document.getElementById('hold-canvas');
const holdCtx = holdCanvas.getContext('2d');
const holdSection = document.getElementById('hold-section');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const overlayStats = document.getElementById('overlay-stats');
const restartBtn = document.getElementById('restart-btn');
const newRecordForm = document.getElementById('new-record-form');
const playerNameInput = document.getElementById('player-name-input');
const gameoverRecordsList = document.getElementById('gameover-records-list');
const gameoverBestStats = document.getElementById('gameover-best-stats');
const startOverlay = document.getElementById('start-overlay');
const startRecordsList = document.getElementById('start-records-list');
const startBestStats = document.getElementById('start-best-stats');
const playBtn = document.getElementById('play-btn');
const resetRecordsStartBtn = document.getElementById('reset-records-start');
const resetRecordsGameoverBtn = document.getElementById('reset-records-gameover');
const skinSelect = document.getElementById('skin-select');

const pauseOverlay = document.getElementById('pause-overlay');
const pauseMenuView = document.getElementById('pause-menu');
const pauseControlsView = document.getElementById('pause-controls');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const showControlsBtn = document.getElementById('show-controls-btn');
const backBtn = document.getElementById('back-btn');
const levelDownBtn = document.getElementById('level-down-btn');
const levelUpBtn = document.getElementById('level-up-btn');
const levelSelectValue = document.getElementById('level-select-value');

const MIN_START_LEVEL = 1;
const MAX_START_LEVEL = 15;

let board, current, next, score, lines, level, combo, maxCombo, paused, gameOver, lastTime, dropAccum, dropInterval, animId, startLevel, hold, holdUsed;

function loadRecords() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECORDS_KEY));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecords(records) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

function qualifiesForRecords(points) {
  const records = loadRecords();
  return records.length < MAX_RECORDS || points > records[records.length - 1].score;
}

function addRecord(name, points) {
  const records = loadRecords();
  records.push({ name: name || 'AAA', score: points });
  records.sort((a, b) => b.score - a.score);
  records.splice(MAX_RECORDS);
  saveRecords(records);
  return records;
}

function resetRecords() {
  localStorage.removeItem(RECORDS_KEY);
  localStorage.removeItem(BEST_COMBO_KEY);
  localStorage.removeItem(BEST_LINES_KEY);
  renderRecords(startRecordsList, startBestStats);
  renderRecords(gameoverRecordsList, gameoverBestStats);
}

function getBestCombo() {
  return Number(localStorage.getItem(BEST_COMBO_KEY)) || 0;
}

function getBestLines() {
  return Number(localStorage.getItem(BEST_LINES_KEY)) || 0;
}

function updateBestStats(finalLines, finalMaxCombo) {
  if (finalMaxCombo > getBestCombo()) localStorage.setItem(BEST_COMBO_KEY, String(finalMaxCombo));
  if (finalLines > getBestLines()) localStorage.setItem(BEST_LINES_KEY, String(finalLines));
}

function renderRecords(listEl, statsEl, highlightScore) {
  const records = loadRecords();
  listEl.innerHTML = '';
  if (!records.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Sin récords todavía';
    listEl.appendChild(li);
  } else {
    let highlighted = false;
    records.forEach((r, i) => {
      const li = document.createElement('li');
      if (!highlighted && highlightScore != null && r.score === highlightScore) {
        li.classList.add('highlight');
        highlighted = true;
      }
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = `${i + 1}.`;
      const name = document.createElement('span');
      name.className = 'rname';
      name.textContent = r.name;
      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'rscore';
      scoreSpan.textContent = r.score.toLocaleString();
      li.append(rank, name, scoreSpan);
      listEl.appendChild(li);
    });
  }
  statsEl.textContent = `Mejor combo: ${getBestCombo()}  ·  Máx. líneas: ${getBestLines()}`;
}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function makePiece(type) {
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function randomPiece() {
  return makePiece(Math.floor(Math.random() * 7) + 1);
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
  return cleared;
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  const cleared = clearLines();
  if (cleared > 0) {
    combo++;
    if (combo > maxCombo) maxCombo = combo;
  } else {
    combo = 0;
  }
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  holdUsed = false;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
  drawHold();
}

function holdPiece() {
  if (!current || paused || gameOver || holdUsed) return;
  const heldType = current.type;
  if (hold === null) {
    hold = heldType;
    current = next;
    next = randomPiece();
    drawNext();
  } else {
    const swapType = hold;
    hold = heldType;
    current = makePiece(swapType);
  }
  holdUsed = true;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawHold();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function shadeColor(hex, percent) {
  const num = parseInt(hex.slice(1), 16);
  let r = (num >> 16) + percent;
  let g = ((num >> 8) & 0x00ff) + percent;
  let b = (num & 0x0000ff) + percent;
  r = Math.min(255, Math.max(0, r));
  g = Math.min(255, Math.max(0, g));
  b = Math.min(255, Math.max(0, b));
  return '#' + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
}

function roundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  const px = x * size;
  const py = y * size;
  context.globalAlpha = alpha ?? 1;

  switch (currentSkin) {
    case 'neon': {
      context.save();
      context.shadowColor = color;
      context.shadowBlur = 14;
      context.fillStyle = color;
      context.fillRect(px + 3, py + 3, size - 6, size - 6);
      context.restore();
      context.strokeStyle = color;
      context.lineWidth = 1.5;
      context.strokeRect(px + 1.5, py + 1.5, size - 3, size - 3);
      break;
    }
    case 'pastel': {
      const r = Math.max(3, size * 0.2);
      roundRectPath(context, px + 1.5, py + 1.5, size - 3, size - 3, r);
      context.fillStyle = color;
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.4)';
      roundRectPath(context, px + 1.5, py + 1.5, size - 3, (size - 3) / 2, r);
      context.fill();
      break;
    }
    case 'pixel': {
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      const dark = shadeColor(color, -30);
      const cell = (size - 2) / 4;
      context.fillStyle = dark;
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          if ((i + j) % 2 === 0) {
            context.fillRect(px + 1 + i * cell, py + 1 + j * cell, cell, cell);
          }
        }
      }
      context.strokeStyle = 'rgba(0,0,0,0.5)';
      context.lineWidth = 1;
      context.strokeRect(px + 1, py + 1, size - 2, size - 2);
      break;
    }
    default: { // retro
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(px + 1, py + 1, size - 2, 4);
    }
  }
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = SKIN_GRID_COLORS[currentSkin] || '#22222e';
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function drawHold() {
  const NB = 30;
  holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
  holdSection.classList.toggle('hold-locked', holdUsed);
  if (hold === null) return;
  const shape = PIECES[hold];
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(holdCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  updateBestStats(lines, maxCombo);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlayStats.textContent = `Líneas: ${lines}  ·  Combo máx.: ${maxCombo}`;
  overlayStats.classList.remove('hidden');

  if (qualifiesForRecords(score)) {
    newRecordForm.classList.remove('hidden');
    playerNameInput.value = '';
    gameoverRecordsList.parentElement.classList.add('hidden');
    setTimeout(() => playerNameInput.focus(), 0);
  } else {
    newRecordForm.classList.add('hidden');
    gameoverRecordsList.parentElement.classList.remove('hidden');
    renderRecords(gameoverRecordsList, gameoverBestStats);
  }

  overlay.classList.remove('hidden');
}

function showPauseMenu() {
  pauseMenuView.classList.remove('hidden');
  pauseControlsView.classList.add('hidden');
}

function togglePause() {
  if (!current || gameOver) return;
  paused = !paused;
  if (!paused) {
    pauseOverlay.classList.add('hidden');
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    levelSelectValue.textContent = startLevel;
    showPauseMenu();
    pauseOverlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  document.body.setAttribute('data-skin', currentSkin);
  if (skinSelect) skinSelect.value = currentSkin;
  board = createBoard();
  score = 0;
  lines = 0;
  level = startLevel;
  combo = 0;
  maxCombo = 0;
  paused = false;
  gameOver = false;
  hold = null;
  holdUsed = false;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  startOverlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
  if (!current || paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
    case 'KeyC':
    case 'ShiftLeft':
    case 'ShiftRight':
      holdPiece();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

resumeBtn.addEventListener('click', togglePause);
pauseRestartBtn.addEventListener('click', init);
showControlsBtn.addEventListener('click', () => {
  pauseMenuView.classList.add('hidden');
  pauseControlsView.classList.remove('hidden');
});
backBtn.addEventListener('click', showPauseMenu);
levelDownBtn.addEventListener('click', () => {
  startLevel = Math.max(MIN_START_LEVEL, startLevel - 1);
  levelSelectValue.textContent = startLevel;
});
levelUpBtn.addEventListener('click', () => {
  startLevel = Math.min(MAX_START_LEVEL, startLevel + 1);
  levelSelectValue.textContent = startLevel;
});

startLevel = 1;

playBtn.addEventListener('click', init);

newRecordForm.addEventListener('submit', e => {
  e.preventDefault();
  addRecord(playerNameInput.value.trim(), score);
  newRecordForm.classList.add('hidden');
  gameoverRecordsList.parentElement.classList.remove('hidden');
  renderRecords(gameoverRecordsList, gameoverBestStats, score);
  renderRecords(startRecordsList, startBestStats);
});

function confirmResetRecords() {
  if (confirm('¿Seguro que quieres resetear todos los récords?')) {
    resetRecords();
  }
}

resetRecordsStartBtn.addEventListener('click', confirmResetRecords);
resetRecordsGameoverBtn.addEventListener('click', confirmResetRecords);

renderRecords(startRecordsList, startBestStats);

if (skinSelect) {
  skinSelect.value = currentSkin;
  skinSelect.addEventListener('change', e => setSkin(e.target.value));
}
document.body.setAttribute('data-skin', currentSkin);
