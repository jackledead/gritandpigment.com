/**
 * MEAT PIXELS - ui/palette.js
 * Builds the scrollable element picker in the bottom bar.
 * Depends on: data/constants.js, core/engine.js
 */

function buildPaletteUI() {
  const container = document.getElementById('palette-container');
  container.innerHTML = '';

  PALETTE_ORDER.forEach(id => {
    let el  = ELEMENTS[id];
    let btn = document.createElement('button');
    btn.className = `elem-btn ${engine.brush.element === id ? 'active' : ''}`;

    let c1 = `rgb(${el.color[0]},${el.color[1]},${el.color[2]})`;
    let c2 = el.accentColor
      ? `rgb(${el.accentColor[0]},${el.accentColor[1]},${el.accentColor[2]})`
      : c1;

    btn.innerHTML = `
      <div class="color-swatch" style="background: linear-gradient(135deg, ${c1} 50%, ${c2} 50%)"></div>
      <span class="elem-label">${el.name}</span>
    `;

    btn.onclick = () => {
      engine.brush.element = id;
      document.querySelectorAll('.elem-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    };

    container.appendChild(btn);
  });
}
