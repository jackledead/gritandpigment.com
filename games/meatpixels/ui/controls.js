/**
 * MEAT PIXELS - ui/controls.js
 * Top-bar button handlers: pause, weather, menu, start game, photo modal.
 * Depends on: data/constants.js, core/engine.js
 */

function togglePause() {
  engine.isPaused = !engine.isPaused;
  let btn = document.getElementById('pauseBtn');
  btn.innerHTML = engine.isPaused ? '&#9654; PLAY' : '&#9208; PAUSE';
  if (engine.isPaused) btn.classList.add('active');
  else btn.classList.remove('active');
}

function cycleWeather() {
  engine.weatherIdx = (engine.weatherIdx + 1) % WEATHER_TYPES.length;
  let wt = WEATHER_TYPES[engine.weatherIdx];
  document.getElementById('weatherBtn').innerHTML = `${wt.icon} ${wt.label}`;
}

function returnToMenu() {
  document.getElementById('game-ui').style.display = 'none';
  document.getElementById('menu').style.display    = 'flex';
  engine.isPaused = true;
}

function startGame(mode) {
  document.getElementById('menu').style.display    = 'none';
  document.getElementById('game-ui').style.display = 'block';
  config.scale = parseInt(document.getElementById('scaleSlider').value) || 4;
  initEngine(mode);
  engine.isPaused = false;
  document.getElementById('pauseBtn').innerHTML = '&#9208; PAUSE';
  document.getElementById('pauseBtn').classList.remove('active');
}

function closePhotoModal() {
  document.getElementById('photo-modal').style.display = 'none';
  engine.isPaused = false;
}

window.addEventListener('resize', () => {
  if (document.getElementById('game-ui').style.display === 'block') initEngine(engine.mode);
});
