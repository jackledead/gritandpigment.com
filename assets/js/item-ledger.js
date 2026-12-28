// assets/js/item-ledger.js — Cross-era hard-stat tab viewer powered by /data/wiki_items.json
(function () {
  const ERA_ORDER = ["sand_sword", "armor_artillery", "wheelrot", "the_apathy", "radiopunk", "ouroboros_lite"];
  const ERA_SHORT = {
    sand_sword: "I · Sand Sword",
    armor_artillery: "II · Armor & Arty",
    wheelrot: "II · Wheelrot",
    the_apathy: "III · The Apathy",
    radiopunk: "IV · Radiopunk",
    ouroboros_lite: "2.5D Lite",
  };
  const TEX = ["var(--tex-gold)", "var(--tex-snake)", "var(--tex-muscle)", "var(--tex-moldy)", "var(--tex-trim)", "var(--tex-dragon)", "var(--tex-peel)"];
  const STAT_KEYS = [
    ["item_category", "Category"], ["slot_type", "Slot"], ["base_value", "Value (V)"],
    ["damage", "Damage"], ["heavy_damage", "Heavy Dmg"], ["fire_rate", "Fire Rate"],
    ["ammo_type", "Ammo"], ["accuracy_spread_deg", "Spread (deg)"], ["armor_rating", "Armor"],
    ["hp_change", "HP Delta"], ["mana_change", "MP Delta"], ["bpm_change", "BPM Delta"],
    ["rot_meter_change", "Rot Delta"],
  ];

  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function cleanTxt(s) { return String(s ?? "").replace(/\\"/g, '"').trim(); }

  document.addEventListener("DOMContentLoaded", async () => {
    const grid = document.getElementById("il-grid");
    const searchEl = document.getElementById("il-search");
    const eraBar = document.getElementById("il-era-btns");
    const catBar = document.getElementById("il-cat-btns");
    let items = [], fallbackIcons = {}, activeEra = "all", activeCat = "all", q = "";
    const chosenTab = {};

    try {
      const [wr, dr] = await Promise.allSettled([
        fetch("/data/wiki_items.json", { cache: "no-store" }),
        fetch("/games/radiopunk-tactics/data/items_db.json", { cache: "no-store" }),
      ]);
      if (wr.status === "fulfilled" && wr.value.ok) items = await wr.value.json();
      if (dr.status === "fulfilled" && dr.value.ok) {
        (await dr.value.json()).forEach((x) => { if (x.id && x.icon) fallbackIcons[x.id] = x.icon; });
      }
    } catch (_) {}

    if (!items.length) {
      grid.innerHTML = '<p class="muted-note">No <code>data/wiki_items.json</code> found yet. Run <code>python tools/scavenge_godot_items.py</code>.</p>';
      return;
    }

    const cats = ["all"];
    items.forEach((it) => {
      Object.values(it.eras || {}).forEach((er) => {
        const c = String(er.item_category || "").trim();
        if (c && !cats.includes(c)) cats.push(c);
      });
    });

    function getEras(it) {
      return ERA_ORDER.filter((k) => it.eras && it.eras[k]).concat(Object.keys(it.eras || {}).filter((k) => !ERA_ORDER.includes(k)));
    }

    function drawControls() {
      const eraOpts = ["all"].concat(ERA_ORDER.filter((k) => items.some((it) => it.eras && it.eras[k])));
      eraBar.innerHTML = eraOpts.map((e) => `<button class="feed-pill${e === activeEra ? " is-active" : ""}" data-e="${esc(e)}" type="button">${esc(e === "all" ? "ALL ERAS" : (ERA_SHORT[e] || e))}</button>`).join("");
      eraBar.querySelectorAll("button").forEach((b) => b.onclick = () => { activeEra = b.dataset.e; drawControls(); draw(); });

      catBar.innerHTML = cats.slice(0, 12).map((c) => `<button class="feed-pill${c === activeCat ? " is-active" : ""}" data-c="${esc(c)}" type="button">${esc(c)}</button>`).join("");
      catBar.querySelectorAll("button").forEach((b) => b.onclick = () => { activeCat = b.dataset.c; drawControls(); draw(); });
    }

    function draw() {
      const needle = q.toLowerCase().trim();
      const vis = items.filter((it) => {
        const ers = getEras(it);
        if (activeEra !== "all" && !ers.includes(activeEra)) return false;
        if (activeCat !== "all" && !ers.some((ek) => String(it.eras[ek].item_category || "") === activeCat)) return false;
        if (!needle) return true;
        const blob = (it.title + " " + it.key + " " + JSON.stringify(it.eras)).toLowerCase();
        return blob.includes(needle);
      });

      if (!vis.length) { grid.innerHTML = '<p class="muted-note">No items match that filter.</p>'; return; }

      grid.innerHTML = vis.map((it, idx) => {
        const ers = getEras(it);
        const curEk = (activeEra !== "all" && ers.includes(activeEra)) ? activeEra : (chosenTab[it.key] && ers.includes(chosenTab[it.key]) ? chosenTab[it.key] : ers[0]);
        const er = it.eras[curEk] || {};
        const icon = er.icon_web || ers.map((k) => it.eras[k].icon_web).find(Boolean) || fallbackIcons[it.key] || "";
        const iconHtml = icon ? `<img class="il-icon" src="${esc(icon)}" alt="${esc(cleanTxt(it.title))}" loading="lazy" onerror="this.remove()" />` : "";
        const rows = STAT_KEYS.filter(([k]) => er[k] !== undefined && er[k] !== "" && er[k] !== null && String(er[k]) !== "0")
          .map(([k, lbl]) => `<tr><td>${esc(lbl)}</td><td>${esc(cleanTxt(er[k]))}</td></tr>`).join("");
        const tags = Array.isArray(er.tags) ? er.tags.map((t) => `<span class="il-tag">${esc(t)}</span>`).join("") : "";
        const tabs = ers.map((k) => `<button class="il-tab${k === curEk ? " is-active" : ""}" data-it="${esc(it.key)}" data-ek="${esc(k)}" type="button">${esc(ERA_SHORT[k] || k)}</button>`).join("");
        const desc = cleanTxt(er.description || "");
        return `<article class="il-card" style="--il-tex:${TEX[idx % TEX.length]}"><div class="il-in">
          <div class="il-head">${iconHtml}<div><h3>${esc(cleanTxt(er.display_name || it.title))}</h3><div style="font-family:var(--mono);font-size:0.68rem;font-weight:900;">${esc(er.era_label || ERA_SHORT[curEk] || curEk)}</div></div></div>
          <div class="il-tabs">${tabs}</div>
          ${desc ? `<p class="il-desc">${esc(desc)}</p>` : ""}
          ${rows ? `<table class="il-stats">${rows}</table>` : ""}
          ${tags ? `<div class="il-tags">${tags}</div>` : ""}
          <div class="il-src">FILE: ${esc(er.source_file || it.key)}</div>
        </div></article>`;
      }).join("");

      grid.querySelectorAll(".il-tab").forEach((b) => b.onclick = () => {
        chosenTab[b.dataset.it] = b.dataset.ek;
        draw();
      });
    }

    searchEl.addEventListener("input", () => { q = searchEl.value; draw(); });
    drawControls();
    draw();
  });
})();
