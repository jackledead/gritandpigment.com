#!/usr/bin/env python3
"""tools/patch_tactics_v8_fx_overdrive.py — Stretches 64px FX sprites into heavy use across blood/gibs,
choppy fire/smoke/acid/coil animations, arcing firebombs, bullet smoke trails & cached animTiles optimization."""
import json
import shutil
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "games" / "radiopunk-tactics"
FX_DIR = DIR / "assets" / "fx"
FX_JS = DIR / "js" / "fx_gore.js"
JS = DIR / "tactics.js"


def bak(fp: Path) -> None:
    b = fp.with_suffix(fp.suffix + ".v8.bak")
    if not b.exists():
        shutil.copy2(fp, b)
        print(f"[bak] {b.relative_to(ROOT)}")


def patch(txt: str, marker: str, old: str, new: str, label: str) -> str:
    if marker in txt:
        print(f"[skip] {label}")
        return txt
    if old not in txt:
        print(f"[warn] {label} — anchor not found!")
        return txt
    print(f"[ok]   {label}")
    return txt.replace(old, new, 1)


def scan_fx_manifest() -> dict[str, list[str]]:
    buckets: dict[str, list[str]] = {
        "acid": [], "bark": [], "blood": [], "bolts": [], "bones": [],
        "bullet_rifle": [], "bullet_pistol": [], "fire": [], "firebomb": [],
        "meat": [], "oil": [], "rain": [], "smoke": [], "snow": [], "snow_mound": [], "zappy": [],
    }
    if not FX_DIR.exists():
        raise SystemExit(f"Missing FX folder: {FX_DIR}")
    for fp in sorted(FX_DIR.iterdir()):
        if not fp.is_file() or fp.suffix.lower() not in (".png", ".webp"):
            continue
        url = "/games/radiopunk-tactics/assets/fx/" + urllib.parse.quote(fp.name)
        low = fp.name.lower()
        if "acid" in low: buckets["acid"].append(url)
        elif "bark" in low or "twig" in low: buckets["bark"].append(url)
        elif "blood" in low: buckets["blood"].append(url)
        elif "bolt" in low: buckets["bolts"].append(url)
        elif "bone" in low: buckets["bones"].append(url)
        elif "carbine_bullet" in low: buckets["bullet_rifle"].append(url)
        elif "pipepistol" in low: buckets["bullet_pistol"].append(url)
        elif "firebomb" in low: buckets["firebomb"].append(url)
        elif low.startswith("fire"): buckets["fire"].append(url)
        elif "meat" in low: buckets["meat"].append(url)
        elif "oil" in low: buckets["oil"].append(url)
        elif "rain" in low: buckets["rain"].append(url)
        elif "smoke" in low: buckets["smoke"].append(url)
        elif "snowmound" in low: buckets["snow_mound"].append(url)
        elif "snow" in low: buckets["snow"].append(url)
        elif "zappy" in low: buckets["zappy"].append(url)
    return buckets


def write_fx_gore(manifest: dict[str, list[str]]) -> None:
    if FX_JS.exists():
        bak(FX_JS)
    m_json = json.dumps(manifest, indent=2)
    code = f"""// games/radiopunk-tactics/js/fx_gore.js
// Full 64px stretched FX sprites, choppy stop-motion fire/smoke/acid/coil animations, projectile smoke & permanent gore decals
(function () {{
  const MANIFEST = {m_json};
  const CACHE = {{}};
  const activeFx = [];
  const weatherDrops = [];
  const pick = (a) => (a && a.length) ? a[(Math.random() * a.length) | 0] : "";

  function getImg(src) {{
    if (!src) return null;
    if (!CACHE[src]) {{
      const im = new Image();
      im.src = src;
      CACHE[src] = im;
    }}
    return CACHE[src];
  }}

  function preload(isLowSpec) {{
    const groups = isLowSpec
      ? ["blood", "meat", "bones", "bark", "bolts", "oil", "fire", "smoke", "firebomb", "zappy", "bullet_rifle", "bullet_pistol"]
      : Object.keys(MANIFEST);
    for (const g of groups) for (const u of (MANIFEST[g] || [])) getImg(u);
  }}

  function inferDmgType(wepName, srcUnit) {{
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
  }}

  // Stretch 64px sprites cleanly onto terrainCv so permanent gore/debris actually pops!
  function stampDecal(terrainCtx, padX, padY, worldX, worldY, url, scale, rotRad, alpha) {{
    if (!terrainCtx || !url) return;
    const im = getImg(url);
    if (!im || !im.complete || im.naturalWidth === 0) return;
    const w = Math.min(54, Math.max(22, im.naturalWidth * (scale || 0.56)));
    const h = w * (im.naturalHeight / Math.max(1, im.naturalWidth));
    terrainCtx.save();
    terrainCtx.globalAlpha = alpha ?? 0.94;
    terrainCtx.translate(padX + worldX, padY + worldY);
    if (rotRad) terrainCtx.rotate(rotRad);
    terrainCtx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
    terrainCtx.restore();
  }}

  function stampBiomeExtras(terrainCtx, padX, padY, worldX, worldY, biomeId) {{
    if (biomeId === "frozen" && MANIFEST.snow_mound.length && Math.random() < 0.08) {{
      stampDecal(terrainCtx, padX, padY, worldX, worldY - 2, pick(MANIFEST.snow_mound), 0.52, 0, 0.85);
    }}
  }}

  function spawnSpriteBurst(wx, wy, urls, count, opts) {{
    if (!urls || !urls.length || count <= 0) return;
    opts = opts || {{}};
    const maxCap = opts.low ? 26 : 90;
    for (let i = 0; i < count; i++) {{
      if (activeFx.length >= maxCap) activeFx.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speedMin ?? 0.6) + Math.random() * (opts.speedVar ?? 2.4);
      activeFx.push({{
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
      }});
    }}
  }}

  function emitSmokePuff(wx, wy, low) {{
    if (!MANIFEST.smoke.length) return;
    spawnSpriteBurst(wx, wy, MANIFEST.smoke, 1, {{
      animate: true, stepMs: 170, size: low ? 18 : 24, life: 16, speedMin: 0.1, speedVar: 0.4, lift: 0.4, grav: -0.04, low,
    }});
  }}

  function emitBurstRing(wx, wy, color, low) {{
    const count = low ? 3 : 6;
    if (color === "yellow" || color === "red") {{
      spawnSpriteBurst(wx, wy, MANIFEST.fire, count, {{ animate: true, stepMs: 110, size: 36, life: 28, speedVar: 2.8, grav: -0.04, low }});
      spawnSpriteBurst(wx, wy - 6, MANIFEST.smoke, low ? 2 : 5, {{ animate: true, stepMs: 160, size: 38, life: 34, speedVar: 2.0, grav: -0.06, low }});
      if (color === "red") spawnSpriteBurst(wx, wy, MANIFEST.blood, low ? 2 : 5, {{ size: 34, life: 24, speedVar: 3.0, low }});
    }} else if (color === "black" || color === "green") {{
      spawnSpriteBurst(wx, wy, MANIFEST.acid, count, {{ size: 34, life: 26, speedVar: 2.5, low }});
      spawnSpriteBurst(wx, wy - 6, MANIFEST.smoke, low ? 2 : 4, {{ animate: true, stepMs: 160, size: 34, life: 30, grav: -0.05, low }});
    }} else if (color === "blue") {{
      spawnSpriteBurst(wx, wy, MANIFEST.zappy, count, {{ size: 36, life: 22, speedVar: 2.6, grav: 0, low }});
    }}
  }}

  function emitImpactMess(params) {{
    const {{ wx, wy, dmgType, dmg, targetKind, species, isKill, isLow, terrainCtx, padX, padY }} = params;
    const jx = () => (Math.random() - 0.5) * 26;
    const jy = () => (Math.random() - 0.5) * 16;

    if (targetKind === "unit") {{
      const isSkeletal = String(species || "").toLowerCase().includes("undead");
      const isBat = String(species || "").toLowerCase().includes("jolt bat");
      if (!isSkeletal) {{
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.blood), isKill ? 0.68 : 0.48, Math.random() * 6.28, 0.94);
        if (isKill || dmg >= 11) {{
          stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 5, pick(MANIFEST.blood), 0.62, Math.random() * 6.28, 0.92);
          stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 3, pick(MANIFEST.meat), 0.56, Math.random() * 6.28, 0.96);
        }}
        if (isKill) {{
          for (let i = 0; i < 3; i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.meat), 0.58, Math.random() * 6.28, 0.96);
          for (let i = 0; i < 2; i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 5, pick(MANIFEST.bones), 0.54, Math.random() * 6.28, 0.95);
        }}
      }} else {{
        stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bones), isKill ? 0.62 : 0.46, Math.random() * 6.28, 0.96);
      }}
      if (dmgType === "Acid" || dmgType === "Chemical") stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.acid), 0.54, Math.random() * 6.28, 0.88);

      // Even Pi gets punchy scaled-down live bursts!
      const mult = isLow ? 0.5 : 1;
      if (!isSkeletal) spawnSpriteBurst(wx, wy - 6, MANIFEST.blood, Math.max(1, Math.round((isKill ? 6 : 3) * mult)), {{ size: 28, life: 20, low: isLow }});
      if (isKill && !isSkeletal) spawnSpriteBurst(wx, wy - 8, MANIFEST.meat, Math.max(1, Math.round(4 * mult)), {{ size: 26, life: 26, lift: 2.5, low: isLow }});
      if (isKill) spawnSpriteBurst(wx, wy - 8, MANIFEST.bones, Math.max(1, Math.round((isSkeletal ? 5 : 2) * mult)), {{ size: 24, life: 26, lift: 2.2, low: isLow }});
      if (dmgType === "Electric" || isBat) spawnSpriteBurst(wx, wy - 8, MANIFEST.zappy, Math.max(1, Math.round(3 * mult)), {{ size: 32, life: 18, grav: 0, low: isLow }});
      if (dmgType === "Fire" || dmgType === "Burn") spawnSpriteBurst(wx, wy - 8, MANIFEST.fire, Math.max(1, Math.round(3 * mult)), {{ animate: true, stepMs: 120, size: 30, life: 24, grav: -0.05, low: isLow }});
      if (dmgType === "Acid" || dmgType === "Chemical") spawnSpriteBurst(wx, wy - 6, MANIFEST.acid, Math.max(1, Math.round(3 * mult)), {{ size: 26, life: 22, low: isLow }});
      return;
    }}

    if (targetKind === "tree") {{
      for (let i = 0; i < (isKill ? 3 : 1); i++) stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bark), 0.62, Math.random() * 6.28, 0.96);
      spawnSpriteBurst(wx, wy - 10, MANIFEST.bark, isKill ? (isLow ? 3 : 6) : 2, {{ size: 28, life: 26, lift: 2.5, low: isLow }});
      if (dmgType === "Fire" || dmgType === "Burn") {{
        spawnSpriteBurst(wx, wy - 12, MANIFEST.fire, isLow ? 2 : 4, {{ animate: true, stepMs: 130, size: 32, life: 24, grav: -0.04, low: isLow }});
        spawnSpriteBurst(wx, wy - 16, MANIFEST.smoke, isLow ? 1 : 3, {{ animate: true, stepMs: 160, size: 34, life: 30, grav: -0.05, low: isLow }});
      }}
    }} else if (targetKind === "car" || targetKind === "drum" || targetKind === "coil" || targetKind === "crate") {{
      if (targetKind === "car" || targetKind === "drum") stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.oil), 0.64, Math.random() * 6.28, 0.90);
      if (targetKind !== "drum") stampDecal(terrainCtx, padX, padY, wx + jx(), wy + jy() + 4, pick(MANIFEST.bolts), 0.56, Math.random() * 6.28, 0.94);
      if (targetKind === "coil" || dmgType === "Electric") spawnSpriteBurst(wx, wy - 8, MANIFEST.zappy, isKill ? (isLow ? 2 : 5) : 2, {{ size: 34, life: 20, grav: 0, low: isLow }});
      if (isKill && (targetKind === "car" || targetKind === "drum")) {{
        spawnSpriteBurst(wx, wy - 10, MANIFEST.fire, isLow ? 2 : 5, {{ animate: true, stepMs: 110, size: 38, life: 28, grav: -0.05, low: isLow }});
        spawnSpriteBurst(wx, wy - 14, MANIFEST.smoke, isLow ? 2 : 5, {{ animate: true, stepMs: 160, size: 42, life: 36, grav: -0.07, low: isLow }});
      }}
      spawnSpriteBurst(wx, wy - 6, MANIFEST.bolts, isKill ? (isLow ? 2 : 4) : 1, {{ size: 24, life: 22, lift: 2.2, low: isLow }});
    }}
  }}

  function stepAndDrawFx(ctx, tNow) {{
    for (let i = activeFx.length - 1; i >= 0; i--) {{
      const fx = activeFx[i];
      fx.x += fx.vx; fx.y += fx.vy; fx.vy += fx.grav; fx.rot += fx.vrot; fx.life--;
      const fIdx = Math.floor(tNow / fx.stepMs) % fx.frames.length;
      const im = getImg(fx.frames[fIdx]);
      if (im && im.complete && im.naturalWidth > 0) {{
        ctx.save();
        ctx.globalAlpha = Math.min(1, (fx.life / fx.maxLife) * 1.4);
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.rot);
        const h = fx.size * (im.naturalHeight / Math.max(1, im.naturalWidth));
        ctx.drawImage(im, -fx.size * 0.5, -h * 0.5, fx.size, h);
        ctx.restore();
      }}
      if (fx.life <= 0) activeFx.splice(i, 1);
    }}
  }}

  // Choppy stepped animations for ambient world hazards (fire, smoke, acid, radio coils!)
  function drawAnimatedFireAt(ctx, cx, cy, tNow, seed, showSmoke) {{
    const fires = MANIFEST.fire;
    if (!fires.length) return;
    const step = Math.floor(tNow / 200);
    const im = getImg(fires[(step + seed) % fires.length]);
    if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, cx - 18, cy - 28, 36, 36);
    if (showSmoke && MANIFEST.smoke.length) {{
      const sIdx = Math.floor(tNow / 280) + seed;
      const sm = getImg(MANIFEST.smoke[sIdx % MANIFEST.smoke.length]);
      if (sm && sm.complete && sm.naturalWidth > 0) {{
        const drift = (sIdx % 3) * 4;
        ctx.save(); ctx.globalAlpha = 0.62; ctx.drawImage(sm, cx - 15, cy - 42 - drift, 30, 30); ctx.restore();
      }}
    }}
  }}

  function drawAnimatedSmokeAt(ctx, cx, cy, tNow, seed) {{
    if (!MANIFEST.smoke.length) return;
    const sIdx = Math.floor(tNow / 290) + seed;
    const sm = getImg(MANIFEST.smoke[sIdx % MANIFEST.smoke.length]);
    if (sm && sm.complete && sm.naturalWidth > 0) {{
      const drift = (sIdx % 4) * 4;
      ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(sm, cx - 16, cy - 36 - drift, 32, 32); ctx.restore();
    }}
  }}

  function drawAnimatedAcidAt(ctx, cx, cy, tNow, seed) {{
    if (!MANIFEST.acid.length) return;
    const step = (Math.floor(tNow / 340) + seed) % 3;
    const im = getImg(MANIFEST.acid[0]);
    if (im && im.complete && im.naturalWidth > 0) {{
      const w = 26 + step * 3, h = 20 + (2 - step) * 2;
      ctx.save(); ctx.globalAlpha = 0.72; ctx.drawImage(im, cx - w * 0.5, cy - h * 0.5, w, h); ctx.restore();
    }}
  }}

  function drawCoilZapAt(ctx, cx, cy, tNow, seed) {{
    if (!MANIFEST.zappy.length) return;
    const tick = Math.floor(tNow / 180) + seed;
    if (tick % 4 !== 0) return; // Crackles intermittently
    const im = getImg(MANIFEST.zappy[tick % MANIFEST.zappy.length]);
    if (im && im.complete && im.naturalWidth > 0) {{
      ctx.save(); ctx.globalAlpha = 0.88; ctx.drawImage(im, cx - 16, cy - 28, 32, 32); ctx.restore();
    }}
  }}

  function drawWeatherScreen(ctx, tNow, biomeId, viewW, viewH, lowMode) {{
    if (lowMode) return;
    const isFrozen = biomeId === "frozen", isMarsh = biomeId === "marsh";
    if (!isFrozen && !isMarsh) return;
    const pool = isFrozen ? MANIFEST.snow : MANIFEST.rain;
    if (!pool.length) return;
    const targetN = isFrozen ? 16 : 18;
    while (weatherDrops.length < targetN) {{
      weatherDrops.push({{
        x: Math.random() * viewW, y: Math.random() * viewH,
        vx: isFrozen ? -0.5 : -0.7, vy: isFrozen ? 1.0 : 3.6,
        url: pick(pool), sz: isFrozen ? 22 : 16,
      }});
    }}
    ctx.save();
    ctx.globalAlpha = isFrozen ? 0.70 : 0.50;
    for (const d of weatherDrops) {{
      d.x = (d.x + d.vx + viewW) % viewW;
      d.y = (d.y + d.vy) % viewH;
      const im = getImg(d.url);
      if (im && im.complete && im.naturalWidth > 0) {{
        ctx.drawImage(im, Math.round(d.x / 3) * 3, Math.round(d.y / 3) * 3, d.sz, d.sz);
      }}
    }}
    ctx.restore();
  }}

  function drawProjectileSprite(ctx, tr, t1) {{
    const px = tr.x0 + (tr.x1 - tr.x0) * t1;
    let py = tr.y0 + (tr.y1 - tr.y0) * t1;
    if (tr.arc) py -= Math.sin(t1 * Math.PI) * 34; // Lobbed firebomb arc!
    const list = tr.proj === "firebomb" ? MANIFEST.firebomb
      : tr.proj === "pistol" ? MANIFEST.bullet_pistol
      : MANIFEST.bullet_rifle;
    const im = list.length ? getImg(list[0]) : null;
    if (im && im.complete && im.naturalWidth > 0) {{
      const ang = tr.proj === "firebomb" ? (t1 * 8) : Math.atan2(tr.y1 - tr.y0, tr.x1 - tr.x0);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      const sz = tr.proj === "firebomb" ? 28 : 24;
      ctx.drawImage(im, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    }}
    return false;
  }}

  window.RPTFxGore = {{
    MANIFEST, preload, inferDmgType, stampDecal, stampBiomeExtras,
    emitSmokePuff, emitBurstRing, emitImpactMess, stepAndDrawFx,
    drawAnimatedFireAt, drawAnimatedSmokeAt, drawAnimatedAcidAt, drawCoilZapAt,
    drawWeatherScreen, drawProjectileSprite,
    clearFx: () => {{ activeFx.length = 0; }},
    hasActiveFx: () => activeFx.length > 0,
  }};
}})();
"""
    FX_JS.write_text(code, encoding="utf-8")
    total = sum(len(v) for v in manifest.values())
    print(f"[ok]   wrote upgraded js/fx_gore.js with {total} exact disk FX assets")


def patch_tactics() -> None:
    bak(JS)
    t = JS.read_text(encoding="utf-8")

    # 1. Add animTiles[] list populated inside rebuildStaticProps() (avoids scanning full map per frame!)
    t = patch(
        t,
        "let animTiles = [];",
        "let reachCache = null, squadComms = {}, mapProps = [], staticPropList = [], activeGauntlet = null;",
        "let reachCache = null, squadComms = {}, mapProps = [], staticPropList = [], animTiles = [], activeGauntlet = null;",
        "js: add cached animTiles array",
    )
    old_rsp = '''  function rebuildStaticProps() {
    staticPropList = [];
    if (!SP) return;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r); if (!tt.spKey) continue;
      const p = hexCenterWorld(c, r, tt.z);
      staticPropList.push({ col: c, row: r, tt, p, sortY: (tt.kind === 8 || tt.spKey === "grasses") ? p.cy - 20 : p.cy - 1 });
    }
  }'''
    new_rsp = '''  function rebuildStaticProps() {
    staticPropList = [];
    animTiles = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tt = tAt(c, r), p = hexCenterWorld(c, r, tt.z);
      if (SP && tt.spKey) {
        staticPropList.push({ col: c, row: r, tt, p, sortY: (tt.kind === 8 || tt.spKey === "grasses") ? p.cy - 20 : p.cy - 1 });
      }
      if (tt.hz === 1 || tt.hz === 2 || tt.kind === 4 || tt.spKey === "coil" || (tt.kind === 8 && tt.scorch)) {
        animTiles.push({ col: c, row: r, tt, p, seed: (c * 7 + r * 13) & 31 });
      }
    }
  }'''
    t = patch(t, "animTiles = [];", old_rsp, new_rsp, "js: cache burning/acid/coil/smoking tiles in animTiles[]")
    t = patch(
        t,
        "rebuildStaticProps(); terrainCtx.restore();",
        "terrainCtx.restore(); markDirty();",
        "rebuildStaticProps(); terrainCtx.restore(); markDirty();",
        "js: refresh animTiles after rebakePatch",
    )

    # 2. Stamp SnowMound1a onto Frozen terrain during bakeAllTerrain
    t = patch(
        t,
        "FX.stampBiomeExtras(",
        "for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) drawTileTo(terrainCtx, c, r, bio);",
        'for (let r = 0; r < rows; r++) for (let p = 0; p <= 1; p++) for (let c = p; c < cols; c += 2) { drawTileTo(terrainCtx, c, r, bio); if (FX && tAt(c, r).kind === 0) { const hp = hexCenterWorld(c, r, tAt(c, r).z); FX.stampBiomeExtras(terrainCtx, terrainPadX, terrainPadY, hp.cx, hp.cy, biomeId); } }',
        "js: bake SnowMound1a drifts on Frozen terrain",
    )

    # 3. Fix projectile sprites + muzzle/flight smoke trails + arcing Firebomb grenade lob!
    t = patch(
        t,
        "arc: !!arc",
        "function fireTracer(sc, sr, tc, tr, col, onImpact, projKind) {\n    if (simActive) { onImpact(); return; }\n    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);\n    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || \"#d9ff3b\", p: 0, speed: 0.12, proj: projKind || \"rifle\", onImpact }); markDirty();\n  }",
        '''function fireTracer(sc, sr, tc, tr, col, onImpact, projKind, arc) {
    if (simActive) { onImpact(); return; }
    const a = hexCenterWorld(sc, sr, tAt(sc, sr).z), b = hexCenterWorld(tc, tr, tAt(tc, tr).z);
    if (FX && projKind !== "firebomb") FX.emitSmokePuff(a.cx, a.cy - 12, gfxTier >= 2 || manualLow);
    tracers.push({ matchId, x0: a.cx, y0: a.cy - 12, x1: b.cx, y1: b.cy - 10, col: col || "#d9ff3b", p: 0, speed: arc ? 0.085 : 0.12, proj: projKind || "rifle", arc: !!arc, tick: 0, onImpact });
    markDirty();
  }''',
        "js: muzzle smoke & arcing firebomb support on tracers",
    )

    # Fix pk scope at top of ranged doAttack & pass pk into all 3 fireTracers
    t = patch(
        t,
        "const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name)",
        "const _rS = simActive || liveSim; if (_rS) _rS.row.shots++;\n    simRecWeapon(u.weapon.display_name, \"shots\", 1);\n    if (!tgt) {\n      fireTracer(u.col, u.row, tc, tr, u.colHex, () => {",
        "const _rS = simActive || liveSim; if (_rS) _rS.row.shots++;\n    simRecWeapon(u.weapon.display_name, \"shots\", 1);\n    const pk = /pistol|revolver|shotgun/i.test(u.weapon.display_name) ? \"pistol\" : \"rifle\";\n    if (!tgt) {\n      fireTracer(u.col, u.row, tc, tr, u.colHex, () => {",
        "js: scope projectile kind pk across doAttack",
    )
    t = patch(
        t,
        "if (u.ammo === 0) u.ammo = u.maxAmmo;\n          checkWin(); refreshMaybe();\n        });",
        "if (u.ammo === 0) u.ammo = u.maxAmmo;\n          checkWin(); refreshMaybe();\n        });",
        "if (u.ammo === 0) u.ammo = u.maxAmmo;\n          checkWin(); refreshMaybe();\n        }, pk);",
        "js: pass pk on hit tracer",
    )
    t = patch(
        t,
        "addFloat(tc, tr, \"MISS\", \"#f2ede2\"); }\n          if (u.ammo === 0) u.ammo = u.maxAmmo;\n          checkWin(); refreshMaybe();\n        });",
        "addFloat(tc, tr, \"MISS\", \"#f2ede2\"); }\n          if (u.ammo === 0) u.ammo = u.maxAmmo;\n          checkWin(); refreshMaybe();\n        });",
        "addFloat(tc, tr, \"MISS\", \"#f2ede2\"); }\n          if (u.ammo === 0) u.ammo = u.maxAmmo;\n          checkWin(); refreshMaybe();\n        }, pk);",
        "js: pass pk on stray/miss tracer",
    )

    # Lob arcing firebomb 1a sprite + burst ring on grenades!
    old_nade = '''    u.canMoveOrNade = false; u.nadeUses--; simRecGrenade(nade.name, "uses", 1);
    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z);
    shake = Math.max(shake, nade.color === "green" ? 4 : 8);'''
    new_nade = '''    u.canMoveOrNade = false; u.nadeUses--; simRecGrenade(nade.name, "uses", 1);
    if (!simActive) {
      fireTracer(u.col, u.row, cc, cr, nade.hex, () => resolveNadeImpact(u, cc, cr, nade, broadcast), "firebomb", true);
      return;
    }
    resolveNadeImpact(u, cc, cr, nade, broadcast);
  }
  function resolveNadeImpact(u, cc, cr, nade, broadcast) {
    const p = hexCenterWorld(cc, cr, tAt(cc, cr).z);
    if (FX && !simActive) FX.emitBurstRing(p.cx, p.cy, nade.color, gfxTier >= 2 || manualLow);
    shake = Math.max(shake, nade.color === "green" ? 4 : 8);'''
    t = patch(t, "function resolveNadeImpact(", old_nade, new_nade, "js: lob arcing firebomb sprite + FX burst ring on grenades")

    # 4. Draw cached animTiles (fire, smoke, acid, crackling radio coils, smoking cars) + smoke trails behind bullets!
    anim_draw_hook = '''    if (FX && !simActive && gfxTier < 3) {
      const lowM = gfxTier >= 2 || manualLow;
      for (let i = 0; i < animTiles.length; i++) {
        const at = animTiles[i];
        if (at.p.cx < minWX - 40 || at.p.cx > maxWX + 40 || at.p.cy < minWY - 50 || at.p.cy > maxWY + 40) continue;
        if (at.tt.hz === 1) FX.drawAnimatedFireAt(ctx, at.p.cx, at.p.cy, tNow, at.seed, !lowM);
        else if (at.tt.kind === 4 || at.tt.hz === 2) FX.drawAnimatedAcidAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
        else if (at.tt.spKey === "coil") FX.drawCoilZapAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
        else if (!lowM && at.tt.kind === 8 && at.tt.scorch) FX.drawAnimatedSmokeAt(ctx, at.p.cx, at.p.cy, tNow, at.seed);
      }
      if (!lowM) {
        for (const pr of mapProps) {
          if (pr.destroyed || pr.hp >= pr.maxHp) continue;
          const pt = hexCenterWorld(pr.anchorCol, pr.anchorRow, tAt(pr.anchorCol, pr.anchorRow).z);
          FX.drawAnimatedSmokeAt(ctx, pt.cx + 15, pt.cy - 6, tNow, 7);
        }
      }
    }'''
    t = patch(
        t,
        "FX.drawAnimatedFireAt(ctx",
        "if (sx1 > sx0 && sy1 > sy0) ctx.drawImage(terrainCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);",
        "if (sx1 > sx0 && sy1 > sy0) ctx.drawImage(terrainCv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - terrainPadX, sy0 - terrainPadY, sx1 - sx0, sy1 - sy0);\n" + anim_draw_hook,
        "js: render animated fire, smoke, acid & crackling coils from cached animTiles[]",
    )

    # Emit smoke puff trails behind moving tracers!
    t = patch(
        t,
        "tr.tick = (tr.tick || 0) + 1;",
        "for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed;",
        "for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.p += tr.speed; tr.tick = (tr.tick || 0) + 1; if (FX && tr.tick % 2 === 0 && gfxTier < 3) FX.emitSmokePuff(tr.x0 + (tr.x1 - tr.x0) * tr.p, tr.y0 + (tr.y1 - tr.y0) * tr.p, gfxTier >= 2 || manualLow);",
        "js: smoke trails behind bullets & arcing firebombs",
    )

    # Keep choppy ~5 FPS ambient pulse when burning/acid/coil/weather exist so animations stay alive!
    t = patch(
        t,
        "animTiles.length > 0",
        "if (!needsDraw && !activeAnim && tNow - lastFrameMs < 180) return;",
        "const needChoppyTick = (animTiles.length > 0 && gfxTier < 3) || ((biomeId === \"frozen\" || biomeId === \"marsh\") && gfxTier < 2 && !manualLow);\n    if (!needsDraw && !activeAnim && (!needChoppyTick || tNow - lastFrameMs < 180)) return;",
        "js: smooth choppy 5.5fps ambient tick for fire/smoke/coils/weather",
    )

    JS.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    manifest = scan_fx_manifest()
    write_fx_gore(manifest)
    patch_props_webgl()
    patch_single_props()
    patch_index()
    patch_js()
    print("\nDONE! Ctrl+Shift+R on Windows or pull on Pi! Watch firebombs arc, bullets smoke, blood/meat/bones pile up, coils zap+drop batteries & trees burn!")