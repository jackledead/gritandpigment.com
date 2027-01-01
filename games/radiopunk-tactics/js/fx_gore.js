// games/radiopunk-tactics/js/fx_gore.js
// Full 64px stretched FX sprites, choppy stop-motion fire/smoke/acid/coil animations, projectile smoke & permanent gore decals
(function () {
  const MANIFEST = {
  "acid": [
    "/games/radiopunk-tactics/assets/fx/acid1a%20%28Custom%29.png"
  ],
  "bark": [
    "/games/radiopunk-tactics/assets/fx/bark_gib_00a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/bark_splinters_gib_01b%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/twig00a%20%28Custom%29.png"
  ],
  "blood": [
    "/games/radiopunk-tactics/assets/fx/blood1a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/blood2a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/blood3a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/blood4a%20%28Custom%29.png"
  ],
  "bolts": [
    "/games/radiopunk-tactics/assets/fx/bolts1b%20%28Custom%29.png"
  ],
  "bones": [
    "/games/radiopunk-tactics/assets/fx/bones_gib_00a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/bones_gib_01b%20%28Custom%29.png"
  ],
  "bullet_rifle": [
    "/games/radiopunk-tactics/assets/fx/carbine_bullet1a%20%28Custom%29.png"
  ],
  "bullet_pistol": [
    "/games/radiopunk-tactics/assets/fx/pipepistolprojectileimage1a%20%28Custom%29.png"
  ],
  "fire": [
    "/games/radiopunk-tactics/assets/fx/fire01a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/fire02a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/fire03a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/fire04a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/fire05a%20%28Custom%29.png"
  ],
  "firebomb": [
    "/games/radiopunk-tactics/assets/fx/firebomb%201a%20%28Custom%29.png"
  ],
  "meat": [
    "/games/radiopunk-tactics/assets/fx/meat00a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/meat01a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/meat02a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/meat03a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/meat04a%20%28Custom%29.png"
  ],
  "oil": [
    "/games/radiopunk-tactics/assets/fx/oil1a%20%28Custom%29.png"
  ],
  "rain": [
    "/games/radiopunk-tactics/assets/fx/RainDrop1b%20%28Custom%29.png"
  ],
  "smoke": [
    "/games/radiopunk-tactics/assets/fx/smoke01a%20%28Custom%29%20%281%29.png",
    "/games/radiopunk-tactics/assets/fx/smoke01a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/smoke02a%20%28Custom%29%20%281%29.png",
    "/games/radiopunk-tactics/assets/fx/smoke02a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/smoke03a%20%28Custom%29%20%281%29.png",
    "/games/radiopunk-tactics/assets/fx/smoke03a%20%28Custom%29.png"
  ],
  "snow": [
    "/games/radiopunk-tactics/assets/fx/Snow01a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/snowflakes004a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/snowflakes005a%20%28Custom%29.png",
    "/games/radiopunk-tactics/assets/fx/snowflakes006a%20%28Custom%29.png"
  ],
  "snow_mound": [
    "/games/radiopunk-tactics/assets/fx/SnowMound1a%20%28Custom%29.png"
  ],
  "zappy": [
    "/games/radiopunk-tactics/assets/fx/zappy00%20%28Custom%29.png"
  ]
};
  const CACHE = {};
  const activeFx = [];
  const weatherDrops = [];
  const pick = (a) => (a && a.length) ? a[(Math.random() * a.length) | 0] : "";

  function getImg(src) {
    if (!src) return null;
    const resolved = window.RPT_ASSET_URL ? window.RPT_ASSET_URL(src) : src;
    if (!CACHE[resolved]) {
      const im = new Image();
      im.onerror = () => { if (im._fellBack) return; im._fellBack = true; if (resolved !== src) im.src = src; };
      im.src = resolved;
      CACHE[resolved] = im;
    }
    return CACHE[resolved];
  }

  function preload(isLowSpec) {
    if (window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowPreload) return;
    const groups = isLowSpec
      ? ["blood", "meat", "bones", "bark", "bolts", "oil", "fire", "smoke", "firebomb", "zappy", "bullet_rifle", "bullet_pistol"]
      : Object.keys(MANIFEST);
    for (const g of groups) for (const u of (MANIFEST[g] || [])) getImg(u);
  }

  function inferDmgType(wepName, srcUnit) {
    const low = String(wepName || "").toLowerCase();
    if (low.includes("fire") || low.includes("burn") || low.includes("adrenal") || low.includes("barrel") || low.includes("boom")) return "Fire";
    if (low.includes("acid") || low.includes("tar") || low.includes("poison") || low.includes("chem")) return "Acid";
    if (low.includes("static") || low.includes("jolt") || low.includes("coil") || low.includes("electric") || low.includes("shock")) return "Electric";
    if (low.includes("frost") || low.includes("cold") || low.includes("ice")) return "Cold";
    if (low.includes("bow") || low.includes("sword") || low.includes("knife") || low.includes("axe") || low.includes("pipe") ||
        low.includes("hammer") || low.includes("spear") || low.includes("bite") || low.includes("claw") || low.includes("limb") ||
        low.includes("fists") || low.includes("skull") || low.includes("boomerang") || low.includes("shuriken") || low.includes("fall") ||
        low.includes("thorns") || low.includes("vine")) return "Physical";
    if (srcUnit && srcUnit.isFeral) return "Physical";
    return "Bullet";
  }

  // Bulletproof persistent decal stamp (if image hasn't decoded yet, stamps cleanly on onload!)
  function stampDecal(decalCtx, padX, padY, worldX, worldY, url, scale, rotRad, alpha, onDone) {
    if (window.RPT_BOOT_PROFILE && !window.RPT_BOOT_PROFILE.allowDecalCanvas) return;
    if (!decalCtx || !url) return;
    const drawNow = (im) => {
      const w = Math.min(56, Math.max(24, im.naturalWidth * (scale || 0.58)));
      const h = w * (im.naturalHeight / Math.max(1, im.naturalWidth));
      decalCtx.save();
      decalCtx.imageSmoothingEnabled = false;
      decalCtx.globalAlpha = alpha ?? 0.94;
      decalCtx.translate(padX + worldX, padY + worldY);
      if (rotRad) decalCtx.rotate(rotRad);
      decalCtx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
      decalCtx.restore();
      if (onDone) onDone();
    };
    const im = getImg(url);
    if (!im) return;
    if (im.complete && im.naturalWidth > 0) drawNow(im);
    else im.addEventListener("load", () => { if (im.naturalWidth > 0) drawNow(im); }, { once: true });
  }

  function stampBiomeExtras(terrainCtx, padX, padY, worldX, worldY, biomeId) {
    /* snowmounds disabled */ if (false) {
      stampDecal(terrainCtx, padX, padY, worldX, worldY - 2, pick(MANIFEST.snow_mound), 0.52, 0, 0.85);
    }
  }

  function spawnSpriteBurst(wx, wy, urls, count, opts) {
    if (!urls || !urls.length || count <= 0) return;
    opts = opts || {};
    const maxCap = opts.low ? 26 : 90;
    for (let i = 0; i < count; i++) {
      if (activeFx.length >= maxCap) activeFx.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speedMin ?? 0.6) + Math.random() * (opts.speedVar ?? 2.4);
      activeFx.push({
        x: wx + (Math.random() - 0.5) * 12,
        y: wy + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (opts.lift ?? 1.6),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        frames: opts.animate ? urls : [pick(urls)],
        stepMs: opts.stepMs || 150,
        life: (opts.life || 24) + ((Math.random() * 10) | 0),
        maxLife: opts.life || 24,
        size: (opts.size || 28) + ((Math.random() * 10) | 0),
        grav: opts.grav ?? 0.14,
      });
    }
  }

  function emitSmokePuff(wx, wy, low) {
    if (!MANIFEST.smoke.length) return;
    spawnSpriteBurst(wx, wy, MANIFEST.smoke, 1, {
      animate: true, stepMs: 170, size: low ? 18 : 24, life: 16, speedMin: 0.1, speedVar: 0.4, lift: 0.4, grav: -0.04, low,
    });
  }

  function emitBurstRing(wx, wy, color, low) {
    const count = low ? 3 : 6;
    if (color === "yellow" || color === "red") {
      spawnSpriteBurst(wx, wy, MANIFEST.fire, count, { animate: true, stepMs: 110, size: 36, life: 28, speedVar: 2.8, grav: -0.04, low });
      spawnSpriteBurst(wx, wy - 6, MANIFEST.smoke, low ? 2 : 5, { animate: true, stepMs: 160, size: 38, life: 34, speedVar: 2.0, grav: -0.06, low });
      if (color === "red") spawnSpriteBurst(wx, wy, MANIFEST.blood, low ? 2 : 5, { size: 34, life: 24, speedVar: 3.0, low });
    } else if (color === "black" || color === "green") {
      spawnSpriteBurst(wx, wy, MANIFEST.acid, count, { size: 34, life: 26, speedVar: 2.5, low });
      spawnSpriteBurst(wx, wy - 6, MANIFEST.smoke, low ? 2 : 4, { animate: true, stepMs: 160, size: 34, life: 30, grav: -0.05, low });
    } else if (color === "blue") {
      spawnSpriteBurst(wx, wy, MANIFEST.zappy, count, { size: 36, life: 22, speedVar: 2.6, grav: 0, low });
    }
  }

  function emitImpactMess(params) {
    const { wx, wy, dmgType, dmg, targetKind, species, isKill, isLow, terrainCtx, padX, padY } = params;
    const jx = () => (Math.random() - 0.5) * 26;
    const jy = () => (Math.random() - 0.5) * 16;

    if (targetKind === "unit") {
      const isSkeletal = String(species || "").toLowerCase().includes("undead");
      const isBat = String(species || "").toLowerCase().includes("jolt bat");
      if (!isSkeletal) {
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.blood), isKill ? 0.68 : 0.48, Math.random() * 6.28, 0.94, params.onDecal);
        /* small gibs on non-lethal hit */
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 3, pick(MANIFEST.meat), isKill ? 0.54 : 0.30, Math.random() * 6.28, 0.90, params.onDecal);
        if (isKill || dmg >= 11) {
          stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 5, pick(MANIFEST.blood), 0.62, Math.random() * 6.28, 0.92, params.onDecal);
          stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 3, pick(MANIFEST.meat), 0.56, Math.random() * 6.28, 0.96, params.onDecal);
        }
        if (isKill) {
          for (let i = 0; i < 3; i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.meat), 0.58, Math.random() * 6.28, 0.96, params.onDecal);
          for (let i = 0; i < 2; i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 5, pick(MANIFEST.bones), 0.54, Math.random() * 6.28, 0.95, params.onDecal);
        }
      } else {
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bones), isKill ? 0.62 : 0.46, Math.random() * 6.28, 0.96, params.onDecal);
      }
      if (dmgType === "Acid" || dmgType === "Chemical") stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.acid), 0.54, Math.random() * 6.28, 0.88, params.onDecal);

      // Even Pi gets punchy scaled-down live bursts!
      const mult = isLow ? 0.5 : 1;
      if (!isSkeletal) spawnSpriteBurst(wx, wy - 6, MANIFEST.blood, Math.max(1, Math.round((isKill ? 6 : 3) * mult)), { size: 28, life: 20, low: isLow });
      if (!isSkeletal) spawnSpriteBurst(wx, wy - 8, MANIFEST.meat, Math.max(1, Math.round((isKill ? 4 : 1) * mult)), { size: isKill ? 26 : 16, life: isKill ? 26 : 16, lift: 2.2, low: isLow });
      if (isKill) spawnSpriteBurst(wx, wy - 8, MANIFEST.bones, Math.max(1, Math.round((isSkeletal ? 5 : 2) * mult)), { size: 24, life: 26, lift: 2.2, low: isLow });
      if (dmgType === "Electric" || isBat) spawnSpriteBurst(wx, wy - 8, MANIFEST.zappy, Math.max(1, Math.round(3 * mult)), { size: 32, life: 18, grav: 0, low: isLow });
      if (dmgType === "Fire" || dmgType === "Burn") spawnSpriteBurst(wx, wy - 8, MANIFEST.fire, Math.max(1, Math.round(3 * mult)), { animate: true, stepMs: 120, size: 30, life: 24, grav: -0.05, low: isLow });
      if (dmgType === "Acid" || dmgType === "Chemical") spawnSpriteBurst(wx, wy - 6, MANIFEST.acid, Math.max(1, Math.round(3 * mult)), { size: 26, life: 22, low: isLow });
      return;
    }

    if (targetKind === "tree") {
      for (let i = 0; i < (isKill ? 3 : 1); i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bark), 0.62, Math.random() * 6.28, 0.96, params.onDecal);
      spawnSpriteBurst(wx, wy - 10, MANIFEST.bark, isKill ? (isLow ? 3 : 6) : 2, { size: 28, life: 26, lift: 2.5, low: isLow });
      if (dmgType === "Fire" || dmgType === "Burn") {
        spawnSpriteBurst(wx, wy - 12, MANIFEST.fire, isLow ? 2 : 4, { animate: true, stepMs: 130, size: 32, life: 24, grav: -0.04, low: isLow });
        spawnSpriteBurst(wx, wy - 16, MANIFEST.smoke, isLow ? 1 : 3, { animate: true, stepMs: 160, size: 34, life: 30, grav: -0.05, low: isLow });
      }
    } else if (targetKind === "car" || targetKind === "drum" || targetKind === "coil" || targetKind === "crate") {
      if (targetKind === "car" || targetKind === "drum") stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.oil), 0.64, Math.random() * 6.28, 0.90, params.onDecal);
      if (targetKind !== "drum") stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bolts), 0.56, Math.random() * 6.28, 0.94, params.onDecal);
      if (targetKind === "coil" || dmgType === "Electric") spawnSpriteBurst(wx, wy - 8, MANIFEST.zappy, isKill ? (isLow ? 2 : 5) : 2, { size: 34, life: 20, grav: 0, low: isLow });
      if (isKill && (targetKind === "car" || targetKind === "drum")) {
        spawnSpriteBurst(wx, wy - 10, MANIFEST.fire, isLow ? 2 : 5, { animate: true, stepMs: 110, size: 38, life: 28, grav: -0.05, low: isLow });
        spawnSpriteBurst(wx, wy - 14, MANIFEST.smoke, isLow ? 2 : 5, { animate: true, stepMs: 160, size: 42, life: 36, grav: -0.07, low: isLow });
      }
      spawnSpriteBurst(wx, wy - 6, MANIFEST.bolts, isKill ? (isLow ? 2 : 4) : 1, { size: 24, life: 22, lift: 2.2, low: isLow });
    }
  }

  function stepAndDrawFx(ctx, tNow) {
    for (let i = activeFx.length - 1; i >= 0; i--) {
      const fx = activeFx[i];
      fx.x += fx.vx; fx.y += fx.vy; fx.vy += fx.grav; fx.rot += fx.vrot; fx.life--;
      const fIdx = Math.floor(tNow / fx.stepMs) % fx.frames.length;
      const im = getImg(fx.frames[fIdx]);
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (fx.life / fx.maxLife) * 1.4);
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.rot);
        const h = fx.size * (im.naturalHeight / Math.max(1, im.naturalWidth));
        ctx.drawImage(im, -fx.size * 0.5, -h * 0.5, fx.size, h);
        ctx.restore();
      }
      if (fx.life <= 0) activeFx.splice(i, 1);
    }
  }

  // Choppy stepped animations for ambient world hazards (fire, smoke, acid, radio coils!)
  function drawAnimatedFireAt(ctx, cx, cy, tNow, seed, showSmoke) {
    const fires = MANIFEST.fire;
    if (!fires.length) return;
    const step = Math.floor(tNow / 200);
    const im = getImg(fires[(step + seed) % fires.length]);
    if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, cx - 18, cy - 28, 36, 36);
    if (showSmoke && MANIFEST.smoke.length) {
      const sIdx = Math.floor(tNow / 280) + seed;
      const sm = getImg(MANIFEST.smoke[sIdx % MANIFEST.smoke.length]);
      if (sm && sm.complete && sm.naturalWidth > 0) {
        const drift = (sIdx % 3) * 4;
        ctx.save(); ctx.globalAlpha = 0.62; ctx.drawImage(sm, cx - 15, cy - 42 - drift, 30, 30); ctx.restore();
      }
    }
  }

  function drawAnimatedSmokeAt(ctx, cx, cy, tNow, seed) {
    if (!MANIFEST.smoke.length) return;
    const sIdx = Math.floor(tNow / 290) + seed;
    const sm = getImg(MANIFEST.smoke[sIdx % MANIFEST.smoke.length]);
    if (sm && sm.complete && sm.naturalWidth > 0) {
      const drift = (sIdx % 4) * 4;
      ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(sm, cx - 16, cy - 36 - drift, 32, 32); ctx.restore();
    }
  }

  function drawAnimatedAcidAt(ctx, cx, cy, tNow, seed) {
    if (!MANIFEST.acid.length) return;
    const step = (Math.floor(tNow / 340) + seed) % 3;
    const im = getImg(MANIFEST.acid[0]);
    if (im && im.complete && im.naturalWidth > 0) {
      const w = 26 + step * 3, h = 20 + (2 - step) * 2;
      ctx.save(); ctx.globalAlpha = 0.72; ctx.drawImage(im, cx - w * 0.5, cy - h * 0.5, w, h); ctx.restore();
    }
  }

  function drawCoilZapAt(ctx, cx, cy, tNow, seed) {
    if (!MANIFEST.zappy.length) return;
    const tick = Math.floor(tNow / 180) + seed;
    if (tick % 4 !== 0) return; // Crackles intermittently
    const im = getImg(MANIFEST.zappy[tick % MANIFEST.zappy.length]);
    if (im && im.complete && im.naturalWidth > 0) {
      ctx.save(); ctx.globalAlpha = 0.88; ctx.drawImage(im, cx - 16, cy - 28, 32, 32); ctx.restore();
    }
  }

  function drawWeatherScreen(ctx, tNow, biomeId, viewW, viewH, lowMode) {
    if (lowMode) return;
    const isFrozen = biomeId === "frozen", isMarsh = biomeId === "marsh";
    if (!isFrozen && !isMarsh) return;
    const pool = isFrozen ? MANIFEST.snow : MANIFEST.rain;
    if (!pool.length) return;
    const targetN = isFrozen ? 16 : 18;
    while (weatherDrops.length < targetN) {
      weatherDrops.push({
        x: Math.random() * viewW, y: Math.random() * viewH,
        vx: isFrozen ? -0.5 : -0.7, vy: isFrozen ? 1.0 : 3.6,
        url: pick(pool), sz: isFrozen ? 22 : 16,
      });
    }
    const dtScale = Math.min(2.5, Math.max(0.4, (tNow - (weatherDrops._lastT || tNow)) / 16.6));
    weatherDrops._lastT = tNow;
    ctx.save();
    ctx.globalAlpha = isFrozen ? 0.68 : 0.50;
    for (const d of weatherDrops) {
      d.x = (d.x + d.vx * dtScale + viewW) % viewW;
      d.y = (d.y + d.vy * dtScale) % viewH;
      const im = getImg(d.url);
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.drawImage(im, Math.round(d.x / 2) * 2, Math.round(d.y / 2) * 2, d.sz, d.sz);
      }
    }
    ctx.restore();
  }

  function drawProjectileSprite(ctx, tr, t1) {
    const px = tr.x0 + (tr.x1 - tr.x0) * t1;
    let py = tr.y0 + (tr.y1 - tr.y0) * t1;
    if (tr.arc) py -= Math.sin(t1 * Math.PI) * 34; // Lobbed firebomb arc!
    const list = tr.proj === "firebomb" ? MANIFEST.firebomb
      : tr.proj === "pistol" ? MANIFEST.bullet_pistol
      : MANIFEST.bullet_rifle;
    const im = list.length ? getImg(list[0]) : null;
    if (im && im.complete && im.naturalWidth > 0) {
      const ang = tr.proj === "firebomb" ? (t1 * 8) : Math.atan2(tr.y1 - tr.y0, tr.x1 - tr.x0);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      const sz = tr.proj === "firebomb" ? 28 : 24;
      ctx.drawImage(im, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    }
    return false;
  }

  window.RPTFxGore = {
    MANIFEST, preload, inferDmgType, stampDecal, stampBiomeExtras,
    emitSmokePuff, emitBurstRing, emitImpactMess, stepAndDrawFx,
    drawAnimatedFireAt, drawAnimatedSmokeAt, drawAnimatedAcidAt, drawCoilZapAt,
    drawWeatherScreen, drawProjectileSprite,
    clearFx: () => { activeFx.length = 0; },
    clearCache: () => { Object.keys(CACHE).forEach((k) => delete CACHE[k]); },
    hasActiveFx: () => activeFx.length > 0,
  };
})();
