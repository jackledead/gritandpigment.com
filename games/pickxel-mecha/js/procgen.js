// js/procgen.js
import { ELEMENTS } from './registry.js';
import { ModifierManager, ModifierFactory } from './modifiers.js';

// ELEMENTS, WEAPON_CATEGORIES, and MELEE_CATEGORIES are now defined in registry.js

// ── Melee categories ──────────────────────────────────────────────────────────


// ─────────────────────────────────────────────────────────────────────────────
export class ProcGen {
    static randomRange(min,max){return Math.floor(Math.random()*(max-min+1))+min;}
    static randomFloat(min,max){return Math.random()*(max-min)+min;}
    static randomElement(arr){return arr[Math.floor(Math.random()*arr.length)];}
    static chance(pct){return Math.random()<pct;}

    static countMechParts(inventory){
        return inventory.filter(i=>window.REGISTRY.MECH_PART_CATEGORIES.includes(i.partCategory||'')).length;
    }

    static randomWorldItem(){return{...this.randomElement(window.REGISTRY.WORLD_ITEMS)};}

    // ── NEW: Clothing / Apparel Generator ────────────────────────────────────
    static generateClothing(level = 1) {
        const slots =['head', 'torso', 'legs', 'feet'];
        const slot = this.randomElement(slots);
        const materials =[
            { mat: 'Scavenged', cold: 5, heat: 5, arm: 2, spd: 0 },
            { mat: 'Leather',   cold: 15, heat: 0, arm: 5, spd: -0.02 },
            { mat: 'Thermal',   cold: 30, heat: -5, arm: 1, spd: 0 },
            { mat: 'Cooling',   cold: 0, heat: 25, arm: 1, spd: 0 },
            { mat: 'Kevlar',    cold: 10, heat: 5, arm: 15, spd: -0.05 },
            { mat: 'Plated',    cold: 5, heat: -5, arm: 25, spd: -0.1 },
            { mat: 'Mesh',      cold: 2, heat: 15, arm: 2, spd: 0.02 }
        ];
        const m = this.randomElement(materials);
        
        const names = {
            head:['Goggles', 'Helmet', 'Hood', 'Mask', 'Bandana', 'Wide Brimmed Hat'],
            torso:['Jacket', 'Vest', 'Coat', 'Rig', 'Harness', 'Bikini Top', 'Denim Vest'],
            legs:['Pants', 'Chaps', 'Greaves', 'Fatigues', 'Shorts', 'Bikini Bottom', 'Cargo Pants'],
            feet:['Boots', 'Shoes', 'Cleats', 'Stompers', 'Sandals', 'Combat Boots']
        };
        const name = `${m.mat} ${this.randomElement(names[slot])}`;
        const hue = this.randomRange(0, 360);

        const clothing = new window.Clothing({
            id: 'cloth_' + Math.random().toString(36).substr(2,9),
            name: name,
            value: (Math.abs(m.cold) + Math.abs(m.heat) + m.arm) * level * 2,
            weight: 2,
            slot: slot,
            cold_insulation: m.cold * level,
            heat_insulation: m.heat * level,
            armor: m.arm * level,
            speedMod: m.spd,
            condition: 100, // Starts pristine when generated fresh
            hue: hue
        });

        // Apply random modifier to generated clothing
        this.applyRandomModifier(clothing, 'clothing', level);

        return clothing;
    }

    // ── Textures ──────────────────────────────────────────────────────────────
    static generateTexture(w,h,textureType,baseHue){
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        const ctx=canvas.getContext('2d');const imgData=ctx.createImageData(w,h);const data=imgData.data;
        for(let i=0;i<data.length;i+=4){
            const noise=Math.random(),px=(i/4)%w,py=Math.floor((i/4)/w);
            let r,g,b,a=255;
            if(textureType==='rust'){const ir=noise>0.7,ll=ir?this.randomRange(20,50):this.randomRange(40,60);const rgb=this.hslToRgb((ir?20:baseHue)/360,ir?0.8:0.3,ll/100);r=rgb[0];g=rgb[1];b=rgb[2];}

            else if(textureType==='meat'){const vein=Math.sin(px*0.5)*Math.cos(py*0.5)>0.5;const rgb=this.hslToRgb(350/360,0.8,vein?0.3:0.5);r=rgb[0];g=rgb[1];b=rgb[2];}
            else if(textureType==='clockwork'){const ie=(px%10===0||py%10===0);const rgb=this.hslToRgb(40/360,0.6,ie?0.2:0.6+noise*0.2);r=rgb[0];g=rgb[1];b=rgb[2];}
            else if(textureType==='dirt'){const rgb=this.hslToRgb(35/360,0.3,(noise>0.85?0.2:0.4)+Math.random()*0.05);r=rgb[0];g=rgb[1];b=rgb[2];}
            else if(textureType==='carbon'){const weave=((px+py)%4===0);const rgb=this.hslToRgb(baseHue/360,0.2,weave?0.15:0.3+noise*0.1);r=rgb[0];g=rgb[1];b=rgb[2];}
            else if(textureType==='bone'){const rgb=this.hslToRgb(50/360,0.25,0.75+noise*0.15);r=rgb[0];g=rgb[1];b=rgb[2];}
            else{const rgb=this.hslToRgb(baseHue/360,0.5,0.4+noise*0.2);r=rgb[0];g=rgb[1];b=rgb[2];}
            data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=a;
        }
        ctx.putImageData(imgData,0,0);return canvas;
    }

    // ── Weapon by category ────────────────────────────────────────────────────
    static generateWeaponByCategory(category,level=1){
        const cat=window.REGISTRY.WEAPON_CATEGORIES[category];
        if(!cat)return this.generateGunData(level);
        const eRoll=Math.random();
        let element;
        if(eRoll<0.55)element='Physical';else if(eRoll<0.68)element='Heat';
        else if(eRoll<0.78)element='Cold';else if(eRoll<0.85)element='Acid';
        else if(eRoll<0.91)element='Light';else if(eRoll<0.96)element='Nuclear';
        else element=this.randomElement(Object.keys(ELEMENTS));
        const baseDmg=this.randomRange(8,18)*level;
        const damage=Math.round(baseDmg*this.randomFloat(cat.dmgMult[0],cat.dmgMult[1]));
        const speed=this.randomRange(cat.speed[0],cat.speed[1]);
        const fireRate=this.randomRange(cat.fireRate[0],cat.fireRate[1]);
        const spread=this.randomRange(cat.spread[0],cat.spread[1]);
        const projCount=cat.projCount[0]===cat.projCount[1]?cat.projCount[0]:this.randomRange(cat.projCount[0],cat.projCount[1]);
        const ammoCost=this.randomRange(cat.ammoCost[0],cat.ammoCost[1]);
        const isGrenade=cat.subtype==='grenade', isRocket=cat.subtype==='rocket';
        
        // RESTORED PIXEL ART GENERATORS
        const sprite=isGrenade?this.generateGrenadeLauncherSprite(Math.random()):this.generateGunSprite(Math.random());
        
        const catNames={
            handgun:['Scrap Pistol','Weld Handgun','Junk Revolver'],assault_rifle:['Scrap AR','Weld Rifle','Salvage Carbine'],
            sniper:['Scrap Sniper','Rail Marksman','Pipe Rifle'],shotgun:['Scrap Shotgun','Weld Scattergun','Junk Blaster'],
            smg:['Scrap SMG','Weld Subgun','Salvage Sprayer'],minigun:['Scrap Minigun','Weld Gatling','Junk Chaingun'],
            grenade_launcher:['Scrap GL','Breech Launcher','Crude Lobber'],rocket_launcher:['Scrap RPG','Weld Rocket','Junk Launcher'],
            flechette:['Scrap Flechette','Weld Needle','Junk Dart'],carbine:['Scrap Carbine','Weld Plinker','Junk Scout'],
        };
        const name=`${this.randomElement(catNames[category]||['Scrap Gun'])} ${element!=='Physical'?element+'-':''}[${category.replace('_',' ')}]`;
        const weapon = {
            id:'gun_'+Math.random().toString(36).substr(2,9),
            name,category,element,damage,fireRate,fireMode:cat.fireMode,
            projectileCount:projCount,spread,speed,ammoCost,ammoType:'Ammo',
            weaponSubtype:cat.subtype,edgePenalty:cat.edgePenalty!==undefined?cat.edgePenalty:1,
            sprite,type:'weapon',value:Math.floor(damage*level*1.5),weight:0
        };
        
        // Apply random modifier to generated weapon
        this.applyRandomModifier(weapon, 'weapon', level);
        
        return weapon;
    }

    // ── Melee ─────────────────────────────────────────────────────────────────
    static generateMeleeData(category,level=1){
        const cat=window.REGISTRY.MELEE_CATEGORIES[category];
        if(!cat)return this.generateMeleeData('baton',level);
        const dmg=this.randomRange(cat.dmg[0],cat.dmg[1])*level;
        const reach=this.randomRange(cat.reach[0],cat.reach[1]);
        const swingMs=this.randomRange(cat.swingMs[0],cat.swingMs[1]);
        const noise=this.randomRange(cat.noise[0],cat.noise[1]);
        const hue=this.randomRange(0,360);
        const melee = {
            id:'melee_'+Math.random().toString(36).substr(2,9),
            name:this.randomElement(cat.names),category,damage:dmg*3,reach,swingMs,
            swingArc:cat.swingArc,type:'weapon',partCategory:'melee',
            value:Math.floor(dmg*3),weight:0,hue,sprite:this.generateMeleeSprite(category,hue),noise
        };
        
        // Apply random modifier to generated melee weapon
        this.applyRandomModifier(melee, 'weapon', level);
        
        return melee;
    }

    static generateMeleeSprite(category,hue=180){
        const W=20,H=44;const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
        const ctx=canvas.getContext('2d');ctx.clearRect(0,0,W,H);
        const bodyCol=`hsl(${hue},45%,45%)`,darkCol=`hsl(${hue},45%,25%)`,light=`hsl(${hue},30%,70%)`;
        const cx=W/2;
        switch(category){
            case 'sword':ctx.fillStyle=darkCol;ctx.fillRect(cx-2,H-14,4,14);ctx.fillStyle=bodyCol;ctx.fillRect(cx-7,H-16,14,4);ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(cx-3,H-16);ctx.lineTo(cx+3,H-16);ctx.lineTo(cx,2);ctx.closePath();ctx.fill();break;
            case 'knife':ctx.fillStyle=darkCol;ctx.fillRect(cx-2,H-12,4,12);ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(cx-2,H-12);ctx.lineTo(cx+2,H-12);ctx.lineTo(cx+1,H-28);ctx.lineTo(cx-1,H-26);ctx.closePath();ctx.fill();break;
            case 'knuckles':ctx.fillStyle=bodyCol;ctx.fillRect(cx-8,H-16,16,10);ctx.strokeStyle=darkCol;ctx.lineWidth=1;ctx.strokeRect(cx-8,H-16,16,10);for(let k=0;k<4;k++){ctx.fillStyle=light;ctx.beginPath();ctx.arc(cx-6+k*4,H-18,2,0,Math.PI*2);ctx.fill();}break;
            case 'baton':ctx.fillStyle=darkCol;ctx.fillRect(cx-2,H-14,4,14);ctx.fillStyle=bodyCol;ctx.fillRect(cx-3,H-16,6,H-14);ctx.fillStyle=light;ctx.fillRect(cx-3,2,6,4);break;
            case 'cudgel':ctx.fillStyle=darkCol;ctx.fillRect(cx-2,H-14,4,14);ctx.fillStyle=bodyCol;ctx.fillRect(cx-4,H-14,8,16);ctx.fillStyle=light;for(let s=0;s<4;s++){const sy=H-14-s*5;ctx.beginPath();ctx.moveTo(cx-6,sy);ctx.lineTo(cx-4,sy-3);ctx.lineTo(cx-4,sy+3);ctx.closePath();ctx.fill();}break;
            case 'axe':ctx.fillStyle=darkCol;ctx.fillRect(cx-2,H-14,4,14);ctx.fillStyle=bodyCol;ctx.fillRect(cx-2,6,4,H-18);ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(cx-2,8);ctx.lineTo(cx-12,16);ctx.lineTo(cx-12,28);ctx.lineTo(cx-2,30);ctx.closePath();ctx.fill();break;
            case 'hammer':ctx.fillStyle=darkCol;ctx.fillRect(cx-2,H-14,4,14);ctx.fillStyle=bodyCol;ctx.fillRect(cx-2,12,4,H-20);ctx.fillStyle=light;ctx.fillRect(cx-10,6,20,16);break;
            default:ctx.fillStyle=bodyCol;ctx.fillRect(cx-2,4,4,H-8);
        }
        return canvas;
    }

    // ── Starting gear ─────────────────────────────────────────────────────────
    static generateStartingGun(){
        const d=this.generateWeaponByCategory('handgun',1);
        d.damage=8;d.fireRate=480;d.spread=8;d.element='Physical';
        d.name='Rusty Handgun';d.ammoCost=1;
        
        // Apply random modifier to starting gun
        this.applyRandomModifier(d, 'weapon', 1);
        
        return d;
    }
    static generateStartingMelee(){
        const d=this.generateMeleeData('baton',1);d.damage=5;d.name='Scrap Baton';
        
        // Apply random modifier to starting melee
        this.applyRandomModifier(d, 'weapon', 1);
        
        return d;
    }

    // ── Gun/turret sprite generation ──────────────────────────────────────────
    static generateGunSprite(seed){
        const rng=seed?this._seededRng(seed):Math.random.bind(Math);
        const W=48,H=32;const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
        const ctx=canvas.getContext('2d');ctx.clearRect(0,0,W,H);
        const mL=this._randomColorVariant(rng,80,130),mD=this._randomColorVariant(rng,30,65);
        const ac=`hsl(${Math.floor(rng()*360)},80%,55%)`;
        const px=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
        const bL=14+Math.floor(rng()*16),bT=3+Math.floor(rng()*4),bH=8+Math.floor(rng()*5),hH=9+Math.floor(rng()*5);
        const bSX=W-bL-4,bY=H/2-bH/2;
        px(bSX-bL+bH,bY+(bH/2-bT/2),bL,bT,mL);px(bSX-bL+bH,bY+(bH/2-bT/2),3,bT,mD);
        px(bSX,bY,bH+4,bH,mL);px(bSX,bY+bH-2,bH+4,2,mD);
        const gX=bSX+2,gW=Math.floor(bH*0.55);
        px(gX,bY+bH,gW,hH,mD);for(let gy=0;gy<hH-2;gy+=3){ctx.fillStyle=mL;ctx.fillRect(gX+1,bY+bH+gy+1,gW-2,1);}
        ctx.strokeStyle=mD;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(gX+gW,bY+bH);ctx.lineTo(gX+gW+5,bY+bH+4);ctx.lineTo(gX+gW,bY+bH+8);ctx.stroke();
        if(rng()>0.45){px(bSX+2,bY-5,10,4,mD);ctx.fillStyle='#00ffee';ctx.fillRect(bSX+3,bY-4,2,2);}
        if(rng()>0.6){const sl=6+Math.floor(rng()*8);px(bSX-bL+bH-sl,bY+(bH/2-bT/2)-1,sl,bT+2,mD);}
        if(rng()>0.5)px(bSX-bL+bH+2,bY+bH/2+bT/2,bL-6,3,mD);
        ctx.fillStyle=ac;ctx.fillRect(gX+1,bY+bH+1,2,2);ctx.fillRect(bSX+bH,bY+2,3,2);
        return canvas;
    }

    static generateGrenadeLauncherSprite(seed){
        const rng=seed?this._seededRng(seed):Math.random.bind(Math);
        const W=52,H=36;const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
        const ctx=canvas.getContext('2d');ctx.clearRect(0,0,W,H);
        const bC=this._randomColorVariant(rng,50,90),mC=this._randomColorVariant(rng,80,120);
        const aC=`hsl(${80+Math.floor(rng()*40)},90%,55%)`;const cy=H/2;
        const tL=18+Math.floor(rng()*8),tR=5+Math.floor(rng()*3);
        ctx.fillStyle=mC;ctx.fillRect(4,cy-tR,tL,tR*2);ctx.fillStyle=aC;ctx.fillRect(2,cy-tR-1,4,tR*2+2);
        const bX=4+tL,bW=14+Math.floor(rng()*6);
        ctx.fillStyle=bC;ctx.fillRect(bX,cy-tR-2,bW,tR*2+4);ctx.strokeStyle=mC;ctx.lineWidth=1.5;ctx.strokeRect(bX,cy-tR-2,bW,tR*2+4);
        if(rng()>0.5){ctx.fillStyle=mC;ctx.beginPath();ctx.arc(bX+bW*0.4,cy,tR+3,0,Math.PI*2);ctx.fill();}
        const gX=bX+4;ctx.fillStyle=bC;ctx.fillRect(gX,cy+tR+2,7,12);ctx.strokeStyle=mC;ctx.lineWidth=1;ctx.strokeRect(gX,cy+tR+2,7,12);
        ctx.fillStyle=aC;ctx.fillRect(gX+2,cy+tR+4,2,2);return canvas;
    }

    static generateTurretSprite(element='Physical',level=1,subtype='gun'){
        const W=56,H=56;const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
        const ctx=canvas.getContext('2d');ctx.clearRect(0,0,W,H);
        const elData=ELEMENTS[element]||ELEMENTS.Physical;
        const bRgb=this._hexToRgb(elData.color);
        const dark=`rgb(${Math.floor(bRgb.r*0.35)},${Math.floor(bRgb.g*0.35)},${Math.floor(bRgb.b*0.35)})`;
        const mid=`rgb(${Math.floor(bRgb.r*0.65)},${Math.floor(bRgb.g*0.65)},${Math.floor(bRgb.b*0.65)})`;
        const cx=W/2,cy=H/2;
        if(subtype==='grenade'||subtype==='mortar')this._drawGrenadeTurret(ctx,cx,cy,dark,mid,elData.glow);
        else if(subtype==='rocket')this._drawRocketTurret(ctx,cx,cy,dark,mid,elData.glow);
        else this._drawGunTurret(ctx,cx,cy,dark,mid,elData.glow,element,elData);
        ctx.shadowBlur=8;ctx.shadowColor=elData.glow;ctx.strokeStyle=elData.glow;ctx.lineWidth=0.5;
        ctx.beginPath();ctx.arc(cx,cy,14,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
        return canvas;
    }
    static _drawGunTurret(ctx,cx,cy,dark,mid,glow,element,elData){
        const bases=['circle','hex','square'],bs=this.randomElement(bases);
        ctx.fillStyle=dark;
        if(bs==='circle'){ctx.beginPath();ctx.arc(cx,cy,14,0,Math.PI*2);ctx.fill();for(let i=0;i<6;i++){const a=i/6*Math.PI*2;ctx.fillStyle=mid;ctx.fillRect(cx+Math.cos(a)*10-1,cy+Math.sin(a)*10-1,2,2);}}
        else if(bs==='hex'){ctx.beginPath();for(let i=0;i<6;i++){const a=i/6*Math.PI*2-Math.PI/6;i===0?ctx.moveTo(cx+Math.cos(a)*14,cy+Math.sin(a)*14):ctx.lineTo(cx+Math.cos(a)*14,cy+Math.sin(a)*14);}ctx.closePath();ctx.fill();}
        else{ctx.fillRect(cx-11,cy-11,22,22);ctx.fillStyle=mid;ctx.fillRect(cx-9,cy-9,18,18);}
        const bc=this.randomRange(1,3),bl=12+this.randomRange(0,14),bt=3+this.randomRange(0,4);
        for(let b=0;b<bc;b++){const offY=(b-(bc-1)/2)*(bc>1?this.randomRange(3,7):0);ctx.fillStyle=mid;ctx.fillRect(cx,cy+offY-bt/2,bl,bt);ctx.fillStyle=glow;ctx.fillRect(cx+bl-3,cy+offY-bt/2-1,3,bt+2);if(bl>18){ctx.fillStyle=dark;for(let v=0;v<3;v++)ctx.fillRect(cx+4+v*5,cy+offY-bt/2,2,bt);}}
        this._turretElemFX(ctx,cx,cy,element,glow);
    }
    static _drawGrenadeTurret(ctx,cx,cy,dark,mid,glow){ctx.fillStyle=dark;ctx.beginPath();ctx.arc(cx,cy,13,0,Math.PI*2);ctx.fill();ctx.fillStyle=mid;ctx.beginPath();ctx.arc(cx,cy,10,0,Math.PI*2);ctx.fill();const tl=16,tw=7;ctx.fillStyle=dark;ctx.fillRect(cx,cy-tw/2,tl,tw);ctx.fillStyle=glow;ctx.fillRect(cx+tl-4,cy-tw/2-1,4,tw+2);ctx.fillStyle='#5aff5a';ctx.beginPath();ctx.arc(cx+tl-6,cy,3,0,Math.PI*2);ctx.fill();ctx.strokeStyle=mid;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx-5,cy);ctx.lineTo(cx-12,cy+12);ctx.stroke();ctx.beginPath();ctx.moveTo(cx-5,cy);ctx.lineTo(cx-12,cy-4);ctx.stroke();}
    static _drawRocketTurret(ctx,cx,cy,dark,mid,glow){ctx.fillStyle=dark;ctx.fillRect(cx-11,cy-10,22,20);ctx.fillStyle=mid;ctx.fillRect(cx-9,cy-8,18,16);const nr=this.randomRange(2,4),tl=18,th=5;for(let r=0;r<nr;r++){const offY=(r-(nr-1)/2)*(th+2);ctx.fillStyle=dark;ctx.fillRect(cx,cy+offY-th/2,tl,th);ctx.fillStyle='#ff4400';ctx.fillRect(cx-2,cy+offY-th/2-1,3,th+2);ctx.fillStyle=glow;ctx.fillRect(cx+tl-1,cy+offY-th/2,2,th);}}
    static _turretElemFX(ctx,cx,cy,element,glow){
        ctx.globalAlpha=0.75;
        if(element==='Heat'){ctx.fillStyle='#ff8c00';ctx.fillRect(cx-12,cy-5,5,10);ctx.fillStyle='#ff2200';ctx.fillRect(cx-11,cy-3,3,6);}
        else if(element==='Cold'){ctx.strokeStyle='#aaeeff';ctx.lineWidth=1;for(let i=0;i<4;i++){const a=i/4*Math.PI*2+Math.PI;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*10,cy+Math.sin(a)*10);ctx.lineTo(cx+Math.cos(a)*17,cy+Math.sin(a)*17);ctx.stroke();}}
        else if(element==='Acid'){ctx.fillStyle='#39ff14';ctx.fillRect(cx-14,cy-6,6,12);ctx.fillStyle='#006600';ctx.fillRect(cx-13,cy-5,4,10);}
        else if(element==='Light'){ctx.fillStyle='#fffaaa';ctx.beginPath();ctx.arc(cx-8,cy,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff700';ctx.beginPath();ctx.arc(cx-8,cy,3,0,Math.PI*2);ctx.fill();}
        else if(element==='Nuclear'){ctx.strokeStyle='#ff00ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(cx-6,cy,8,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ff00ff';ctx.beginPath();ctx.arc(cx-6,cy,3,0,Math.PI*2);ctx.fill();}
        ctx.globalAlpha=1;
    }

    static generateGunData(level=1){return this.generateWeaponByCategory(this.randomElement(window.REGISTRY.WEAPON_CATEGORY_KEYS),level);}
    static generateGunIcon(){return this.generateGunSprite();}

    static generateTurretData(level=1){
        const eRoll=Math.random();let element;
        if(eRoll<0.35)element='Physical';else if(eRoll<0.50)element='Heat';else if(eRoll<0.63)element='Cold';
        else if(eRoll<0.73)element='Acid';else if(eRoll<0.82)element='Light';else if(eRoll<0.90)element='Nuclear';
        else element=this.randomElement(Object.keys(ELEMENTS));
        const sRoll=Math.random();const subtype=sRoll<0.55?'gun':sRoll<0.72?'grenade':sRoll<0.88?'rocket':'mortar';
        const isExpl=subtype!=='gun';
        const fireMode=isExpl?'semi':(Math.random()>0.35?'auto':'semi');
        const projCount=subtype==='rocket'?this.randomRange(1,4):isExpl?1:this.randomRange(1,10);
        const damage=this.randomRange(15,60)*level*(isExpl?2.5:1);
        const fireRate=isExpl?this.randomRange(600,2000):this.randomRange(80,800);
        const spread=isExpl?this.randomRange(0,10):this.randomRange(0,25);
        const speed=isExpl?this.randomRange(300,600):this.randomRange(600,1200);
        const sprite=this.generateTurretSprite(element,level,subtype);
        const pref={gun:['Heavy','Rapid','Siege','Pulse','Chain'],grenade:['Lobber','Thumper','Chunker','Breech'],rocket:['Missile','Hydra','SAM','MLRS'],mortar:['Plunging','Siege','Arty','Crater']};
        const suf={gun:['Autocannon','Flak','Gatling','Railgun','Sprayer'],grenade:['GL','Launcher','Barrage','Dropper'],rocket:['Pod','Launcher','Battery','Salvo'],mortar:['Mortar','Howitzer','Cannon','Siege']};
        const name=`${this.randomElement(pref[subtype])} ${element!=='Physical'?element+' ':''}${this.randomElement(suf[subtype])}`;
        const turret = {
            id:'turret_'+Math.random().toString(36).substr(2,9),
            name,element,damage,fireRate,fireMode,projectileCount:projCount,
            spread,speed,ammoType:'Ammo',turretSubtype:subtype,sprite,
            type:'part',partCategory:'turret',value:Math.floor(damage*level*2),
            weight:0,condition:this.randomRange(50,100),
            stats:{damage,fireRate,projectileCount:projCount},
            worldPivotX:0,worldPivotY:0,aimAngle:0,
            
            // Add durability system for part-based destruction
            durability: this.randomRange(40, 80) * level,
            maxDurability: 0 // Will be set below
        };
        
        // Set maxDurability and ensure it's consistent
        turret.maxDurability = turret.durability;
        
        // Apply random modifier to generated turret
        this.applyRandomModifier(turret, 'mech_part', level);
        
        return turret;
    }

    static getProjectileVisual(element,damage,subtype){
        const el=ELEMENTS[element]||ELEMENTS.Physical;
        const size=Math.max(2,Math.min(10,Math.floor(damage/10)));
        const shape=(subtype==='grenade'||subtype==='mortar')?'grenade':subtype==='rocket'?'rocket':el.shape;
        return{color:el.color,glow:el.glow,trailColor:el.trailColor,shape,size,element};
    }
    

    // ── Mech parts ────────────────────────────────────────────────────────────
    static generateChassis(level=1,forceClass=null){
        const def=forceClass?window.REGISTRY.CHASSIS_CLASSES.find(c=>c.cls===forceClass)||window.REGISTRY.CHASSIS_CLASSES[0]:this.randomElement(window.REGISTRY.CHASSIS_CLASSES);
        const tex=this.randomElement(['rust','clockwork','carbon','bone']);const hue=this.randomRange(0,360);
        const chassis = {
            id:'chassis_'+Math.random().toString(36).substr(2,9),
            name:`${def.cls} Frame`,cls:def.cls,shape:def.shape,width:def.w,height:def.h,
            armor:def.armor*level,type:'part',partCategory:'chassis',
            value:def.armor*level*3,condition:this.randomRange(40,100),
            legSlots:def.legSlots,turretSlots:def.turretSlots,armSlots:def.armSlots,
            platingSlots:def.platingSlots,engineSlots:1,
            plating:Array(def.platingSlots).fill(null),
            visuals:{poly:this.generateChassisShape(def.shape,def.w,def.h),texture:this.generateTexture(def.w+20,def.h+20,tex,hue)},
            
            // Add durability system for part-based destruction
            durability: this.randomRange(100, 200) * level,
            maxDurability: 0 // Will be set below
        };
        
        // Set maxDurability and ensure it's consistent
        chassis.maxDurability = chassis.durability;
        
        // Apply random modifier to generated chassis
        this.applyRandomModifier(chassis, 'mech_part', level);
        
        return chassis;
    }
    static generateChassisShape(shape,w,h){
        let pts=[];
        switch(shape){
            case 'wedge':pts=[{x:w*0.3,y:0},{x:w,y:h*0.1},{x:w,y:h},{x:0,y:h},{x:0,y:h*0.2}];break;
            case 'wide_squat':pts=[{x:w*0.1,y:0},{x:w*0.9,y:0},{x:w,y:h*0.2},{x:w,y:h},{x:0,y:h},{x:0,y:h*0.2}];break;
            case 'tall_box':pts=[{x:w*0.05,y:0},{x:w*0.95,y:0},{x:w,y:h*0.05},{x:w,y:h*0.95},{x:w*0.95,y:h},{x:w*0.05,y:h},{x:0,y:h*0.95},{x:0,y:h*0.05}];break;
            case 'flat_disc':for(let i=0;i<10;i++){const a=i/10*Math.PI*2;pts.push({x:w/2+Math.cos(a)*w/2,y:h/2+Math.sin(a)*h/2});}break;
            case 'tall_thin':pts=[{x:w*0.2,y:0},{x:w*0.8,y:0},{x:w,y:h*0.1},{x:w,y:h*0.9},{x:w*0.8,y:h},{x:w*0.2,y:h},{x:0,y:h*0.9},{x:0,y:h*0.1}];break;
            case 'open_frame':{const n=8;pts=[{x:n,y:0},{x:w-n,y:0},{x:w,y:n},{x:w,y:h-n},{x:w-n,y:h},{x:n,y:h},{x:0,y:h-n},{x:0,y:n}];break;}
            case 'wide_low':pts=[{x:w*0.05,y:h*0.1},{x:w*0.95,y:h*0.1},{x:w,y:h*0.3},{x:w,y:h*0.9},{x:w*0.5,y:h},{x:0,y:h*0.9},{x:0,y:h*0.3}];break;
            case 'tri_body':pts=[{x:w/2,y:0},{x:w,y:h},{x:0,y:h}];break;
            case 'hunched':pts=[{x:w*0.1,y:0},{x:w*0.7,y:0},{x:w,y:h*0.25},{x:w*0.9,y:h},{x:w*0.1,y:h},{x:0,y:h*0.6}];break;
            case 'sphere_ish':for(let i=0;i<12;i++){const a=i/12*Math.PI*2,j=0.85+Math.random()*0.15;pts.push({x:w/2+Math.cos(a)*w/2*j,y:h/2+Math.sin(a)*h/2*j});}break;
            case 'mantis':pts=[{x:w*0.3,y:0},{x:w*0.7,y:0},{x:w,y:h*0.4},{x:w*0.7,y:h*0.5},{x:w*0.8,y:h},{x:w*0.2,y:h},{x:w*0.3,y:h*0.5},{x:0,y:h*0.4}];break;
            case 'front_wedge':pts=[{x:0,y:0},{x:w,y:h*0.15},{x:w,y:h*0.85},{x:0,y:h}];break;
            case 'tiny_box':pts=[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];break;
            case 'colossus':pts=[{x:w*0.1,y:0},{x:w*0.9,y:0},{x:w,y:h*0.1},{x:w*0.95,y:h*0.5},{x:w,y:h*0.9},{x:w*0.9,y:h},{x:w*0.1,y:h},{x:0,y:h*0.9},{x:w*0.05,y:h*0.5},{x:0,y:h*0.1}];break;
            default:return this.generateWonkyPoly(w,h,8,0.2);
        }
        return pts.map(p=>({x:p.x+this.randomFloat(-1.5,1.5),y:p.y+this.randomFloat(-1.5,1.5)}));
    }
    static getChassisTurretMounts(chassis){
        const w=chassis.width,h=chassis.height;
        const mounts=[{x:w*0.5,y:h*0.15},{x:w*0.2,y:h*0.3},{x:w*0.8,y:h*0.3},{x:w*0.35,y:h*0.55},{x:w*0.65,y:h*0.55},{x:w*0.5,y:h*0.75}];
        return mounts.slice(0,chassis.turretSlots);
    }
    static generateEngine(level=1){
        const engine = {
            id:'eng_'+Math.random().toString(36).substr(2,9),
            name:`V${this.randomRange(4,12)} Block`,
            type:'part',partCategory:'engine',
            value:200*level,
            condition:this.randomRange(10,100),
            stats:{speedBase:100*level,maxFuel:200*level,noiseBase:50},
            modSlots:this.randomRange(1,3),
            mods:[],
            
            // Add durability system for part-based destruction
            durability: this.randomRange(60, 100) * level,
            maxDurability: 0, // Will be set below
        };
        
        // Set maxDurability and ensure it's consistent
        engine.maxDurability = engine.durability;
        
        // Add getModdedStat method to engine
        engine.getModdedStat = function(statName) {
            let value = this.stats[statName] || 0;
            
            // Apply engine mods
            if (this.mods && this.mods.length > 0) {
                for (const mod of this.mods) {
                    if (mod.effect) {
                        // Handle percentage-based effects
                        if (mod.effect.speedMult && statName === 'speedBase') {
                            value *= (1 + mod.effect.speedMult);
                        }
                        if (mod.effect.effMult && statName === 'speedBase') {
                            // Efficiency affects speed
                            value *= (1 + mod.effect.effMult);
                        }
                        if (mod.effect.maxFuelMult && statName === 'maxFuel') {
                            value *= (1 + mod.effect.maxFuelMult);
                        }
                        if (mod.effect.noisePenalty && statName === 'noiseBase') {
                            value += mod.effect.noisePenalty;
                        }
                        if (mod.effect.noiseBonus && statName === 'noiseBase') {
                            value += mod.effect.noiseBonus;
                        }
                    }
                }
            }
            
            return value;
        };
        
        // Apply random modifier to generated engine
        this.applyRandomModifier(engine, 'mech_part', level);
        
        return engine;
    }
    static generateEngineMod(level=1){const def=this.randomElement(window.REGISTRY.ENGINE_MOD_DEFS);return{id:'emod_'+Math.random().toString(36).substr(2,9),name:def.name,type:'part',partCategory:'engine_mod',value:80*level,effect:def.effect,modId:def.id};}
    static generateLeg(level=1){
        const shape=this.randomElement(window.REGISTRY.LEG_SHAPES),tex=this.randomElement(['rust','meat','clockwork','carbon','bone']),hue=this.randomRange(0,360);
        const typeName=shape.startsWith('tentacle')?'Tentacle':'Leg';
        
        // Create distinct leg categories with meaningful speed variance
        const legCategories = [
            { name: 'Heavy', speedRange: [3, 12], ramRange: [6, 15], noiseRange: [30, 60], effRange: [1, 6], valueMult: 1.5, durabilityRange: [80, 120] },
            { name: 'Standard', speedRange: [8, 25], ramRange: [3, 10], noiseRange: [15, 40], effRange: [4, 10], valueMult: 1.0, durabilityRange: [60, 100] },
            { name: 'Light', speedRange: [18, 50], ramRange: [1, 6], noiseRange: [5, 25], effRange: [8, 16], valueMult: 1.2, durabilityRange: [40, 80] },
            { name: 'Superheavy', speedRange: [2, 8], ramRange: [10, 20], noiseRange: [50, 80], effRange: [0.5, 3], valueMult: 2.0, durabilityRange: [100, 150] },
            { name: 'Sprint', speedRange: [25, 50], ramRange: [0.5, 4], noiseRange: [20, 45], effRange: [6, 12], valueMult: 1.3, durabilityRange: [50, 90] }
        ];
        
        const category = this.randomElement(legCategories);
        const statType = category.name;
        
        const numSlots=this.randomRange(0,2);const positions=[...window.REGISTRY.LEG_ATTACHMENT_POSITIONS];const slots=[];
        for(let i=0;i<numSlots;i++){const idx=this.randomRange(0,positions.length-1);slots.push({position:positions.splice(idx,1)[0],installed:null});}
        
        const leg = {
            id:'leg_'+Math.random().toString(36).substr(2,9),
            name:`${statType} ${typeName}`,type:'part',partCategory:'leg',
            value:Math.floor(this.randomRange(30,120)*level*category.valueMult),
            condition:this.randomRange(20,100),
            stats:{speed:this.randomRange(category.speedRange[0],category.speedRange[1])*level,rammingDmg:this.randomRange(category.ramRange[0],category.ramRange[1])*level,noise:this.randomRange(category.noiseRange[0],category.noiseRange[1]),fuelEfficiency:this.randomRange(category.effRange[0],category.effRange[1])*level},
            slots,visuals:{shape,textureName:tex,texture:this.generateTexture(60,60,tex,hue),thickness:this.randomRange(3,12),jointSize:this.randomRange(3,8),jitterX:this.randomRange(-5,5),jitterY:this.randomRange(-15,-5),hue,color:`hsl(${hue},50%,45%)`},
            
            // Add durability system for part-based destruction
            durability: this.randomRange(category.durabilityRange[0], category.durabilityRange[1]) * level,
            maxDurability: 0 // Will be set below
        };
        
        // Set maxDurability and ensure it's consistent
        leg.maxDurability = leg.durability;
        
        // Apply random modifier to generated leg
        this.applyRandomModifier(leg, 'mech_part', level);
        
        return leg;
    }
    static generateArm(level=1){
        const shape=this.randomElement(window.REGISTRY.ARM_SHAPES),hue=this.randomRange(0,360);
        const arm = {
            id:'arm_'+Math.random().toString(36).substr(2,9),
            name:shape.replace('_arm','').replace(/\b\w/g,c=>c.toUpperCase())+' Arm',
            type:'part',partCategory:'arm',
            value:this.randomRange(50,200)*level,
            condition:this.randomRange(30,100),
            stats:{reach:this.randomRange(30,80),meleeDmg:this.randomRange(5,30)*level,swingSpeed:this.randomRange(200,800)},
            handSlot:null,
            visuals:{shape,texture:this.generateTexture(50,80,this.randomElement(['rust','clockwork','carbon']),hue),thickness:this.randomRange(5,14),hue,color:`hsl(${hue},55%,40%)`},
            
            // Add durability system for part-based destruction
            durability: this.randomRange(50, 100) * level,
            maxDurability: 0 // Will be set below
        };
        
        // Set maxDurability and ensure it's consistent
        arm.maxDurability = arm.durability;
        
        // Apply random modifier to generated arm
        this.applyRandomModifier(arm, 'mech_part', level);
        
        return arm;
    }
    static generatePlating(level=1){
        const shape=this.randomElement(window.REGISTRY.PLATING_SHAPES),hue=this.randomRange(0,360),armor=this.randomRange(5,25)*level;
        const canvas=document.createElement('canvas');canvas.width=40;canvas.height=40;
        const ctx=canvas.getContext('2d');ctx.clearRect(0,0,40,40);
        this._drawPlatingShape(ctx,shape,40,40,`hsl(${hue},40%,50%)`,`hsl(${hue},40%,25%)`);
        const plating = {
            id:'plating_'+Math.random().toString(36).substr(2,9),
            name:shape.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),
            type:'part',partCategory:'plating',
            value:armor*4,armor,shape,sprite:canvas,
            visuals:{texture:this.generateTexture(40,40,this.randomElement(['rust','carbon','clockwork']),hue),hue},
            
            // Add durability system for part-based destruction
            durability: this.randomRange(30, 80) * level,
            maxDurability: 0 // Will be set below
        };
        
        // Set maxDurability and ensure it's consistent
        plating.maxDurability = plating.durability;
        
        // Apply random modifier to generated plating
        this.applyRandomModifier(plating, 'mech_part', level);
        
        return plating;
    }
    static _drawPlatingShape(ctx,shape,w,h,fill,stroke){
        ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=2;
        switch(shape){
            case 'hex_plate':{const r=Math.min(w,h)/2-2,cx=w/2,cy=h/2;ctx.beginPath();for(let i=0;i<6;i++){const a=i/6*Math.PI*2-Math.PI/6;i===0?ctx.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r):ctx.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=stroke;for(let i=0;i<6;i++){const a=i/6*Math.PI*2-Math.PI/6;ctx.fillRect(cx+Math.cos(a)*(r-4)-1,cy+Math.sin(a)*(r-4)-1,2,2);}break;}
            case 'diamond_plate':ctx.beginPath();ctx.moveTo(w/2,2);ctx.lineTo(w-2,h/2);ctx.lineTo(w/2,h-2);ctx.lineTo(2,h/2);ctx.closePath();ctx.fill();ctx.stroke();break;
            case 'tri_plate':ctx.beginPath();ctx.moveTo(w/2,2);ctx.lineTo(w-2,h-2);ctx.lineTo(2,h-2);ctx.closePath();ctx.fill();ctx.stroke();break;
            case 'rect_panel':ctx.fillRect(2,2,w-4,h-4);ctx.strokeRect(2,2,w-4,h-4);ctx.fillStyle=stroke;[[4,4],[w-6,4],[4,h-6],[w-6,h-6]].forEach(([rx,ry])=>ctx.fillRect(rx,ry,2,2));break;
            case 'angled_slab':ctx.beginPath();ctx.moveTo(w*0.2,2);ctx.lineTo(w-2,2);ctx.lineTo(w-2,h-2);ctx.lineTo(2,h-2);ctx.closePath();ctx.fill();ctx.stroke();break;
            case 'round_boss':ctx.beginPath();ctx.arc(w/2,h/2,Math.min(w,h)/2-2,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=stroke;ctx.beginPath();ctx.arc(w/2,h/2,4,0,Math.PI*2);ctx.fill();break;
            case 'scallop_edge':ctx.fillRect(2,h/3,w-4,h*0.6);ctx.strokeRect(2,h/3,w-4,h*0.6);for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(4+i*(w-8)/2.2,h/3,5,Math.PI,0);ctx.fill();ctx.stroke();}break;
            case 'chevron_plate':ctx.beginPath();ctx.moveTo(2,2);ctx.lineTo(w/2,h/2);ctx.lineTo(w-2,2);ctx.lineTo(w-2,h-2);ctx.lineTo(w/2,h/2+8);ctx.lineTo(2,h-2);ctx.closePath();ctx.fill();ctx.stroke();break;
            default:ctx.fillRect(2,2,w-4,h-4);ctx.strokeRect(2,2,w-4,h-4);
        }
    }

    // ── Building data ─────────────────────────────────────────────────────────
    static generateBuildingData(x,y,biome='wasteland'){
        const pool=biome==='nuclear_winter'?window.REGISTRY.BUILDING_THEMES.filter(t=>['ruin','crashed','barracks','bunker','lab'].includes(t.id)):biome==='lava_fields'?window.REGISTRY.BUILDING_THEMES.filter(t=>['ruin','crashed','factory','power_plant','silo'].includes(t.id)):window.REGISTRY.BUILDING_THEMES;
        const theme=this.randomElement(pool);
        const w=this.randomRange(theme.w[0],theme.w[1]),h=this.randomRange(theme.h[0],theme.h[1]);
        return{id:'bld_'+Math.random().toString(36).substr(2,9),x:x-w/2,y:y-h,width:w,height:h,theme,damaged:theme.broken||this.chance(0.25),lootType:Math.random()<0.15?'none':Math.random()<0.55?'consumable':Math.random()<0.8?'weapon':'part',interacted:false,hp:999};
    }

    // ── Gibs ──────────────────────────────────────────────────────────────────
    static getGibColor(sourceType){
        switch(sourceType){
            case 'bunny':  return `hsl(${355+Math.random()*10},78%,${28+Math.random()*18}%)`;
            case 'robot':  return `hsl(${Math.random()*360},20%,${38+Math.random()*18}%)`;
            case 'mech':   return `hsl(${25+Math.random()*20},55%,${28+Math.random()*18}%)`;
            case 'wildlife':return `hsl(${15+Math.random()*30},65%,${22+Math.random()*20}%)`;
            default:       return `hsl(${348+Math.random()*18},72%,${24+Math.random()*22}%)`;
        }
    }
    static getGibShape(sourceType){
        if(sourceType==='bunny'||sourceType==='wildlife') return this.chance(0.6)?'circle':'square';
        if(sourceType==='mech'||sourceType==='robot') return this.chance(0.7)?'square':'triangle';
        return 'circle';
    }

    // ── Wonky poly ────────────────────────────────────────────────────────────
    static generateWonkyPoly(width,height,pointCount=6,variance=0.3){
        const pts=[],cx=width/2,cy=height/2,r=Math.min(width,height)/2;
        for(let i=0;i<pointCount;i++){const a=i/pointCount*Math.PI*2,ro=r+r*this.randomFloat(-variance,variance);pts.push({x:cx+Math.cos(a)*ro,y:cy+Math.sin(a)*ro});}
        return pts;
    }

    // ── Utils ─────────────────────────────────────────────────────────────────
    static hslToRgb(h,s,l){let r,g,b;if(s===0){r=g=b=l;}else{const q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;const h2r=(p,q,t)=>{if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;};r=h2r(p,q,h+1/3);g=h2r(p,q,h);b=h2r(p,q,h-1/3);}return[Math.round(r*255),Math.round(g*255),Math.round(b*255)];}
    static _hexToRgb(hex){const r=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);return r?{r:parseInt(r[1],16),g:parseInt(r[2],16),b:parseInt(r[3],16)}:{r:128,g:128,b:128};}
    static _randomColorVariant(rng,lo,hi){const v=Math.floor(rng()*(hi-lo)+lo);return `rgb(${v},${v},${v})`;}
    static _seededRng(seed){let s=seed*0xFFFFFFFF;return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

    // ── Modifier generation ───────────────────────────────────────────────────
    static applyRandomModifier(item, itemType, level = 1) {
        if (!window.ModifierManager || !window.ModifierFactory) return;
        
        const rarityRoll = Math.random();
        let rarity;
        if (rarityRoll < 0.60) rarity = 'common';
        else if (rarityRoll < 0.85) rarity = 'uncommon';
        else if (rarityRoll < 0.95) rarity = 'rare';
        else rarity = 'legendary';

        const modifiers = window.REGISTRY.MODIFIERS[itemType] || [];
        const available = modifiers.filter(m => m.rarity === rarity);
        
        if (available.length > 0) {
            const modDef = this.randomElement(available);
            // Create a proper modifier instance using the factory
            const modifier = window.ModifierFactory.createModifier(itemType, modDef);
            
            // Apply the modifier to the item using the static method
            window.ModifierManager.applyModifier(item, modifier);
            
            // Also add the modifier to the item's modifiers array for UI display
            if (!item.modifiers) item.modifiers = [];
            item.modifiers.push(modifier);
        }
    }
    
    // Helper to generate a random modifier from the MODIFIERS registry
    static getRandomModifier(itemType) {
        if (!window.REGISTRY.MODIFIERS || !window.REGISTRY.MODIFIERS[itemType]) return null;
        
        const modifierPool = window.REGISTRY.MODIFIERS[itemType];
        if (!modifierPool || modifierPool.length === 0) return null;
        
        // Weight selection by rarity
        const weights = modifierPool.map(m => {
            switch (m.rarity) {
                case 'common': return 50;
                case 'uncommon': return 30;
                case 'rare': return 15;
                case 'legendary': return 5;
                default: return 10;
            }
        });
        
        const totalWeight = weights.reduce((sum, w) => sum + w, 0);
        let random = Math.random() * totalWeight;
        for (let i = 0; i < modifierPool.length; i++) {
            random -= weights[i];
            if (random <= 0) {
                return modifierPool[i];
            }
        }
        return modifierPool[modifierPool.length - 1];
    }
    
    // Helper to apply a modifier to an item
    static applyModifierToItem(item, modifier) {
        if (!item || !modifier) return;
        
        // Create a copy of the modifier to avoid shared references
        const appliedModifier = {
            id: modifier.id,
            name: modifier.name,
            rarity: modifier.rarity,
            effects: JSON.parse(JSON.stringify(modifier.effects))
        };
        
        // Add the modifier to the item
        if (!item.modifiers) item.modifiers = [];
        item.modifiers.push(appliedModifier);
    }
}

// Attach to global window for dynamically imported scripts
window.ProcGen = ProcGen;
