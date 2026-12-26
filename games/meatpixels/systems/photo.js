/**
 * MEAT PIXELS - systems/photo.js
 * Photo-to-simulation: color-matching, volatile element limiting,
 * image upload handler.
 * Depends on: data/constants.js, core/engine.js
 */

function processImage(img) {
  let off = document.createElement('canvas');
  off.width = engine.COLS; off.height = engine.ROWS;
  let oCtx = off.getContext('2d', { willReadFrequently: true });

  let ir = img.width / img.height, cr = engine.COLS / engine.ROWS;
  let dw = engine.COLS, dh = engine.ROWS, ox = 0, oy = 0;
  if (ir > cr) { dw = engine.ROWS * ir; ox = (engine.COLS - dw) / 2; }
  else          { dh = engine.COLS / ir; oy = (engine.ROWS - dh) / 2; }

  oCtx.fillStyle = '#050202';
  oCtx.fillRect(0, 0, engine.COLS, engine.ROWS);
  oCtx.drawImage(img, ox, oy, dw, dh);
  let id = oCtx.getImageData(0, 0, engine.COLS, engine.ROWS);
  engine.ghostData = id.data;
  engine.clearCanvas();

  // Elements to skip entirely
  const EX = [EMPTY, BULLET, SPARK];
  // Volatile / dangerous elements — cap at 10% of canvas
  const PV = [FIRE, LAVA, BOMB, ACID, CORRUPT, GAS, ZOMBIE, XENO, MYCELIUM, PLASMA, DARK_PLASMA, TROOPER, AUTOMATON, COLONY];
  // Safe fallback elements
  const SAFE = [SAND, WATER, PLANT, METAL, GLASS, MEAT, BONE, SEED, CRYSTAL, NEURAL, BLOOD, SLUDGE, ICE, GLACITE, CARBON];

  let vCount = 0, maxV = engine.COLS * engine.ROWS * 0.1;

  for (let i = 0; i < id.data.length; i += 4) {
    let r = id.data[i], g = id.data[i + 1], b = id.data[i + 2], a = id.data[i + 3];
    if (a < 128 || (r < 20 && g < 20 && b < 20)) continue;

    // Find closest element by color distance
    let cT = MEAT, mD = Infinity;
    Object.entries(ELEMENTS).forEach(([sId, def]) => {
      let pId = parseInt(sId);
      if (EX.includes(pId)) return;
      let dst = (r - def.color[0]) ** 2 + (g - def.color[1]) ** 2 + (b - def.color[2]) ** 2;
      if (dst < mD) { mD = dst; cT = pId; }
    });

    let fT = cT;
    if (PV.includes(cT)) {
      if (vCount >= maxV || mD > 2500) {
        // Too many volatile or poor color match → use safest similar
        let csT = SAND, msD = Infinity;
        SAFE.forEach(sId => {
          let c = ELEMENTS[sId].color;
          let dst = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
          if (dst < msD) { msD = dst; csT = sId; }
        });
        fT = csT;
      } else { vCount++; }
    }

    engine.setIndex(i / 4, fT, r, g, b);
  }
}

function handleImageUpload(e) {
  let file = e.target.files[0]; if (!file) return;
  let reader = new FileReader();
  reader.onload = evt => {
    let img = new Image();
    img.onload = () => {
      startGame('photo');
      processImage(img);
      document.getElementById('photo-modal').style.display = 'flex';
      engine.isPaused = true;
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}
