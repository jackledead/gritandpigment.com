// games/radiopunk-tactics/js/chatter.js
// Personality-driven squad chatter reacting to hits, dmg types, fog/dark misses, revives, retreat-looting & weather
(function () {
  const SHARED = {
    hit: {
      Bullet:   ["Got 'em.", "Clipped 'em clean.", "Hold that lead.", "On target."],
      Physical: ["Right through the bone.", "Crack!", "Stay down.", "Clean cut."],
      Fire:     ["Smells like scorched meat!", "Light 'em up!", "Burn, bastard!"],
      Burn:     ["Smells like scorched meat!", "Keep cooking!"],
      Acid:     ["Melted that thing in acid!", "Watch 'em fizz!", "Sump eats everything."],
      Chemical: ["Breathe that in!", "Chem-soaked!"],
      Electric: ["Fried their fillings!", "Zap! Smell the ozone!"],
      Cold:     ["Frozen stiff!", "Ice in the marrow."],
    },
    miss_fog:  ["I keep missing in this fog!", "Can't see jack through this steam!", "Shooting blind in pea soup!"],
    miss_dark: ["Can't see a damn thing in this dark!", "Need a flare over here!", "Shadows are moving!"],
    miss_gen:  ["Wind took that one.", "Damn, grazed the dirt.", "Hold still!", "Wasted brass."],
    ff:        ["WATCH WHERE YOU'RE STANDING!", "Who put you in my cone?!", "Friendly! Duck next time!"],
    revive:    ["Get up, buddy.", "On your feet, we ain't done.", "Quit bleeding on my boots.", "Grab your iron and stand."],
    flee_loot: ["Grabbing this and moving!", "Need ammo, cover me!", "I'm bleeding, falling back!"],
    round_wet: ["My boots are soaked.", "Rain's messing with the sightline.", "Mud up to my ankles."],
    round_snow:["Can't feel my trigger finger.", "Breath's freezing into steam.", "Snow's burying the shells."],
    round_dark:["Keep near the coils for light.", "Stick by the fire, dark's thick.", "Watch the corners."],
    round_gen: ["Watch the flanks.", "Check your mags.", "Keep the cone clear.", "Stay off the open roads."],
  };

  const BY_PERSONALITY = {
    cautious:  { flee_loot: ["I'm so scared...", "Too hot here, pulling back!", "Cover me, I'm hurt!"], miss_gen: ["Too risky a shot.", "Should've waited."], hit: ["Thank god that landed.", "Stay back!"] },
    bold:      { hit: ["Too easy!", "Come get some!", "Next!"], miss_gen: ["Just warming up the barrel!", "Watch the next one!"], revive: ["Up! Fight's not over!"] },
    greedy:    { flee_loot: ["Dibs on the pack!", "That loot's mine!", "Checking pockets!"], hit: ["That bullet cost 3 Vredits!", "Pay up!"], round_gen: ["Somebody check those crates for coin."] },
    brawler:   { hit: ["Eat teeth!", "Close enough for me!", "Hit 'em harder!"], round_gen: ["Let's get right in their faces."] },
    sniper:    { hit: ["One breath, one drop.", "Tagged from downtown."], miss_fog: ["Fog's ruining my windage!", "Spotter! Clear this haze!"] },
    scavenger: { flee_loot: ["Good salvage here!", "Don't waste the battery!"], revive: ["You owe me half your loot, get up."] },
    zealot:    { hit: ["The Cone demands blood!", "Judgment delivered!"], revive: ["Rise! Not your hour yet!"] },
    mercy:     { revive: ["Got you, hang on!", "Breathe, buddy, I'm here."], ff: ["Oh god—sorry! Hold still!"] },
    pack:      { revive: ["Pack sticks together, up!", "Not leaving you behind!"], round_gen: ["Stay within earshot!"] },
  };

  const FERAL_LINES = {
    hit:   ["*SNARL-CRACK!*", "*TEARS CHUNK*", "*VICIOUS SNAP*"],
    bark:  ["*SHRIEKS INTO THE DARK*", "*RATTLING HOWL*", "*STATIC HISS*"],
    hurt:  ["*WHIMPERS & BACKS OFF*", "*BLEEDING SNARL*"],
  };

  const pick = (a) => (a && a.length) ? a[(Math.random() * a.length) | 0] : "";
  let lastRoundSpoke = -1;

  function pickLine(u, trigger, ctx) {
    if (!u) return "";
    if (u.isFeral) return pick(FERAL_LINES[trigger] || FERAL_LINES.hit);
    const pPool = BY_PERSONALITY[u.personality] || {};
    if (trigger === "hit") {
      if (ctx?.dmgType && SHARED.hit[ctx.dmgType] && Math.random() < 0.65) return pick(SHARED.hit[ctx.dmgType]);
      if (pPool.hit && Math.random() < 0.55) return pick(pPool.hit);
      return pick(SHARED.hit[ctx?.dmgType] || SHARED.hit.Bullet);
    }
    if (trigger === "miss") {
      if ((ctx?.fog || 0) >= 3) return pick(pPool.miss_fog || SHARED.miss_fog);
      if ((ctx?.dark || 0) >= 4) return pick(SHARED.miss_dark || SHARED.miss_dark);
      return pick(pPool.miss_gen || SHARED.miss_gen);
    }
    if (trigger === "ff") return pick(pPool.ff || SHARED.ff);
    if (trigger === "revive") return pick(pPool.revive || SHARED.revive);
    if (trigger === "flee_loot") return pick(pPool.flee_loot || SHARED.flee_loot);
    if (trigger === "round") {
      if (ctx?.weather?.isSnow) return pick(SHARED.round_snow);
      if (ctx?.weather?.isWet) return pick(SHARED.round_wet);
      if ((ctx?.dark || 0) >= 4) return pick(SHARED.round_dark);
      return pick(pPool.round_gen || SHARED.round_gen);
    }
    return "";
  }

  function maybeSpeak(u, trigger, ctx, turnNum, pushFeedFn, addFloatFn) {
    if (!u || u.hp <= 0) return;
    // Roughly 1-2 callouts per round; critical triggers (revive/ff) always allowed at high chance
    const isUrgent = trigger === "revive" || trigger === "ff" || trigger === "flee_loot";
    if (!isUrgent && trigger === "round" && lastRoundSpoke === turnNum) return;
    const chance = trigger === "revive" || trigger === "ff" ? 0.85 : trigger === "flee_loot" ? 0.55 : trigger === "miss" ? 0.35 : trigger === "hit" ? 0.25 : 0.70;
    if (Math.random() > chance) return;
    const line = pickLine(u, trigger, ctx);
    if (!line) return;
    if (trigger === "round") lastRoundSpoke = turnNum;
    if (pushFeedFn) pushFeedFn(`${u.name}: "${line}"`, u.colHex || "#f2ede2");
    if (addFloatFn) addFloatFn(u.col, u.row, line.length > 26 ? line.slice(0, 24) + ".." : line, u.colHex || "#f2ede2");
  }

  window.RPTChatter = { maybeSpeak, pickLine };
})();