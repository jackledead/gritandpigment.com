// games/radiopunk-tactics/js/tooltips.js
// 2-second hover tooltip dictionary (120+ grounded entries) & viewport-safe popup controller.
(function () {
  var DELAY_MS = 2000;
  var tipEl = null;
  var hoverTimer = null;
  var canvasTimer = null;
  var activeTarget = null;
  var lastMouse = { x: 0, y: 0 };

  // Over 120 grounded tooltips across stats, poses, statuses, buttons, terrain, weather, factions & overworld rules.
  var TIPS = {
    // --- CORE UNIT STATS & PROGRESSION ---
    stat_str: { title: "STR (Strength)", tag: "STAT", body: "Drives melee brawling punch, Breaching Hook contested drag rolls, and resistance against being melee-SCARED." },
    stat_dex: { title: "DEX (Dexterity)", tag: "STAT", body: "Drives Running momentum (+1d[DEX] bonus hexes), steep ledge climbing checks, explosion SCARED saves, and Called Shot accuracy." },
    stat_con: { title: "CON (Constitution)", tag: "STAT", body: "Drives cold/frostbite checks, gun-fire suppression SCARED saves when caught in the open, and per-Z-level fall damage survival." },
    stat_ac:  { title: "AC (Armor Class)", tag: "STAT", body: "Target number an attacker must beat on d20 + Aim modifiers. Boosted by cover (+3 to +5), low poses (+1 to +3), and lowered by SCARED or EXPOSED (-2)." },
    stat_hp:  { title: "HP (Hit Points)", tag: "VITAL", body: "Dropping to 0 HP downs a unit for 3 bleedout turns (if under the 2-revive limit). After 2 lifetime revives, dropping to 0 HP is fatal." },
    stat_xp:  { title: "XP & Exponential Levels (Max LV 15)", tag: "PROGRESSION", body: "LV 1->10 scales 100..900 XP; LV 10->11 needs 1000 XP, then doubles each level (2000, 4000, 8000...). Actions share 40% XP with living squadmates." },
    stat_elev:{ title: "Elevation (Z-Level)", tag: "TACTICS", body: "Higher Z gives +2 hex range and +1.5 Aim per Z above target (capped +10). Shooting uphill suffers -1.5 Aim per Z and +2 rim cover. Falling 2+ Z rolls CON per level fallen." },
    stat_rev: { title: "Permanent Revive Cap (0/2)", tag: "PERMADEATH", body: "Each character can only be revived twice across an entire World Crawl campaign. On their 3rd drop to 0 HP, they die immediately." },

    // --- POSES (HEIGHT OUT OF 7) ---
    pose_running:   { title: "Running Pose (Height 7/7)", tag: "POSE", body: "Auto-activates after moving while standing. Rolls +1d[DEX] momentum hexes each turn; moving 4+ hexes shakes off 1 SCARED stack and adds +1 melee charge dmg. -1 Aim." },
    pose_standing:  { title: "Standing Pose (Height 6/7)", tag: "POSE", body: "Standard posture. +0 range, 1.0x speed, +0 AC. Moving once shifts automatically into Running." },
    pose_crouching: { title: "Crouching Pose (Height 4/7)", tag: "POSE", body: "0.50x move speed, +1 AC, +1 Aim, -2 hex range (range penalty cancelled on high ground Z+2). Stronger cover behind crates (+5 AC). Costs 1 wildcard action to shift." },
    pose_prone:     { title: "Prone Pose (Height 2/7)", tag: "POSE", body: "0.25x move speed, +3 AC, +2 Aim, -3 hex range (cancelled on high ground Z+2). Drops below low walls/crates. Costs 1 wildcard action to shift." },
    pose_crawling:  { title: "Crawling Pose (Height 1/7)", tag: "POSE", body: "0.35x move speed, +3 AC, -1 Aim, -3 hex range. Lowest profile on the grid to slip behind low cover while hurt." },

    // --- THERMAL SCALE (-100 TO +100) ---
    therm_pyro:  { title: "Pyro / Fire Lover (+1 to +100)", tag: "THERMAL", body: "Loves fighting near burning hexes (+1 Aim & morale warmth), prefers fire positions, but loses -1 to -3 movement in snow and frozen weather." },
    therm_frost: { title: "Frost / Cold Lover (-1 to -100)", tag: "THERMAL", body: "Gains +1 to +4 bonus momentum hexes in snow/frozen weather, but dreads fire (CON check vs SCARED, Adrenal Flight panic, and AI flees flames)." },

    // --- STATUS TAGS & BONDS ---
    st_aim_up:   { title: "Aim Surge", tag: "BUFF", body: "Temporary Aim bonus (+5% per point) from Stimulants, Blink Blue nades, Adrenal Fight, or nearby Fire warmth." },
    st_aim_dn:   { title: "Aim Penalty", tag: "DEBUFF", body: "Temporary Aim loss from frostbite, arm cripple, feral barks, or stagnation camping." },
    st_ac_up:    { title: "Armor / Brace Surge", tag: "BUFF", body: "Temporary AC bonus from Vine Trap vines, Adrenal Flight, or hunkering down." },
    st_ac_dn:    { title: "Rattled Defense", tag: "DEBUFF", body: "Temporary AC loss caused by feral Beast Barks or Vine Trap thorns." },
    st_poison:   { title: "Sump Tar Poison", tag: "HAZARD", body: "Deals 3 Acid/Chemical damage at the start of the unit's turn until duration expires or healed with a Health Kit." },
    st_scared:   { title: "Scared / Suppressed (-1 AC/stack)", tag: "MORALE", body: "Stacks up to -5 AC for 2 rounds. Triggered by open-field gunfire (CON save), nearby explosions (DEX save), or melee hits (STR contest). Running 4+ hexes shakes 1 stack." },
    st_jam:      { title: "Weapon Jammed (1d4 Turns)", tag: "WEAPON", body: "Gun jammed due to bad weather or weapon hindrance. Cannot fire ranged until turns expire, you swap weapons, or you loot a fallen body." },
    st_leg:      { title: "Leg Crippled (2 Turns)", tag: "INJURY", body: "Caused by leg/feet shots (1/10 hit roll or Called Shot). Halves movement range and blocks Running momentum until healed/expired." },
    st_arm:      { title: "Arm Crippled (2 Turns)", tag: "INJURY", body: "Caused by arm shots (1/10 hit roll or Called Shot). Prevents throwing grenades and lowers Aim until healed/expired." },
    st_crush:    { title: "Squad Crush Bond", tag: "MORALE", body: "Formed via philosophy or hidden sexuality compatibility. Within 2 hexes: +35% shared XP, plus +15% Aim (bold) or +2 AC (defensive). Watching them drop sparks Adrenal rage." },
    st_fight:    { title: "Adrenal Fight Surge", tag: "ADRENAL", body: "Triggered by pain, gunfire sounds, or allied blood (2x for empathetic psyches). Grants +2 Move, +2 Aim, and pushes the unit toward enemies." },
    st_flight:   { title: "Adrenal Flight Surge", tag: "ADRENAL", body: "Triggered by heavy pain, flames (for Cold Lovers), or panic. Grants +2 Move, +2 AC, and pulls toward cover." },
    st_dmg:      { title: "Close/Stat Damage Bonus", tag: "STAT", body: "Bonus melee and close-combat damage from character experience and physical conditioning." },

    // --- 8 RESISTANCES ---
    res_phys: { title: "Physical Resistance", tag: "RESIST", body: "Percent damage reduction against melee strikes, thrown axes, spears, hooks, and fall impacts." },
    res_bull: { title: "Bullet Resistance", tag: "RESIST", body: "Percent damage reduction against ballistic pistols, SMGs, rifles, carbines, and shotgun pellets." },
    res_fire: { title: "Fire Resistance", tag: "RESIST", body: "Percent damage reduction against Adrenal Fire bombs and direct flame bursts." },
    res_burn: { title: "Burn Resistance", tag: "RESIST", body: "Percent damage reduction against standing on burning terrain tiles." },
    res_acid: { title: "Acid Resistance", tag: "RESIST", body: "Percent damage reduction against Chemthrower sprays and green Acid Pools (Filterers start with 30%)." },
    res_chem: { title: "Chemical Resistance", tag: "RESIST", body: "Percent damage reduction against Sump Tar toxins and chemical vapors (Filterers start with 35%)." },
    res_elec: { title: "Electric Resistance", tag: "RESIST", body: "Percent damage reduction against Shock Javelins and Radio Coil blasts (Jolt Bats start with 50%)." },
    res_cold: { title: "Cold Resistance", tag: "RESIST", body: "Percent reduction vs Frostbite & Frost Lickers, plus adds to Cold CON saves (Frost Lickers 55%, Nords/Bearkin/Walruskin innate)." },

    // --- TOP BAR & ACTION PANEL CONTROLS ---
    ui_menu:      { title: "Main Menu", tag: "UI", body: "Launch Quick Play skirmishes, World Crawl campaigns, Live 10-Match sims, 10-Day Master Logs, or online lobby rooms." },
    ui_world:     { title: "Overworld Map", tag: "UI", body: "Return to the 18x12 World Crawl map to travel, trade, invest in settlements, and track roving warbands." },
    ui_possess:   { title: "Possess AI Squad", tag: "TAKEOVER", body: "Double-confirmed takeover: halts AI autopilot and hands manual control of the active squad straight to you." },
    ui_zoom_out:  { title: "Zoom Out (-)", tag: "CAMERA", body: "Pull camera out for a wider view of skywalks, flanks, and terrain." },
    ui_zoom_reset:{ title: "Reset Zoom (0)", tag: "CAMERA", body: "Snap zoom cleanly back to 100% crisp pixel alignment." },
    ui_zoom_in:   { title: "Zoom In (+)", tag: "CAMERA", body: "Zoom closer onto units, doors, ladders, and cover props (nearest-neighbor crisp)." },
    ui_center:    { title: "Center Camera (C)", tag: "CAMERA", body: "Pan camera smoothly onto the currently selected fighter." },
    ui_z_down:    { title: "Z-Slice Down ([)", tag: "DF SLICE", body: "Lower the visible elevation ceiling by 2 Z-levels. Tiles above fade translucent so you can see and click under bridges and roofs." },
    ui_z_label:   { title: "Reset Z-Slice (Z:ALL)", tag: "DF SLICE", body: "Click to show all Z-levels solidly again (from ground courtyard up to Z19 roofs)." },
    ui_z_up:      { title: "Z-Slice Up (])", tag: "DF SLICE", body: "Raise the visible elevation ceiling by 2 Z-levels." },
    ui_timescale: { title: "Time Scale (0.5x / 1x / 2x / 3x)", tag: "SPEED", body: "Cycles AI thinking delays, walking speed, projectiles, and World Crawl auto-runner pace live without changing d20 math." },
    ui_fps:       { title: "Graphics & Potato 64px Mode", tag: "ENGINE", body: "Cycles FULL -> MID -> PI LOW -> POTATO 64px (32-color Jackle-32 pack). Triggers a clean reload to keep Pi RAM spotless while preserving MP math." },
    ui_log:       { title: "Verbose Debug & Tick Report", tag: "DIAGNOSTICS", body: "Shows caught JS errors, RocketMan per-phase frame timings (Tick Report), and the Reset Device Cap button." },
    ui_time:      { title: "Time of Day", tag: "ATMOS", body: "Day (08-16) = 0/7 darkness. Dusk/Dawn = 3/7. Night (20-05) = 6/7 darkness (-Aim in unlit hexes). Fires, coils & terminals create light pools." },
    ui_weather:   { title: "19-Hex Weather & Pressure", tag: "WEATHER", body: "Barometric pressure front (mb). Fog/Rain/Snow cut visibility & Aim and raise Gun Jam risk in wet/storms. Cold weather forces CON checks unless near fire." },
    ui_turn:      { title: "Turn & Active Faction", tag: "TURN", body: "Displays current round number and which faction is acting (or SPECTATE AI during Screensaver / Auto-Runner)." },
    ui_think:     { title: "AI IQ Roll (1d6)", tag: "AI", body: "Each AI unit rolls 1d6 before acting: 1-2 Impulsive, 3-4 Steady, 5-6 Smart Tactical (uses cover, hooks, barrels, ladders & co-op)." },

    // --- ACTION PIPS & COMBAT BUTTONS ---
    pip_mov:      { title: "Move / Grenade Pip", tag: "ACTION", body: "Green when this unit can still walk, climb, zipline, open a door, or throw a grenade this turn." },
    pip_atk:      { title: "Shoot / Melee Pip", tag: "ACTION", body: "Green when this unit can still fire a weapon, swing melee, use Breaching Hook, or arm Overwatch." },
    pip_itm:      { title: "Item / Revive / Pose Pip", tag: "ACTION", body: "Green when this unit can still use a consumable, patch/revive an adjacent ally, or spend a wildcard action to shift pose." },
    act_primary:  { title: "Shoot / Hit / Dash [1]", tag: "COMBAT", body: "Click an enemy to shoot (or melee at 1 hex), click cover/cars/barrels to smash them, or click teal hexes to move. Feral beasts Dash-lunge instead of shooting." },
    act_nade:     { title: "Throw Grenade / Beast Bark [2]", tag: "COMBAT", body: "Sentients lob a 5-color grenade (1-turn arm cooldown, blocked if Arm Crippled). Feral beasts unleash an AoE Bark cutting enemy AC & Aim across 7 hexes." },
    act_item:     { title: "Use Item / Patch / Revive [3]", tag: "COMBAT", body: "Consumes active bag slot (+12 HP heal or +15% Aim/+3 Move surge), or revives an adjacent downed pal (up to 2 lifetime revives)." },
    act_ow:       { title: "Overwatch [O] (3-Turn Cooldown)", tag: "SKILL", body: "Unlocked randomly at LV 3+. Drops into Crouch/Prone and ends turn to auto-shoot the first enemy moving or breaching a door into sightline." },
    act_snap:     { title: "Target Snapping (Toggle)", tag: "AIM ASSIST", body: "When ON, auto-highlights the best sightline enemy target in cyan. Click any other hex, crate, or foe to override freely." },
    act_part:     { title: "Called Shot Body Part [B]", tag: "CALLED SHOT", body: "BODY = normal 6/10 Chest, 1/10 Head, Hand, Legs, Arm. Picking a specific part rolls a hard DEX check vs target AC & range for targeted maiming." },
    act_tab:      { title: "Cycle Ready Squadmate [TAB]", tag: "UI", body: "Jumps selection to your next living squad member with remaining actions." },
    act_end:      { title: "End Turn [E]", tag: "TURN", body: "Passes the turn to the next faction, ticks hazards/cooldowns/bleedouts, and advances round lighting & weather." },

    // --- GRENADES ---
    nade_red:     { title: "Crimson Blood Nade", tag: "GRENADE", body: "13 dmg across 7-hex ring, blood splatter decals, and heals thrower for 50% of enemy flesh damage dealt. 1-turn arm cooldown." },
    nade_yellow:  { title: "Adrenal Fire Nade", tag: "GRENADE", body: "16 Fire dmg across 7-hex ring, scorches concrete, ignites 4-turn fire tiles (4 burn/turn), and triggers DEX SCARED checks. 1-turn arm cooldown." },
    nade_blue:    { title: "Blink Blue Nade", tag: "GRENADE", body: "10 dmg on target hex, teleports the thrower straight onto the impact hex (or adjacent), and grants +1 Aim. Great for revives or cliff escapes." },
    nade_green:   { title: "Vine Trap Nade", tag: "GRENADE", body: "Spawns a 4-turn living briar zone across 7 hexes: heals allies +3 HP/+2 AC per turn while hurting & slowing enemies (-2 AC, -10% Aim)." },
    nade_black:   { title: "Sump Tar Nade", tag: "GRENADE", body: "14 dmg across 7-hex ring, leaves dark Sump Tar pools, and inflicts 3 turns of Poison (3 dmg/turn)." },

    // --- WEAPON HINDRANCES (FLAWS) ---
    flaw_aim: { title: "Flaw: Bent Sight (-2 Aim)", tag: "HINDRANCE", body: "Weapon penalty: -2 Aim on every shot. Snipers hate this flaw and AI will upcycle to cleaner guns off bodies." },
    flaw_dmg: { title: "Flaw: Weak Powder (-2 Dmg)", tag: "HINDRANCE", body: "Weapon penalty: -2 base damage baked into this gun/blade. AI looks to swap this out on corpses." },
    flaw_mag: { title: "Flaw: Tight Spring (-2 Mag)", tag: "HINDRANCE", body: "Weapon penalty: smaller magazine capacity. Heavy gunners dislike this and try to upcycle." },
    flaw_jam: { title: "Flaw: Rusty Bolt (+12% Jam)", tag: "HINDRANCE", body: "Weapon penalty: +12% higher risk of jamming for 1d4 turns, especially in rain, snow, or sandstorms." },
    flaw_ff:  { title: "Flaw: Hair Trigger (+10% Scatter)", tag: "HINDRANCE", body: "Weapon penalty: jumpy trigger increases scatter and friendly-fire risk on poor rolls." },

    // --- 6 IDEOLOGICAL FACTIONS ---
    fac_firstman:   { title: "Firstman Remnants", tag: "FACTION", body: "Led by Firstman, mostly Nords (~67%) + ~33% other sentients, no feral pets. Disciplined high-cover fighters." },
    fac_scavs:      { title: "Sea of Scavs", tag: "FACTION", body: "Equal mix of mutants, scavengers, and kin with 5% feral pets. Opportunistic looters & gun-runners." },
    fac_lurkers:    { title: "Rotten Lurkers", tag: "FACTION", body: "75% Sunken Ladies & Skirt Zombies plus mutants/undead and 25% feral critters. Love dark ruins & chemical weapons." },
    fac_vaster:     { title: "Vaster Loyalists", tag: "FACTION", body: "Togi, human-like troops, Filterers, and Elves (zero Firstman portraits), 2% pets + 15% Jolt Bats & Stix Walkers." },
    fac_frozen:     { title: "Frozen Survivors", tag: "FACTION", body: "3x weight for Sealkin, Walruskin, Blubberkin, Houndkin & Pigfolk; 2x Frost Lickers. Thrive in snow & docks." },
    fac_modredites: { title: "Modredites", tag: "FACTION", body: "Ruthless raiders & empire builders. Carry violent/raiding tendencies even on calm base rolls, charge in & sack settlements." },

    // --- OVERWORLD & CONQUEST ---
    wc_goal:    { title: "Squad Goal (1d4 + Personality)", tag: "AI / CRAWL", body: "Greedy chases Vredits & XP; Lustful builds big bonded crews; Violent hunts warbands & raids towns; Survive invests & guards food/HP." },
    wc_day:     { title: "Campaign Clock", tag: "OVERWORLD", body: "Travel costs 3 hours; Resting costs 8 hours. Daily ticks advance weather fronts, settlement stocks, investments, warbands, and sieges." },
    wc_fuel:    { title: "Vehicle Fuel", tag: "SUPPLY", body: "Consumed 1 per hex traveled. Running out forces squads to hike on Food rations (-2 HP per hex)." },
    wc_food:    { title: "Squad Rations", tag: "SUPPLY", body: "Used for Resting (2 Food, +10 HP) and emergency marching. At 0 Food & 0 Fuel, party members starve (-5 HP/hex) until death." },
    wc_creds:   { title: "Vredits (V)", tag: "CURRENCY", body: "Spent on recruiting (35V), supplies (18V), trading hardware, and tier 1-3 settlement investments." },
    wc_biome:   { title: "Local Sector Biome", tag: "REGION", body: "Determines tactical map layout if a battle starts here (Hospital Ruin, Tar Canyon, Broken Overpass, Silt Ziggurat, Cargo Deck, Treehouse Marsh)." },
    wc_walls:   { title: "Inside vs Outside Walls", tag: "SIEGE", body: "Shopping, recruiting, and Fief Hub access require stepping inside the walls. Enemy gates & besieged towns bar entry until cleared outside." },
    wc_fac:     { title: "Faction Allegiance", tag: "DIPLOMACY", body: "Independent squads pay a 30% tax on hub profits. Joining a faction waives ally taxes but triggers hostile rival warbands." },
    wc_weather: { title: "Overworld Weather Front", tag: "WEATHER", body: "High (H) and Low (L) pressure centers drift across the map, shifting the 19-hex Weather Flower before battles." },
    wc_claims:  { title: "Hex Territory Claims (%)", tag: "CONQUEST", body: "Winning battles, founding outposts, and roving warbands spread faction control percentages across map hexes." },
    wc_enter:   { title: "Sweep Hex / Contract Skirmish", tag: "OVERWORLD", body: "Launch a tactical skirmish on the current hex to clear threats, earn Vredits/Food/Fuel, and claim territory." },
    wc_loadout: { title: "Squad Loadout & Stash", tag: "GEAR", body: "Swap guns, melees, grenades, and 3 consumable slots between your squad and shared stash before dropping into battle." },
    wc_shop:    { title: "Highrise / Outpost Trader", tag: "ECONOMY", body: "Buy weapons, grenades, and meds into your stash, or sell beast salvage and dogtags. Requires being inside friendly walls." },
    wc_hub:     { title: "Fief Hub, Investments & Garrison", tag: "CONQUEST", body: "Inspect finite hub stocks (Vredits/Food/Fuel/Scrap), build 1 Tier 1-3 business, station wounded wardens to heal (+6/day), or break active sieges." },
    wc_step_w:  { title: "Step Inside / Exit Walls", tag: "OVERWORLD", body: "Move inside settlement gates for safe business (or leave outside to fight sieges and travel). Trapped inside a starving siege drains party HP!" },
    wc_recruit: { title: "Recruit Fighter (35 V)", tag: "CREW", body: "Hire a new cross-species fighter matching your faction weights (max 6 active party, up to 4 more per hub garrison)." },
    wc_buysup:  { title: "Buy +4 Fuel & +4 Food (18 V)", tag: "SUPPLY", body: "Draws real finite fuel and food from the settlement's current stock. Depleted towns must recover or be skipped." },
    wc_rest:    { title: "Rest Party (2 Food, +10 HP)", tag: "RECOVERY", body: "Spends 8 hours and 2 Food to heal every fighter +10 HP and advance daily conquest/weather ticks." },
    wc_auto:    { title: "Auto-Runner Toggle", tag: "AUTOPILOT", body: "Lets the AI weight engine drive your squad across the overworld, raid, invest, trade, and fight battles automatically." },
    roster_unit:{ title: "Squad Unit Row", tag: "SQUAD", body: "Click to inspect or center camera on this unit. Green = healthy, Red border = Downed (bleedout countdown), Struck = Dead/Looted." }
  };

  function ensureTipEl() {
    if (tipEl) return tipEl;
    tipEl = document.createElement("div");
    tipEl.id = "rpt-tooltip";
    tipEl.style.cssText = [
      "position:fixed",
      "z-index:99999",
      "display:none",
      "max-width:290px",
      "background:#141512",
      "color:#f2ede2",
      "border:3px solid #080807",
      "box-shadow:5px 5px 0 #080807, 0 0 0 2px #c5b66e",
      "padding:8px 10px",
      "font-family:'Courier New',monospace",
      "font-size:10px",
      "line-height:1.42",
      "pointer-events:none"
    ].join(";");
    document.body.appendChild(tipEl);
    return tipEl;
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function showTipAt(x, y, data) {
    if (!data || (!data.title && !data.body)) return;
    var el = ensureTipEl();
    var tagHtml = data.tag
      ? '<span style="background:#c5b66e;color:#080807;padding:1px 4px;font-weight:900;font-size:8px;margin-left:6px;">' + esc(data.tag) + "</span>"
      : "";
    el.innerHTML =
      '<div style="color:#d9ff3b;font-weight:900;font-size:11px;border-bottom:1px solid #35372e;padding-bottom:3px;margin-bottom:4px;">' +
      esc(data.title || "") + tagHtml + "</div>" +
      '<div style="color:#e8e4d8;">' + esc(data.body || "") + "</div>";
    el.style.display = "block";
    var w = el.offsetWidth || 260;
    var h = el.offsetHeight || 80;
    var vw = window.innerWidth || 1024;
    var vh = window.innerHeight || 700;
    var left = (x + 14 + w > vw - 8) ? Math.max(8, x - w - 12) : (x + 14);
    var top = (y + 16 + h > vh - 8) ? Math.max(8, y - h - 12) : (y + 16);
    el.style.left = Math.round(left) + "px";
    el.style.top = Math.round(top) + "px";
  }

  function hideTip() {
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
    if (canvasTimer) { clearTimeout(canvasTimer); canvasTimer = null; }
    activeTarget = null;
    if (tipEl) tipEl.style.display = "none";
  }

  function resolveTipForElement(el) {
    if (!el) return null;
    var key = el.getAttribute("data-tip");
    if (key && TIPS[key]) return TIPS[key];
    var customTitle = el.getAttribute("data-tip-title");
    var customBody = el.getAttribute("data-tip-body");
    if (customTitle || customBody) {
      return {
        title: customTitle || "Info",
        tag: el.getAttribute("data-tip-tag") || "",
        body: customBody || ""
      };
    }
    return null;
  }

  function bindGlobalListeners() {
    document.addEventListener("mousemove", function (e) {
      lastMouse.x = e.clientX;
      lastMouse.y = e.clientY;
    }, { passive: true });

    document.addEventListener("mouseover", function (e) {
      var hit = e.target && e.target.closest ? e.target.closest("[data-tip], [data-tip-title]") : null;
      if (hit === activeTarget) return;
      hideTip();
      if (!hit) return;
      activeTarget = hit;
      var payload = resolveTipForElement(hit);
      if (!payload) return;
      hoverTimer = setTimeout(function () {
        if (activeTarget === hit && document.body.contains(hit)) {
          showTipAt(lastMouse.x, lastMouse.y, payload);
        }
      }, DELAY_MS);
    });

    document.addEventListener("mouseout", function (e) {
      if (!activeTarget) return;
      var rel = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest("[data-tip], [data-tip-title]") : null;
      if (rel !== activeTarget) hideTip();
    });

    document.addEventListener("pointerdown", hideTip, { passive: true });
    document.addEventListener("wheel", hideTip, { passive: true });
    document.addEventListener("keydown", hideTip, { passive: true });
  }

  function scheduleCanvasTip(clientX, clientY, buildFn) {
    if (canvasTimer) { clearTimeout(canvasTimer); canvasTimer = null; }
    if (tipEl) tipEl.style.display = "none";
    lastMouse.x = clientX;
    lastMouse.y = clientY;
    if (!buildFn) return;
    canvasTimer = setTimeout(function () {
      var data = buildFn();
      if (data) showTipAt(lastMouse.x, lastMouse.y, data);
    }, DELAY_MS);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindGlobalListeners);
  else bindGlobalListeners();

  window.RPTTooltips = {
    DELAY_MS: DELAY_MS,
    TIPS: TIPS,
    showTipAt: showTipAt,
    hideTip: hideTip,
    scheduleCanvasTip: scheduleCanvasTip
  };
})();