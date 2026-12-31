// games/radiopunk-tactics/js/fx_gore.js
// Real hand-drawn FX, choppy stop-motion fire/smoke/weather, destruction profiles & baked permanent gore/debris decals
(function () {
  // Auto-populated from assets/fx/ by patch_tactics_v7_gore_resists_opt.py
  const MANIFEST = {
    acid: [], bark: [], blood: [], bolts: [], bones: [],
    bullet_rifle: [], bullet_pistol: [], fire: [], firebomb: [],
    meat: [], oil: [], rain: [], smoke: [], snow: [], snow_mound: [], zappy: [],
  };

  const CACHE = {};
  const activeFx = []; // Choppy stepped visual bursts: { x, y, vx, vy, rot, vrot, frames[], fps, life, maxLife, scale, grav, spin }
  const weatherDrops = [];

  const pick = (a) => (a && a.length) ? a[(Math.random() * a.length) | 0] : "";

  function getImg(src) {
    if (!src) return null;
    if (!CACHE[src]) {
      const im = new Image();
      im.src = src;
      CACHE[src] = im;
    }
    return CACHE[src];
  }

  function preload(isLowSpec) {
    const groups = isLowSpec
      ? ["blood", "meat", "bones", "bark", "bolts", "oil", "fire", "zappy", "bullet_rifle"]
      : Object.keys(MANIFEST);
    for (const g of groups) {
      for (const u of (MANIFEST[g] || [])) getImg(u);
    }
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

  // Stamp persistent gore/debris straight onto terrainCv (0 ongoing FPS cost!)
  function stampDecal(terrainCtx, padX, padY, worldX, worldY, url, scale, rotRad, alpha) {
    if (!terrainCtx || !url) return;
    const im = getImg(url);
    if (!im || !im.complete || im.naturalWidth === 0) return;
    const w = Math.min(34, Math.max(12, im.naturalWidth * (scale || 0.35)));
    const h = w * (im.naturalHeight / Math.max(1, im.naturalWidth));
    terrainCtx.save();
    terrainCtx.globalAlpha = alpha ?? 0.92;
    terrainCtx.translate(padX + worldX, padY + worldY);
    if (rotRad) terrainCtx.rotate(rotRad);
    terrainCtx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
    terrainCtx.restore();
  }

  function spawnSpriteBurst(wx, wy, urls, count, opts) {
    if (!urls || !urls.length) return;
    opts = opts || {};
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speedMin ?? 0.6) + Math.random() * (opts.speedVar ?? 2.2);
      activeFx.push({
        x: wx + (Math.random() - 0.5) * 10,
        y: wy + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (opts.lift ?? 1.4),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        frames: opts.animate ? urls : [pick(urls)],
        stepMs: opts.stepMs || 140, // Choppy stop-motion feel (not overly smooth!)
        life: (opts.life || 20) + ((Math.random() * 10) | 0),
        maxLife: opts.life || 20,
        size: (opts.size || 20) + ((Math.random() * 6) | 0),
        grav: opts.grav ?? 0.14,
      });
    }
  }

  // Formula: DamageType x TargetProfile -> Live choppy FX + Persistent Terrain Decals
  function emitImpactMess(params) {
    const { wx, wy, dmgType, dmg, targetKind, species, isKill, isLow, terrainCtx, padX, padY } = params;
    const jx = () => (Math.random() - 0.5) * 20;
    const jy = () => (Math.random() - 0.5) * 12;

    if (targetKind === "unit") {
      const isSkeletal = String(species || "").toLowerCase().includes("undead");
      const isBat = String(species || "").toLowerCase().includes("jolt bat");

      // Blood & gore on every flesh hit!
      if (!isSkeletal) {
        const bUrl = pick(MANIFEST.blood);
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, bUrl, isKill ? 0.50 : 0.34, Math.random() * 6.28, 0.90);
        if (isKill || dmg >= 13) {
          const b2 = pick(MANIFEST.blood);
          stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 5, b2, 0.44, Math.random() * 6.28, 0.88);
          stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 3, pick(MANIFEST.meat), 0.38, Math.random() * 6.28, 0.95);
        }
        if (isKill) {
          // Super bloody death explosion: chunks + bones!
          for (let i = 0; i < 2; i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.meat), 0.40, Math.random() * 6.28, 0.95);
          if (dmg >= 14 || dmgType === "Fire" || dmgType === "Bullet") {
            stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 5, pick(MANIFEST.bones), 0.36, Math.random() * 6.28, 0.92);
          }
        }
      } else if (isKill || dmg >= 10) {
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bones), 0.40, Math.random() * 6.28, 0.95);
      }

      if (!isLow) {
        if (!isSkeletal) spawnSpriteBurst(wx, wy - 6, MANIFEST.blood, isKill ? 4 : 2, { size: 18, life: 18 });
        if (isKill && !isSkeletal) spawnSpriteBurst(wx, wy - 8, MANIFEST.meat, 3, { size: 16, life: 24, lift: 2.2 });
        if (isSkeletal && isKill) spawnSpriteBurst(wx, wy - 8, MANIFEST.bones, 3, { size: 16, life: 24, lift: 2.0 });
        if (dmgType === "Electric" || isBat) spawnSpriteBurst(wx, wy - 8, MANIFEST.zappy, 2, { size: 22, life: 16, grav: 0 });
        if (dmgType === "Fire" || dmgType === "Burn") spawnSpriteBurst(wx, wy - 8, MANIFEST.fire, 2, { animate: true, stepMs: 130, size: 20, life: 22, grav: -0.05 });
        if (dmgType === "Acid" || dmgType === "Chemical") spawnSpriteBurst(wx, wy - 6, MANIFEST.acid, 2, { size: 18, life: 20 });
      }
      if (dmgType === "Acid" || dmgType === "Chemical") {
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.acid), 0.36, Math.random() * 6.28, 0.85);
      }
      return;
    }

    // Prop / Obstacle destruction profiles
    if (targetKind === "tree") {
      stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bark), 0.42, Math.random() * 6.28, 0.95);
      if (isKill) {
        for (let i = 0; i < 2; i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bark), 0.46, Math.random() * 6.28, 0.95);
      }
      if (!isLow) {
        spawnSpriteBurst(wx, wy - 10, MANIFEST.bark, isKill ? 5 : 2, { size: 18, life: 24, lift: 2.4 });
        if (dmgType === "Fire" || dmgType === "Burn") spawnSpriteBurst(wx, wy - 10, MANIFEST.smoke, 2, { animate: true, stepMs: 160, size: 24, life: 28, grav: -0.04 });
      }
    } else if (targetKind === "car" || targetKind === "drum" || targetKind === "coil" || targetKind === "crate") {
      if (targetKind === "car" || targetKind === "drum") {
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.oil), 0.44, Math.random() * 6.28, 0.88);
      }
      if (targetKind !== "drum") {
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bolts), 0.38, Math.random() * 6.28, 0.92);
      }
      if (!isLow) {
        if (targetKind === "coil" || dmgType === "Electric") {
          spawnSpriteBurst(wx, wy - 8, MANIFEST.zappy, isKill ? 4 : 2, { size: 24, life: 18, grav: 0 });
        }
        if (isKill && (targetKind === "car" || targetKind === "drum")) {
          spawnSpriteBurst(wx, wy - 10, MANIFEST.fire, 3, { animate: true, stepMs: 120, size: 26, life: 26, grav: -0.05 });
          spawnSpriteBurst(wx, wy - 14, MANIFEST.smoke, 3, { animate: true, stepMs: 170, size: 28, life: 34, grav: -0.06 });
        }
        spawnSpriteBurst(wx, wy - 6, MANIFEST.bolts, isKill ? 3 : 1, { size: 16, life: 20, lift: 2.1 });
      }
    }
  }

  function stepAndDrawFx(ctx, tNow, biomeId, viewW, viewH, lowMode) {
    // Choppy sprite particles (world-space)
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

  function drawAnimatedFireAt(ctx, cx, cy, tNow, seed) {
    const fires = MANIFEST.fire;
    if (!fires.length) return false;
    // Choppy stepped 4-FPS animation ("not too smooth")
    const idx = (Math.floor(tNow / 240) + seed) % fires.length;
    const im = getImg(fires[idx]);
    if (im && im.complete && im.naturalWidth > 0) {
      ctx.drawImage(im, cx - 14, cy - 22, 28, 28);
      if (MANIFEST.smoke.length && ((Math.floor(tNow / 320) + seed) % 3 === 0)) {
        const sm = getImg(MANIFEST.smoke[(Math.floor(tNow / 320) + seed) % MANIFEST.smoke.length]);
        if (sm && sm.complete && sm.naturalWidth > 0) {
          ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(sm, cx - 12, cy - 34, 24, 24); ctx.restore();
        }
      }
      return true;
    }
    return false;
  }

  function drawWeatherScreen(ctx, tNow, biomeId, viewW, viewH, lowMode) {
    if (lowMode) return;
    const isFrozen = biomeId === "frozen", isMarsh = biomeId === "marsh";
    if (!isFrozen && !isMarsh) return;
    const pool = isFrozen ? MANIFEST.snow : MANIFEST.rain;
    if (!pool.length) return;
    const targetN = isFrozen ? 14 : 16;
    while (weatherDrops.length < targetN) {
      weatherDrops.push({
        x: Math.random() * viewW, y: Math.random() * viewH,
        vx: isFrozen ? -0.4 : -0.6, vy: isFrozen ? 0.9 : 3.2,
        url: pick(pool), sz: isFrozen ? 18 : 14,
      });
    }
    // Choppy stepped motion tick
    const step = Math.floor(tNow / 90);
    ctx.save();
    ctx.globalAlpha = isFrozen ? 0.65 : 0.45;
    for (const d of weatherDrops) {
      d.x = (d.x + d.vx + viewW) % viewW;
      d.y = (d.y + d.vy) % viewH;
      const im = getImg(d.url);
      if (im && im.complete && im.naturalWidth > 0) {
        const sx = Math.round(d.x / 2) * 2, sy = Math.round(d.y / 2) * 2;
        ctx.drawImage(im, sx, sy, d.sz, d.sz);
      }
    }
    ctx.restore();
    void step;
  }

  function drawProjectileSprite(ctx, tr, t1) {
    const px = tr.x0 + (tr.x1 - tr.x0) * t1;
    const py = tr.y0 + (tr.y1 - tr.y0) * t1;
    const list = tr.proj === "firebomb" ? MANIFEST.firebomb
      : tr.proj === "pistol" ? MANIFEST.bullet_pistol
      : MANIFEST.bullet_rifle;
    const im = list.length ? getImg(list[0]) : null;
    if (im && im.complete && im.naturalWidth > 0) {
      const ang = Math.atan2(tr.y1 - tr.y0, tr.x1 - tr.x0);
      ctx.save();
      ctx.translate(px, py);
      if (tr.proj !== "firebomb") ctx.rotate(ang);
      const sz = tr.proj === "firebomb" ? 20 : 18;
      ctx.drawImage(im, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    }
    return false;
  }

  function clearFx() { activeFx.length = 0; }
  function hasActiveFx() { return activeFx.length > 0; }

  window.RPTFxGore = {
    MANIFEST,
    preload,
    inferDmgType,
    stampDecal,
    emitImpactMess,
    stepAndDrawFx,
    drawAnimatedFireAt,
    drawWeatherScreen,
    drawProjectileSprite,
    clearFx,
    hasActiveFx,
  };
})();