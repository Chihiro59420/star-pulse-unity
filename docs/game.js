'use strict';
(() => {
const $=id=>document.getElementById(id);
const canvas=$('game'),keys=new Set(),W=1000,H=560;
const colors=['紅','藍','黃'],names=['散射砲','貫穿雷射','追蹤飛彈'];
let renderer;
try{renderer=new FlightRenderer(canvas);}catch(e){
  $('hangar').innerHTML='<h2>WebGL 無法啟用</h2><p>請開啟瀏覽器的圖形加速，或改用支援 WebGL 的瀏覽器。</p>';
  document.querySelector('.live').textContent='WEBGL OFFLINE';return;
}
if(!renderer.gl)document.querySelector('.live').textContent='CANVAS COMPATIBLE';
let audio=null,sound=false;
function beep(freq,duration=.07,type='sine',volume=.035,slide=0){
  if(!sound)return;
  try{
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume();
    const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
    osc.type=type;osc.frequency.setValueAtTime(freq,now);
    if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(45,freq+slide),now+duration);
    gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
    osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+duration);
  }catch(e){}
}
function best(){
  try{return Number(localStorage.getItem('skyline-flight-best'))||0;}catch(e){return 0;}
}
class FlightGame {
  constructor(){
    this.mode='menu';this.time=0;this.last=0;this.reset();this.elapsed=0;
    this.pointerKeys=new Map();this.dialogAction=null;this.lastHud=0;
  }
  reset(){
    this.player={x:130,y:285,hp:100,shield:100,color:0,level:1,emp:3,charge:0,cool:0,invul:0,hit:9};
    this.bullets=[];this.enemies=[];this.pickups=[];this.particles=[];
    this.score=0;this.kills=0;this.elapsed=0;this.wave=0;this.spawn=.5;this.bossSpawned=false;this.flash=0;this.maxLevel=1;
    this.module=$('module').value;this.fireHeld=false;this.release=false;this.bomb=false;
  }
  start(){
    this.reset();this.mode='flight';keys.clear();this.sync();canvas.focus({preventScroll:true});beep(520,.18,'sine',.05,320);
  }
  menu(){this.mode='menu';keys.clear();this.sync();}
  sync(){
    const playing=['flight','pause','lost','clear'].includes(this.mode);
    $('hangar').hidden=this.mode!=='menu';
    $('hud').hidden=!playing;$('progress').hidden=!playing;
    $('overlay').hidden=!['pause','lost','clear','atlas'].includes(this.mode);
    $('bossbar').hidden=true;$('chargebar').hidden=true;
    $('touch').hidden=this.mode!=='flight'||!matchMedia('(pointer:coarse)').matches;
    document.querySelector('.stage-id').hidden=playing;
    this.hud();
  }
  hud(){
    const p=this.player;
    $('score').textContent=String(this.score).padStart(6,'0');
    $('status').textContent='護盾 '+Math.ceil(p.shield)+' / 裝甲 '+Math.ceil(p.hp);
    $('shieldbar').style.width=p.shield+'%';$('hpbar').style.width=p.hp+'%';
    $('weapon').textContent=colors[p.color]+' '+names[p.color]+' Lv.'+p.level;
    $('emp').textContent=p.emp;
    $('progress').firstElementChild.style.width=Math.min(100,this.elapsed/72*100)+'%';
    const boss=this.enemies.find(e=>e.boss&&e.hp>0);
    $('bossbar').hidden=this.mode!=='flight'||!boss;
    if(boss)$('bossbar').querySelector('b').style.width=(100*boss.hp/boss.maxHp)+'%';
    $('chargebar').hidden=this.mode!=='flight'||p.charge<=0;
    $('chargebar').firstElementChild.style.width=(p.charge*100)+'%';
  }
  dialog(mode){
    this.mode=mode;keys.clear();this.fireHeld=false;this.player.charge=0;
    let tag,title,body,action,button;
    if(mode==='pause'){
      tag='FLIGHT HOLD';title='航行暫停';body='準備好後可繼續航行。';button='繼續航行';action=()=>{this.mode='flight';this.sync();canvas.focus({preventScroll:true});};
    }else if(mode==='atlas'){
      tag='UNIT ARCHIVE';title='航線圖鑑';
      body=['偵察機｜玩家機體，回收水晶提升火力。','巡弋機｜沿波形飛行，發射瞄準彈。','轟炸機｜散射五發彈幕。','重盾機｜一般火力難以穿透。','補給艇｜擊破後掉落水晶或維修包。','浮空要塞｜航線終點，低血量時加速攻擊。'].map(s=>'<div class="atlasrow">'+s+'</div>').join('');
      button='關閉圖鑑';action=()=>this.menu();
    }else{
      tag=mode==='clear'?'MISSION COMPLETE':'SIGNAL LOST';title=mode==='clear'?'航線突破！':'航行中止';
      body='得分 '+this.score+'　擊破 '+this.kills+'　最高武器 Lv.'+this.maxLevel+'<br>最佳紀錄 '+best();
      button='再次出擊';action=()=>this.start();
    }
    $('dialogtag').textContent=tag;$('dialogtitle').textContent=title;$('dialogbody').innerHTML=body;
    $('continue').textContent=button;this.dialogAction=action;$('home').hidden=mode==='atlas';this.sync();
  }
  finish(win){
    if(this.mode!=='flight')return;
    try{localStorage.setItem('skyline-flight-best',String(Math.max(best(),this.score)));}catch(e){}
    beep(win?720:160,.38,'triangle',.06,win?400:-80);this.dialog(win?'clear':'lost');
  }
  burst(x,y,color='f1c478',n=12){
    for(let i=0;i<n;i++){let a=Math.random()*Math.PI*2,v=35+Math.random()*135,life=.18+Math.random()*.48;
      this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life,color});}
  }
  fire(charged){
    const p=this.player,n=charged?Math.min(12,p.level+4):p.level;
    for(let i=0;i<n;i++){
      let angle=(i-(n-1)/2)*(p.color===0 ? .10 : .045);
      this.bullets.push({x:p.x+25,y:p.y,vx:Math.cos(angle)*(charged?660:540),vy:Math.sin(angle)*(charged?660:540),
        r:charged?6:3,life:2,color:p.color,enemy:false,damage:charged?34:p.color===1?10:7,pierce:charged||p.color===1,hit:new Set()});
    }
    beep(charged?780:430,charged ? .17 : .045,charged?'triangle':'sine',charged ? .055 : .018,charged?380:90);
  }
  emp(){
    let p=this.player;if(!p.emp)return;p.emp--;this.flash=.65;
    this.bullets=this.bullets.filter(b=>!b.enemy);
    for(const e of this.enemies)e.hp-=e.boss?95:125;
    for(const q of this.pickups){q.x=p.x;q.y=p.y;}
    this.burst(p.x,p.y,'8ee2cd',36);beep(110,.32,'sawtooth',.045,260);
  }
  spawnEnemy(type,y,offset=0){
    const hp=[20,30,43,65,130][type];
    this.enemies.push({x:1040+offset,y,base:y,age:0,fire:1.3+type*.2,type,hp,maxHp:hp,boss:false});
  }
  update(dt){
    if(this.mode!=='flight')return;
    this.elapsed+=dt;this.flash=Math.max(0,this.flash-dt);
    const p=this.player;
    let dx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
    let dy=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
    let norm=Math.hypot(dx,dy)||1;
    p.x=Math.max(24,Math.min(976,p.x+dx/norm*270*dt));p.y=Math.max(70,Math.min(535,p.y+dy/norm*270*dt));
    p.invul=Math.max(0,p.invul-dt);p.hit+=dt;
    if(p.hit>(this.module==='shield'?1.6:3))p.shield=Math.min(100,p.shield+dt*(this.module==='shield'?32:19));
    p.cool-=dt;
    const firing=keys.has('Space')||keys.has('KeyJ')||keys.has('KeyZ');
    if(firing){
      p.charge=Math.min(1,p.charge+dt*(this.module==='charge' ? .58 : .38));
      if(p.cool<=0){this.fire(false);p.cool=.17;}
    }
    if((this.release||(!firing&&this.fireHeld))&&p.charge>=.48)this.fire(true);
    if(!firing||this.release)p.charge=0;
    this.fireHeld=firing;this.release=false;
    if(this.bomb){this.emp();this.bomb=false;}
    if(this.elapsed<72){
      this.spawn-=dt;
      if(this.spawn<=0){
        const t=this.wave%6;
        if(t===4)this.spawnEnemy(4,100+Math.random()*380);
        else for(let i=0;i<3;i++)this.spawnEnemy(t===5?2:t,105+((this.wave*71+i*119)%390),i*50);
        this.wave++;this.spawn=t===4?3.3:1.9;
      }
    }else if(!this.bossSpawned){
      this.bossSpawned=true;this.enemies.push({x:1100,y:280,base:280,age:0,fire:2,type:4,hp:1400,maxHp:1400,boss:true});
      beep(190,.3,'triangle',.05,140);
    }
    for(let i=this.enemies.length-1;i>=0;i--){
      const e=this.enemies[i];
      if(e.hp<=0){
        this.burst(e.x,e.y,'e8b66e',e.boss?65:13);this.score+=e.boss?10000:e.type===4?1000:200;this.kills++;
        if(e.boss){this.enemies.splice(i,1);this.finish(true);return;}
        if(e.type===4)this.pickups.push({x:e.x,y:e.y,kind:'repair'});
        else if(e.type===0||e.type===3)this.pickups.push({x:e.x,y:e.y,kind:'crystal',color:Math.floor(Math.random()*3),delay:0});
        this.enemies.splice(i,1);beep(130,.1,'triangle',.026,-55);continue;
      }
      e.age+=dt;e.fire-=dt;
      if(e.boss){e.x=Math.max(795,e.x-80*dt);e.y=280+Math.sin(e.age*1.1)*145;}
      else {e.x-=(e.type===4?45:85+e.type*13)*dt;e.y=e.base+Math.sin(e.age*(1.5+e.type*.3))*28;}
      if(e.x< -90){this.enemies.splice(i,1);continue;}
      if(e.fire<=0&&e.x<1005){
        let a=Math.atan2(p.y-e.y,p.x-e.x),count=e.boss?(e.hp<700?9:5):e.type===2?5:e.type===1?3:1;
        for(let j=0;j<count;j++){
          let z=a+(j-(count-1)/2)*.22,v=e.boss?165:145;
          this.bullets.push({x:e.x,y:e.y,vx:Math.cos(z)*v,vy:Math.sin(z)*v,r:4.5,life:8,enemy:true});
        }
        e.fire=e.boss?(e.hp<700 ? .65 : 1.1):1.8+e.type*.15;
      }
      if(Math.hypot(e.x-p.x,e.y-p.y)<(e.boss?65:27))this.hitPlayer(20);
    }
    for(let i=this.bullets.length-1;i>=0;i--){
      const b=this.bullets[i];b.life-=dt;
      if(!b.enemy&&b.color===2){
        let target=null,dist=230;
        for(const e of this.enemies){let d=Math.hypot(e.x-b.x,e.y-b.y);if(e.hp>0&&e.x>b.x-20&&d<dist){dist=d;target=e;}}
        if(target){let a=Math.atan2(target.y-b.y,target.x-b.x),v=Math.hypot(b.vx,b.vy),k=Math.min(1,dt*4);
          b.vx+=(Math.cos(a)*v-b.vx)*k;b.vy+=(Math.sin(a)*v-b.vy)*k;}
      }
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      let remove=b.life<=0||b.x< -35||b.x>1030||b.y<45||b.y>580;
      if(!remove&&b.enemy&&Math.hypot(b.x-p.x,b.y-p.y)<b.r+10){this.hitPlayer(12);remove=true;}
      if(!remove&&!b.enemy){
        for(const e of this.enemies)if(e.hp>0&&!b.hit.has(e)&&Math.hypot(b.x-e.x,b.y-e.y)<(e.boss?69:e.type===4?35:22)+b.r){
          const blocked=e.type===3&&!e.boss&&b.color!==1&&!b.pierce;
          if(!blocked)e.hp-=b.damage;
          b.hit.add(e);this.burst(b.x,b.y,blocked?'83cadd':'f4cd79',3);
          if(!b.pierce||blocked){remove=true;break;}
        }
      }
      if(!remove&&!b.enemy){
        for(const q of this.pickups)if(q.kind==='crystal'&&q.delay<=0&&Math.hypot(b.x-q.x,b.y-q.y)<17){
          q.color=(q.color+1)%3;q.y=Math.max(75,q.y-22);q.delay=.25;remove=true;beep(610,.07);break;
        }
      }
      if(remove)this.bullets.splice(i,1);
    }
    for(let i=this.pickups.length-1;i>=0;i--){
      let q=this.pickups[i];q.x-=47*dt;q.delay=Math.max(0,(q.delay||0)-dt);
      if(q.kind==='crystal'){q.y+=Math.sin(this.time*4+i)*18*dt;}
      let d=Math.hypot(q.x-p.x,q.y-p.y);
      if(d<(this.module==='magnet'?120:40)&&d>0){q.x+=(p.x-q.x)/d*190*dt;q.y+=(p.y-q.y)/d*190*dt;}
      if(d<25){
        if(q.kind==='repair')p.hp=Math.min(100,p.hp+35);
        else {if(p.color===q.color)p.level=Math.min(8,p.level+1);else{p.color=q.color;p.level=1;}this.maxLevel=Math.max(this.maxLevel,p.level);}
        this.score+=100;this.pickups.splice(i,1);beep(660,.14,'sine',.04,250);
      }else if(q.x< -30)this.pickups.splice(i,1);
    }
    for(let i=this.particles.length-1;i>=0;i--){let s=this.particles[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(s.life<=0)this.particles.splice(i,1);}
    if(p.hp<=0){this.finish(false);return;}
    this.lastHud+=dt;if(this.lastHud>.08){this.hud();this.lastHud=0;}
  }
  hitPlayer(damage){
    const p=this.player;if(p.invul>0)return;
    let s=Math.min(p.shield,damage);p.shield-=s;p.hp=Math.max(0,p.hp-(damage-s));p.invul=.8;p.hit=0;this.flash=.12;
    this.burst(p.x,p.y,'f7846b',10);beep(160,.12,'triangle',.04,-60);
  }
  frame(now){
    let dt=this.last?Math.min(.04,(now-this.last)/1000):0;this.last=now;
    this.time+=dt;this.update(dt);renderer.draw(this);requestAnimationFrame(t=>this.frame(t));
  }
}
const game=new FlightGame();
window.flightGame=game;game.sync();
$('start').onclick=()=>game.start();$('atlas').onclick=()=>game.dialog('atlas');
$('pause').onclick=()=>game.dialog('pause');$('continue').onclick=()=>game.dialogAction&&game.dialogAction();
$('home').onclick=()=>game.menu();
$('sound').onclick=()=>{
  sound=!sound;$('sound').textContent='音效：'+(sound?'開':'關');$('sound').setAttribute('aria-pressed',String(sound));
  if(sound)beep(560,.12);
};
const playKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyJ','KeyZ','KeyL','ShiftLeft','ShiftRight','KeyC','KeyP','Escape']);
function down(code,repeat=false){
  if(game.mode!=='flight')return;
  if(!repeat&&(code==='KeyL'||code==='ShiftLeft'||code==='ShiftRight'||code==='KeyC'))game.bomb=true;
  keys.add(code);
}
function up(code){if(keys.has(code)&&['Space','KeyJ','KeyZ'].includes(code))game.release=true;keys.delete(code);}
window.addEventListener('keydown',e=>{
  if((e.code==='KeyP'||e.code==='Escape')&&!e.repeat){
    if(game.mode==='flight'){e.preventDefault();game.dialog('pause');return;}
    if(game.mode==='pause'){e.preventDefault();game.dialogAction();return;}
    if(game.mode==='atlas'){game.menu();return;}
  }
  if(game.mode==='flight'&&playKeys.has(e.code)){e.preventDefault();down(e.code,e.repeat);}
});
window.addEventListener('keyup',e=>up(e.code));
function lostFocus(){keys.clear();if(game.mode==='flight')game.dialog('pause');}
window.addEventListener('blur',lostFocus);
document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus();});
document.querySelectorAll('[data-key]').forEach(el=>{
  const code=el.dataset.key;
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);down(code);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,()=>up(code));
});
$('touchEmp').addEventListener('pointerdown',e=>{e.preventDefault();if(game.mode==='flight')game.bomb=true;});
requestAnimationFrame(t=>game.frame(t));
})();
