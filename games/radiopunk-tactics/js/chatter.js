// games/radiopunk-tactics/js/chatter.js
// Personality-driven squad chatter with anti-repeat ring buffer, Crush/Ally named callouts, and Adrenal triggers.
(function () {
  const SHARED = {
    hit: {
      Bullet: [
        "Got 'em.", "Clipped 'em clean.", "Hold that lead.", "On target.",
        "Brass well spent.", "Punched right through.", "Eat Vaster lead.",
        "Tagged center mass.", "Caught 'em out of cover.", "That one rattled their teeth."
      ],
      Physical: [
        "Right through the bone.", "Crack!", "Stay down.", "Clean cut.",
        "Knocked the wind clean out.", "Felt that in my elbow.", "Heavy enough for you?",
        "Steel wins every argument.", "Broke something important.", "Down goes the meat."
      ],
      Fire: [
        "Smells like scorched meat!", "Light 'em up!", "Burn, bastard!",
        "Cook 'em out of that hole!", "Watch the smoke climb!", "Turned 'em into ash.",
        "Hot enough yet?", "Keep the flame feeding!", "Singed their eyebrows off."
      ],
      Burn: [
        "Smells like scorched meat!", "Keep cooking!", "Still sizzling!",
        "Fire's doing the hard work.", "Don't let 'em roll it out.",
        "Crisping up nice.", "Ash to ash.", "Let it char."
      ],
      Acid: [
        "Melted that thing in acid!", "Watch 'em fizz!", "Sump eats everything.",
        "Hear that skin hiss?", "Dissolved right through the boots.",
        "Better them than my knees.", "Nothing left but paste.",
        "That runoff bites hard.", "Green foam takes another one."
      ],
      Chemical: [
        "Breathe that in!", "Chem-soaked!", "Filter won't save 'em from that!",
        "Stings right through the eyes.", "Bad batch, good result.",
        "Air Pharma special, delivered.", "Choke on the fumes.", "That's going to blister."
      ],
      Electric: [
        "Fried their fillings!", "Zap! Smell the ozone!", "Full voltage to the jaw!",
        "Hair's standing straight up!", "Short-circuited their whole spine.",
        "Coil kissed 'em good.", "Lights out, literally.", "Copper buzz got 'em."
      ],
      Cold: [
        "Frozen stiff!", "Ice in the marrow.", "Snap like dry pipe.",
        "Winter keeps what it catches.", "Shiver through that!",
        "Frostbite beat the bullet.", "Lips turned blue already.", "Cold enough to crack bone."
      ]
    },
    miss_fog: [
      "I keep missing in this fog!", "Can't see jack through this steam!",
      "Shooting blind in pea soup!", "This haze is eating every shot.",
      "Is that a guy or a barrel?!", "Where the hell did they go?",
      "Smog's thicker than grease.", "Somebody blow this mist away.", "Aiming off pure guesses here."
    ],
    miss_dark: [
      "Can't see a damn thing in this dark!", "Need a flare over here!",
      "Shadows are moving!", "Shooting at silhouettes!",
      "Might as well throw rocks in this pitch.", "Light up a barrel, I'm blind!",
      "Too black past two hexes.", "Thought that wall blinked at me.", "Keep the coils humming, I need light."
    ],
    miss_gen: [
      "Wind took that one.", "Damn, grazed the dirt.", "Hold still!", "Wasted brass.",
      "Shot high by a knuckle.", "Ricochet off junk.", "Barrel's pulling left.",
      "Almost clipped their ear.", "Quit twitching while I aim!", "Missed. Resetting stance."
    ],
    ff: [
      "WATCH WHERE YOU'RE STANDING!", "Who put you in my cone?!", "Friendly! Duck next time!",
      "My bad, {ALLY}, stay off the muzzle line!", "Quit crowding my elbow, {ALLY}!",
      "You stepped right into it, {ALLY}!", "Sorry! Smoke jumped my barrel!",
      "Keep low when I squeeze!", "Check your lanes!"
    ],
    revive: [
      "Get up, {ALLY}.", "On your feet, {ALLY}, we ain't done.",
      "Quit bleeding on my boots, {ALLY}.", "Grab your iron and stand.",
      "Plug that hole and move.", "Not dying on my shift, {ALLY}.",
      "Up! Bite the rag later.", "Breathe. Still got fingers, still got aim.",
      "Don't make me carry you back, {ALLY}.", "Patch holds. Stand tall."
    ],
    flee_loot: [
      "Grabbing this and moving!", "Need ammo, cover me, {ALLY}!",
      "I'm bleeding, falling back!", "Snagging the pack, keep 'em busy!",
      "Too hot right there, stripping gear!", "Backstep and reload!",
      "Not leaving good scrap behind!", "Patching up behind the wall!", "Running low, diving for loot!"
    ],
    round_wet: [
      "My boots are soaked.", "Rain's messing with the sightline.", "Mud up to my ankles.",
      "Water's running down my collar.", "Keep the powder dry if you can.",
      "Slick concrete everywhere, watch steps.", "Cold rain rusts faster than blood.",
      "Everything smells like wet iron.", "Squish, squish, shoot."
    ],
    round_snow: [
      "Can't feel my trigger finger.", "Breath's freezing into steam.", "Snow's burying the shells.",
      "Get near the fires before frost sets.", "Wind's biting clean through my coat.",
      "My jaw's locked shut from the chill.", "Ice on the ladder rungs, be smart.",
      "Whiteout's creeping in slow.", "Cold kills quieter than raiders."
    ],
    round_dark: [
      "Keep near the coils for light.", "Stick by the fire, dark's thick.", "Watch the corners.",
      "Stay tight, don't lose each other.", "Muzzle flash gives away your spot.",
      "Night belongs to the beasts.", "Count heads every turn.",
      "Shadows make cover look closer.", "Stay in the lamp pools."
    ],
    round_gen: [
      "Watch the flanks.", "Check your mags.", "Keep the cone clear.", "Stay off the open roads.",
      "Use the high ledges if you've got legs.", "Mind the barrels near your cover.",
      "Call targets before you squeeze.", "Keep one eye on the downed ones.",
      "No heroes, hold the line.", "Breathe steady, pick your lane."
    ],
    hook_pull: [
      "Get over here!", "Reeled 'em clean off cover!", "Hook bit deep, yanking!",
      "Drag 'em into the teeth!", "Pulled off the perch!", "Steel cable never lies!",
      "Come say hello up close!", "Gotcha on the winch!"
    ],
    hook_resist: [
      "Bastard braced against the wire!", "Hook tore loose, no drag!", "Too heavy to yank!",
      "Feet planted like concrete.", "Lost the tug-of-war on that one.",
      "Cable snapped back dry!", "Next time I'll pull harder.", "Stronger than they look."
    ],
    frost_fail: [
      "Fingers turned to dead chalk!", "Frostbite's chewing my toes!",
      "Shivering so hard I lost aim!", "Need fire, right now!",
      "Cold just cracked right through me.", "Ice got under my ribs!",
      "Can't stop my teeth chattering!", "Stiff knees, damn this freeze!"
    ],
    frost_save: [
      "Still warm enough to fight.", "Shrugged the frost off.", "Coat's holding the wind out.",
      "Cold's got nothing on me.", "Keep moving and blood stays hot.",
      "Barely felt that gust.", "Born in worse winters.", "Good socks paid off."
    ],
    climb_ok: [
      "Clear view from up here!", "Owned the ledge!", "Boots caught clean.",
      "High ground's mine now.", "Easy haul up that wall.", "Whole field opened up!",
      "Try hitting me up here!", "Good grip, good perch."
    ],
    climb_slip: [
      "Hands slipped on the grit!", "Whoa! Damn loose rubble!", "My ankles! Bad footing!",
      "Wet stone threw me right back!", "Missed the ledge by an inch!",
      "Should've taken the ramp.", "Gravel gave out under me!", "Ow. Gravity wins this round."
    ],
    trade: [
      "Here, {ALLY}, take my spare!", "Catch, {ALLY}! Patch yourself up!",
      "Don't waste it, {ALLY}.", "Sharing keeps us breathing.",
      "You need this more than me, {ALLY}.", "Pay me back after the fight.",
      "Swapped gear, keep moving!", "Use it before you drop."
    ],
    loot_upgrade: [
      "Better iron than what I had!", "Upgrading mid-firefight, nice!", "Score! Keeping this one.",
      "Cleaned out that stash.", "Fresh hardware, feels heavy.",
      "Now we're talking.", "Loot paid off right away.", "Ditching the junk for this."
    ],
    scared: [
      "Shots are snapping right past my ears!", "Too exposed out here, I'm pinned!",
      "No cover! Get me behind a crate!", "That blast rattled my teeth loose!",
      "Too close! Keep their heads down!", "My hands are shaking, get behind something!"
    ],
    door_open: [
      "Door's open, watch the threshold!", "Breaching!", "Clear the doorway!",
      "Popping the latch, guns up!", "Look sharp on the other side!", "In we go!"
    ],
    rage_charge: [
      "NO WAITING! CHARGE IN AND SMOTHER 'EM!",
      "STOP HIDING! UP ON YOUR FEET AND RUSH WITH ME!",
      "LET'S TAKE THEIR BREATH! PUSH FORWARD!",
      "RUN 'EM DOWN BEFORE THEY RELOAD!",
      "BLOOD ON THE FLOOR, {ALLY}! MOVE YOUR BOOTS!"
    ],
    flame_panic: [
      "TOO HOT! GET THAT FIRE AWAY FROM ME!",
      "HEAT'S COOKING MY LUNGS, BACK OFF!",
      "I HATE FLAMES! SCRAMBLING OUT!"
    ],
    // 15+ Named Crush & Adrenal Talking Points
    crush_coop: [
      "Did you see that shot, {CRUSH}?!",
      "Stay tight with me, {CRUSH}.",
      "Watch my left, {CRUSH}, I've got your right!",
      "We tear 'em up better together, {CRUSH}.",
      "Looking sharp out there, {CRUSH}.",
      "Keep your head down, {CRUSH}, I'll clear this lane.",
      "Saving the best salvage for you, {CRUSH}."
    ],
    crush_hurt: [
      "NO! {CRUSH} IS HIT! YOU'RE DEAD FOR THAT!",
      "Hold on, {CRUSH}! I'm tearing straight toward you!",
      "Keep your hands off {CRUSH}!",
      "{CRUSH}!! Stay awake, I'm clearing a path!"
    ],
    crush_kill: [
      "Saw {CRUSH} go down... someone's paying in teeth!",
      "Not {CRUSH}. Not like this. Burn them all!",
      "They took {CRUSH} out. Screw cover, push forward!"
    ],
    crush_save: [
      "Not letting you bleed out on me, {CRUSH}.",
      "I've got you, {CRUSH}. Breathe slow.",
      "You owe me a drink after this, {CRUSH}."
    ],
    adrenal_fight: [
      "Heart's hammering, let's rush 'em!",
      "Blood's up! Somebody's dropping right now!",
      "Heard shots! Moving toward the noise!",
      "Adrenaline hit! Keep pushing!",
      "Saw {ALLY} take lead, nobody's getting away!"
    ],
    adrenal_flight: [
      "Too hot! Moving fast to cover!",
      "Heart's racing, get me behind concrete!",
      "Heard a blast, scrambling to high ground!",
      "Too much blood out here, falling back!",
      "{ALLY}'s bleeding bad, need better cover!"
    ],
    ally_bleed: [
      "{ALLY}'s hit! Push up and flank 'em!",
      "Hold on {ALLY}, we heard that shot!",
      "Seeing {ALLY} drop makes my trigger finger twitch!"
    ]
  };

  const BY_PERSONALITY = {
    cautious: {
      flee_loot: ["I'm so scared...", "Too hot here, pulling back!", "Cover me, I'm hurt!", "No shame in staying alive!", "Somebody draw their eyes!", "Getting behind something thick!"],
      miss_gen: ["Too risky a shot.", "Should've waited.", "Hands won't quit shaking.", "Rushed it, damn it.", "Should've hugged cover tighter."],
      hit: ["Thank god that landed.", "Stay back!", "Don't come any closer!", "Please just stay down!", "Okay, okay, that worked!"],
      frost_fail: ["We're going to freeze out here!", "Let's find a fire right now!"],
      adrenal_flight: ["Way too dangerous! Getting behind a wall NOW!", "My heart's going 200 BPM, pull back!"]
    },
    bold: {
      hit: ["Too easy!", "Come get some!", "Next!", "Line 'em up!", "Barely had to aim!", "Who else wants a turn?"],
      miss_gen: ["Just warming up the barrel!", "Watch the next one!", "Warning shot, lucky bastard!", "Making 'em dance!"],
      revive: ["Up, {ALLY}! Fight's not over!", "You're missing the fun, {ALLY}!", "Brush it off, back in!"],
      crush_coop: ["Watch how I drop this guy, {CRUSH}!", "Bet I score more kills than you, {CRUSH}!"]
    },
    greedy: {
      flee_loot: ["Dibs on the pack!", "That loot's mine!", "Checking pockets!", "Nobody touch that crate!", "Dogtags mean Vredits!"],
      hit: ["That bullet cost 3 Vredits!", "Pay up!", "Hope their boots fit!", "Worth every shell!", "Check their coat when they drop!"],
      round_gen: ["Somebody check those crates for coin.", "Don't blow up the good loot!", "Shoot cheap, save the nades.", "Keep the bodies intact enough to rob."],
      crush_coop: ["We split the bounty fifty-fifty, {CRUSH}.", "Stay close, {CRUSH}, more XP for both of us!"]
    },
    brawler: {
      hit: ["Eat teeth!", "Close enough for me!", "Hit 'em harder!", "That rung their bell!", "Get in arm's reach!"],
      round_gen: ["Let's get right in their faces.", "Guns are for people afraid to sweat.", "Who's charging with me?"],
      hook_pull: ["Closer! Right into my fist!", "Yanked right into knuckle range!"],
      adrenal_fight: ["Now my blood's hot! Come fight up close!"]
    },
    sniper: {
      hit: ["One breath, one drop.", "Tagged from downtown.", "Didn't even hear it coming.", "Clean windage, clean math."],
      miss_fog: ["Fog's ruining my windage!", "Spotter! Clear this haze!", "Can't glass past ten hexes in this soup."],
      climb_ok: ["Elevation pays the bills.", "Good perch. Nobody climbs up alive."]
    },
    scavenger: {
      flee_loot: ["Good salvage here!", "Don't waste the battery!", "Grabbing spare coils!", "Strip the copper first!"],
      revive: ["You owe me half your loot, {ALLY}, get up.", "Used my good bandages on you, {ALLY}."],
      loot_upgrade: ["Mint condition, mostly.", "Found something better than scrap!"]
    },
    zealot: {
      hit: ["The Cone demands blood!", "Judgment delivered!", "Another debt paid in ash!", "Witness the drop!"],
      revive: ["Rise, {ALLY}! Not your hour yet!", "The pit spits you back out!", "Stand! The trial continues!"],
      round_gen: ["Hold faith and hold cover!", "Every hex is sacred ground once soaked."]
    },
    mercy: {
      revive: ["Got you, {ALLY}, hang on!", "Breathe, {ALLY}, I'm here.", "Eyes on me, stay awake.", "I've got you, don't quit."],
      ff: ["Oh god, sorry {ALLY}! Hold still!", "No no no, are you okay?!", "I messed up bad, stay down!"],
      trade: ["Take this, {ALLY}, you're hurt worse than me!", "Keep yourself safe, okay?"],
      ally_bleed: ["Hold on {ALLY}, I'm coming to patch you!", "They hurt {ALLY}! Somebody help me get there!"]
    },
    pack: {
      revive: ["Pack sticks together, {ALLY}, up!", "Not leaving you behind, {ALLY}!", "No one drops alone here!"],
      round_gen: ["Stay within earshot!", "Keep flanks tight!", "Watch the guy beside you!", "Overlap your cones!"],
      trade: ["Pack shares everything, {ALLY}, take it.", "Here, keep your lane strong."]
    }
  };

  const FERAL_LINES = {
    hit: ["*SNARL-CRACK!*", "*TEARS CHUNK*", "*VICIOUS SNAP*", "*RIPPING SCRATCH*", "*BONE CRUNCH*", "*RABID LUNGE*"],
    bark: ["*SHRIEKS INTO THE DARK*", "*RATTLING HOWL*", "*STATIC HISS*", "*WET THROAT SCREAM*", "*LUNGS-OUT BARK*"],
    hurt: ["*WHIMPERS & BACKS OFF*", "*BLEEDING SNARL*", "*HISSES IN PAIN*", "*LIMPING GROWL*"],
    climb_ok: ["*SKITTERS UP CLEAN*", "*CLAWS DIG HIGH*", "*PERCHES & HISSES*", "*BOUNDS UP THE LEDGE*"],
    climb_slip: ["*SCRAPES & TUMBLES*", "*NAILS SKID ON STONE*", "*YELPS FALLING BACK*", "*LOSES FOOTHOLD*"],
    frost_fail: ["*SHIVERS VIOLENTLY*", "*FROST-CRUSTED COAT*", "*WHINES AT THE WIND*"],
    scared: ["*SHIVERS & HUGS THE DIRT*", "*PANICKED YELP*", "*TAIL TUCKED, BACKING OFF*"],
    adrenal_fight: ["*BLOOD-SCENT FRENZY!*", "*RABID CHARGE!*"],
    adrenal_flight: ["*PANICKED SCURRY!*", "*SHRIEKS & FLEES!*"]
  };

  const RECENT_LINES = [];
  const RECENT_MAX = 16;
  let lastRoundSpoke = -1;

  function pick(pool) {
    if (!pool || !pool.length) return "";
    const fresh = pool.filter((ln) => !RECENT_LINES.includes(ln));
    const src = fresh.length ? fresh : pool;
    const chosen = src[(Math.random() * src.length) | 0];
    if (chosen) {
      RECENT_LINES.push(chosen);
      while (RECENT_LINES.length > RECENT_MAX) RECENT_LINES.shift();
    }
    return chosen;
  }

  function formatTokens(line, u, ctx) {
    if (!line) return "";
    const crush = (ctx && ctx.crushName) || (u && u.crushName) || "partner";
    const ally = (ctx && ctx.allyName) || crush;
    const foe = (ctx && ctx.foeName) || "them";
    return line
      .replace(/\{CRUSH\}/g, String(crush).split(" ")[0])
      .replace(/\{ALLY\}/g, String(ally).split(" ")[0])
      .replace(/\{FOE\}/g, String(foe).split(" ")[0]);
  }

  function pickLine(u, trigger, ctx) {
    if (!u) return "";
    if (u.isFeral) return pick(FERAL_LINES[trigger] || FERAL_LINES.hit);
    const pPool = BY_PERSONALITY[u.personality] || {};

    let raw = "";
    if (trigger === "hit") {
      if (ctx && ctx.dmgType && SHARED.hit[ctx.dmgType] && Math.random() < 0.65) raw = pick(SHARED.hit[ctx.dmgType]);
      else if (pPool.hit && Math.random() < 0.55) raw = pick(pPool.hit);
      else raw = pick(SHARED.hit[ctx && ctx.dmgType] || SHARED.hit.Bullet);
    } else if (trigger === "miss") {
      if ((ctx && ctx.fog ? ctx.fog : 0) >= 3) raw = pick(pPool.miss_fog || SHARED.miss_fog);
      else if ((ctx && ctx.dark ? ctx.dark : 0) >= 4) raw = pick(pPool.miss_dark || SHARED.miss_dark);
      else raw = pick(pPool.miss_gen || SHARED.miss_gen);
    } else if (trigger === "round") {
      if (ctx && ctx.weather && ctx.weather.isSnow) raw = pick(SHARED.round_snow);
      else if (ctx && ctx.weather && ctx.weather.isWet) raw = pick(SHARED.round_wet);
      else if ((ctx && ctx.dark ? ctx.dark : 0) >= 4) raw = pick(SHARED.round_dark);
      else raw = pick(pPool.round_gen || SHARED.round_gen);
    } else if (pPool[trigger] && Math.random() < 0.55) {
      raw = pick(pPool[trigger]);
    } else if (SHARED[trigger]) {
      raw = pick(SHARED[trigger]);
    }
    return formatTokens(raw, u, ctx);
  }

  function maybeSpeak(u, trigger, ctx, turnNum, pushFeedFn, addFloatFn) {
    if (!u || u.hp <= 0) return;
    const urgentTriggers = {
      revive: 1, ff: 1, flee_loot: 1, hook_pull: 1, hook_resist: 1,
      climb_slip: 1, frost_fail: 1, trade: 1, scared: 1,
      crush_hurt: 1, crush_kill: 1, crush_save: 1, adrenal_fight: 1, adrenal_flight: 1, ally_bleed: 1
    };
    const isUrgent = !!urgentTriggers[trigger];
    if (!isUrgent && trigger === "round" && lastRoundSpoke === turnNum) return;

    const chance = (trigger === "crush_hurt" || trigger === "crush_kill" || trigger === "crush_save") ? 0.96
      : isUrgent ? 0.80
      : trigger === "crush_coop" ? 0.50
      : trigger === "miss" ? 0.36
      : trigger === "hit" ? 0.28
      : trigger === "climb_ok" ? 0.42
      : trigger === "frost_save" ? 0.22
      : 0.65;

    if (Math.random() > chance) return;
    const line = pickLine(u, trigger, ctx);
    if (!line) return;
    if (trigger === "round") lastRoundSpoke = turnNum;
    if (pushFeedFn) pushFeedFn(`${u.name}: "${line}"`, u.colHex || "#f2ede2");
    if (addFloatFn) {
      addFloatFn(u.col, u.row, line.length > 26 ? line.slice(0, 24) + ".." : line, u.colHex || "#f2ede2");
    }
  }

  window.RPTChatter = { maybeSpeak, pickLine, SHARED, BY_PERSONALITY, FERAL_LINES };
})();