// De app: weet alleen wat het oor hoort en welke volgorde de zenders op de schaal hebben.
import {Ear} from './ear.js';
import {HOP} from './fp.js';
import {REGIONS,heardAt} from './region.js';
const $=id=>document.getElementById(id);
// c = eigen kleur van deze app (geen huisstijl van de zender)
const LOOK=[
  {id:'yoursafe',n:'Yoursafe Radio',l:[['Yoursafe',1],['Radio',.6]],c:'#b7c3cf'},
  {id:'radio2',n:'NPO Radio 2',l:[['Radio',.55],['2',1.5]],c:'#ff8f8f'},
  {id:'radiom',n:'Radio M',l:[['Radio',.55],['M',1.5]],c:'#ffd23f'},
  {id:'klassiek',n:'NPO Klassiek',l:[['Klassiek',1]],c:'#8fd46a'},
  {id:'3fm',n:'NPO 3FM',l:[['3FM',1]],c:'#ff7a3d'},
  {id:'radio10',n:'Radio 10',l:[['Radio',.55],['10',1.5]],c:'#35d0cb'},
  {id:'radio1',n:'NPO Radio 1',l:[['Radio',.55],['1',1.5]],c:'#dcb48a'},
  {id:'bnr',n:'BNR',l:[['BNR',1]],c:'#d4ec4c'},
  {id:'qmusic',n:'Qmusic',l:[['Qmusic',1]],c:'#ff86c8'},
  {id:'sky',n:'Sky Radio',l:[['Sky',1.2],['Radio',.6]],c:'#7fb8ff'},
  {id:'538',n:'Radio 538',l:[['Radio',.55],['538',1.3]],c:'#b79bff'},
  {id:'joe',n:'JOE',l:[['JOE',1]],c:'#ffb03a'},
  {id:'veronica',n:'Radio Veronica',l:[['Veronica',1]],c:'#ff9a9e'},
  {id:'100nl',n:'100% NL',l:[['100%',1],['NL',1]],c:'#ffc48a'},
  {id:'slam',n:'SLAM!',l:[['SLAM!',1]],c:'#ff7f9f'},
  {id:'funx',n:'NPO FunX',l:[['FunX',1]],c:'#f4e04d'},
  {id:'noordzee',n:'Radio Noordzee',l:[['Radio',.55],['Noordzee',1]],c:'#6fd0ff'},
  {id:'radionl',n:'RADIONL',l:[['RADIO',1],['NL',1]],c:'#ffa84d'},
  {id:'tukker',n:'Tukker FM',l:[['Tukker',1],['FM',.8]],c:'#a8e05f'},
  {id:'simone',n:'Simone FM',l:[['Simone',1],['FM',.8]],c:'#ffa1dc'},
  {id:'noord',n:'Radio Noord',l:[['Radio',.6],['Noord',1]],c:'#8fd46a'},
  {id:'fryslan',n:'Omrop Fryslân',l:[['Omrop',.7],['Fryslân',1]],c:'#8ab8ff'},
  {id:'drenthe',n:'Radio Drenthe',l:[['Radio',.6],['Drenthe',1]],c:'#ffb3a1'},
  {id:'oost',n:'Radio Oost',l:[['Radio',.6],['Oost',1.1]],c:'#5fd8a0'},
  {id:'gelderland',n:'Radio Gelderland',l:[['Radio',.6],['Gelder-',1],['land',1]],c:'#ffd76b'},
  {id:'flevoland',n:'Omroep Flevoland',l:[['Omroep',.6],['Flevo-',1],['land',1]],c:'#7ddfe8'},
  {id:'nh',n:'NH Radio',l:[['NH',1.3],['Radio',.6]],c:'#ffde59'},
  {id:'west',n:'Omroep West',l:[['Omroep',.6],['West',1.1]],c:'#9fe0b0'},
  {id:'rijnmond',n:'Radio Rijnmond',l:[['Radio',.55],['Rijnmond',1]],c:'#8fe07a'},
  {id:'zeeland',n:'Omroep Zeeland',l:[['Omroep',.6],['Zeeland',1]],c:'#8cc4ff'},
  {id:'brabant',n:'Omroep Brabant',l:[['Omroep',.6],['Brabant',1]],c:'#ff8a7a'},
  {id:'l1',n:'L1 Radio',l:[['L1',1.3],['Radio',.6]],c:'#ffcf4a'}];
const calm=matchMedia('(prefers-reduced-motion: reduce)'),now=()=>performance.now(),clamp=x=>Math.max(0,Math.min(1,x));
const masts=await fetch('masts.json').then(r=>r.json()).catch(()=>null);

/* ---------- wat de app weet ---------- */
const NEW=99;                            // er klinkt een zender, nog niet herkend
const saved=(()=>{try{return JSON.parse(localStorage.getItem('zender'))||{}}catch{return{}}})();
// ST: plekken op de schaal van laag naar hoog. Een zender kan er twee keer in staan, op twee frequenties.
let ST=[],goal=0,region=null,ear=null,trouble='';
const single=i=>ST.filter(s=>s.id===ST[i].id).length===1;
const spot=(id,by)=>{                    // plek van een zender: de dichtste bij by, anders de sterkste
  const all=ST.map((s,i)=>i).filter(i=>ST[i].id===id);if(!all.length)return -1;
  return all.reduce((a,b)=>(by>=0?Math.abs(b-by)<Math.abs(a-by):ST[b].s>ST[a].s)?b:a);
};
const app={at:-1,guess:-1,learned:false,mirror:!!saved.mirror,way:0,told:0,heard:-1,since:now(),sure:false,noise:now(),near:false,hit:false,manual:false,mood:'',q:0,last:0,shared:-1e9};
const keep=()=>{try{localStorage.setItem('zender',JSON.stringify({goal:ST[goal].id,mirror:app.mirror,region}))}catch{}};
const side=()=>{                        // kant op het scherm waar het doel ligt
  if(app.guess<0)return 0;
  const d=app.near&&app.at===goal||app.lost?app.back:Math.sign(ST[goal].f-ST[app.guess].f);
  return d*(app.mirror?-1:1);
};
function pass(){                        // een zender kwam langs zonder herkenning: schat hoeveel er nog zijn
  if(app.guess<0||!app.learned||app.lost)return;
  const next=app.guess+app.way;if(next!==goal&&ST[next])app.guess=next;
}
function known(i){                      // de app herkent zender i
  goal=spot(ST[goal].id,i);
  const old=app.at,g=ST[goal].f;
  app.at=app.guess=i;app.sure=true;app.manual=false;app.lost=false;app.mood='';
  if(old>=0&&old!==i){
    const went=Math.sign(ST[i].f-ST[old].f);
    if(!app.learned&&single(i)&&single(old)){ // alleen zenders met één plek zeggen zeker welke kant je op ging
      app.learned=true;
      if(app.told&&went!==app.told*(app.mirror?-1:1)){app.mirror=!app.mirror;app.mood='flip';keep()}
    }
    if(!app.mood){
      const a=ST[old].f-g,b=ST[i].f-g;
      app.mood=a*b<0?'past':Math.abs(b)<Math.abs(a)?'good':'wrong';
    }
  }
  // naar binnen gestuurd vanaf de buitenste zender en toch alleen ruis: de knop werkt andersom
  if(old===i&&!app.learned&&app.long&&(i===0||i===ST.length-1)){app.learned=true;app.mirror=!app.mirror;app.mood='flip';keep()}
  if(i!==goal)app.way=Math.sign(g-ST[i].f);
  app.told=side();
}
function leave(){                       // weg bij het doel
  // was het geluid al slechter geworden, dan wijst back al terug; anders draaide je er in één keer voorbij
  if(app.near&&app.at===goal){app.lost=true;if(!app.worse)app.back=-app.back;app.way=app.back}
  app.near=app.hit=app.close=false;app.q=0;
}

/* ---------- wat het oor meldt ---------- */
const hears={
  sound(){
    if(app.heard>=0)return;
    app.long=now()-app.noise>7000;app.heard=NEW;app.since=now();app.sure=false;wake();
  },
  noise(){
    if(app.heard===NEW&&now()-app.since>600)pass();
    leave();app.heard=-1;app.sure=false;app.noise=now();wake();
  },
  heard(m){
    const i=spot(m.id,app.at);if(i<0)return;
    // herkent de server een zender in het geluid van nu, dan is het dus geen ruis
    if(app.heard<0&&m.end>ear.from+.8/HOP&&ear.count-m.end<4/HOP){app.heard=NEW;app.since=now();app.sure=false;ear.deaf=true}
    if(ear.deaf)ear.trust();
    // de stream loopt soms achter: gaat dit over nu, of over een zender waar je al voorbij bent?
    const current=app.heard>=0&&m.end>ear.from-.3/HOP;
    if(!current){
      if(i===app.at||m.end>ear.from||ear.count-m.end>8/HOP)return; // toeval in de ruis, of te lang geleden
      known(i);app.sure=false;
      if(i===goal){app.lost=true;app.back=-(app.way||1);app.told=side()}
      return wake();
    }
    app.last=now();
    if(i!==app.heard||!app.sure){if(i!==goal)leave();app.heard=i;known(i)}
    if(i===goal)closer(m.ber);
    wake();
  },
  shared(){app.shared=now()},
  quiet(on){trouble=on?'quiet':'';wake()},
  net(ok,m){
    if(ok){app.net=now();if(trouble==='net')trouble='';app.online=m.online;app.down=m.down.includes(ST[goal].id)}
    else if(now()-(app.net||0)>4000)trouble='net';
    wake();
  },
  stuck(on){if(on)trouble='stuck';else if(trouble==='stuck')trouble='';wake()},
  lost(){ear=null;trouble='';ready('De microfoon viel weg','Zet hem weer aan om verder te luisteren.');wake()}
};
function closer(ber){                   // op het doel: hoe schoon klinkt het, en wordt het beter of slechter?
  const s=ear.steady.over(1.5)??1,q=Math.max(clamp((.4-ber)/.09),clamp((.87-s)/.13)),t=now();
  if(!app.near){app.near=true;app.nearAt=t;app.q=q;app.way||=1}
  app.q+=.35*(q-app.q);
  if(!app.close){app.close=true;app.best=app.q;app.back=app.way;app.worse=false}
  if(app.q>app.best+.06){app.best=app.q;app.worse=false}
  else if(app.q<app.best-.25&&!app.hit){app.best=app.q;app.back=-app.back;app.worse=true}
  // na 7 seconden zonder verbetering is dit het beste wat deze radio hier haalt
  const good=app.q>.88||t-app.nearAt>7000&&app.q>.35&&app.q>app.best-.15;
  if(good&&!app.hit){app.hit=true;app.worse=false;try{navigator.vibrate?.(60)}catch{}}
  if(app.hit&&app.q<.3){app.hit=false;app.nearAt=t}
}
function listen(t){                     // al een tijd geen bevestiging, wel geluid: dit is iets anders
  if(app.heard>=0&&app.sure&&!app.manual&&t-app.last>(app.hit?8000:4500)){leave();app.lost=false;app.heard=NEW;app.sure=false;app.since=t}
}
// lang ruis: de app weet niet of je stilstaat of te ver bent, dus geen pijl
const stray=t=>app.at>=0&&!app.lost&&!app.near&&app.heard<0&&t-app.noise>7000;
const away=()=>!app.hit&&(app.lost||(app.near?app.worse:app.heard===app.at&&/wrong|past|flip/.test(app.mood)));
function speak(t){
  const L=side()<0?'links':'rechts',g=ST[goal],fresh=app.heard===NEW;let h,p;
  if(trouble==='net'){h='Geen verbinding';p='Ik kan de zenders nu niet vergelijken. Ik blijf het proberen.'}
  else if(trouble==='stuck'){h='Het geluid komt niet door';p='Tik ergens op het scherm om het opnieuw te proberen.'}
  else if(trouble==='quiet'){h='Ik hoor helemaal niets';p='Je microfoon geeft stilte door. Sluit andere apps die hem gebruiken en kijk of microfoontoegang aanstaat.'}
  else if(app.online===0){h='Zenders ophalen…';p='Dit duurt een paar seconden.'}
  else if(app.hit){h=`Raak. Dit is ${g.n}`;p='Laat de knop nu los.'}
  else if(app.near&&app.at===goal){h=app.worse?`Iets terug, naar ${L}`:`Bijna. Langzaam naar ${L}`;p=`Je hoort ${g.n} al door de ruis.`}
  else if(fresh&&t-app.shared<1500){h='Blijf hier even';p='Dit klinkt nu op meer zenders tegelijk, zoals het nieuws.'}
  else if(fresh&&t-app.since>10000){h='Deze zender ken ik niet';p=app.at>=0?`Draai verder naar ${L}.`:'Weet jij het wel? Tik op Ik hoor nu. Of draai door.'}
  else if(app.at<0){
    if(fresh){h='Even stil. Ik luister…';p='Ik zoek uit welke zender dit is.'}
    else if(t-app.noise>12000){h='Ik hoor nog geen zender';p='Zet de radio harder of leg je telefoon dichterbij. Hoor jij er wel een? Tik op Ik hoor nu.'}
    else{h='Draai tot je een zender hoort';p='Nu hoor ik alleen ruis.'}
  }
  else if(app.lost){h=`Net voorbij. Terug naar ${L}`;p=`${g.n} zit hier vlakbij.`}
  else{
    const n=Math.abs(goal-app.guess);
    h={good:`Goed zo. Verder naar ${L}`,wrong:`Andere kant op, naar ${L}`,past:`Voorbij. Terug naar ${L}`,flip:`Andersom dus. Naar ${L}`}[app.mood]||`Draai rustig naar ${L}`;
    if(stray(t)){h='Blijft het ruis? Draai dan terug';p=`Dan vind je ${ST[app.at].n} weer.`}
    else if(app.mood==='flip'&&app.heard===app.at)p='Jouw knop werkt de andere kant op.';
    else if(app.sure&&app.heard===app.at)p=`Dit is ${ST[app.at].n}. `+(n===1?'De volgende is het.':`Nog ${n} zenders.`);
    else if(app.heard>=0)p='Ik hoor een zender…';
    else p=n===1?'De volgende zender is het.':`Nog ongeveer ${n} zenders.`;
  }
  if(app.down&&!trouble&&app.online)p=`${g.n} is online nu niet te volgen, dus die herken ik even niet.`;
  if($('head').textContent!==h)$('head').textContent=h;
  if($('sub').textContent!==p)$('sub').textContent=p;
  $('here').hidden=app.hit;
  $('flip').hidden=app.mood!=='wrong'||app.near||app.lost;
  $('app').classList.toggle('hit',app.hit);
}

/* ---------- het beeld: de naam zit in de ruis zelf ---------- */
const CELL=3,snow=$('snow'),txt=$('name'),sx=snow.getContext('2d'),tx=txt.getContext('2d');
const mask=document.createElement('canvas'),mx=mask.getContext('2d',{willReadFrequently:true});
let W=0,H=0,C=0,R=0,img,px,rnd,dpr=1;
const rgb=h=>{const n=parseInt(h.slice(1),16);return(255<<24|(n&255)<<16|(n>>8&255)<<8|n>>16)>>>0};
const INK=rgb('#141b1c'),MID=rgb('#7b8483'),PALE=rgb('#cfd3d2'),WHITE=rgb('#ffffff');
const v={x:0,s:0,c:0,q:0,fl:0};         // plek, grootte, kleurvlak, scherpte, vloed
function size(){
  const b=$('screen').getBoundingClientRect();W=b.width;H=b.height;if(!W||!H)return;
  dpr=Math.min(2,devicePixelRatio||1);
  C=Math.ceil(W/CELL);R=Math.ceil(H/CELL);
  snow.width=mask.width=C;snow.height=mask.height=R;
  txt.width=W*dpr;txt.height=H*dpr;
  img=sx.createImageData(C,R);px=new Uint32Array(img.data.buffer);
  rnd=new Float32Array(C*R).map(Math.random);
  wake();
}
const face=s=>`800 ${s}px Archivo, "Arial Black", sans-serif`;
function wide(c){try{c.fontStretch='expanded'}catch{}}
const air=()=>Math.max(40,Math.min(W<640?76:130,H*.15)); // hoogte van de pijl
function fit(){
  const g=ST[goal];tx.setTransform(1,0,0,1,0,0);tx.font=face(100);wide(tx);
  const w=Math.max(...g.l.map(([s,k])=>tx.measureText(s).width*k))/100,h=g.l.reduce((n,l)=>n+l[1]*.86,0);
  return{w,h,max:Math.min((W-36)/w,(H-70)/h),busy:Math.min((W-90)/w,(H-90-air())/h)};
}
const look={arrow:0,back:false};
function want(){
  const F=fit(),known=app.guess>=0,s=side();
  look.arrow=known&&!app.hit&&!stray(now())?s:0;look.back=away();
  if(!known)return{x:0,s:F.busy*.4,c:0,q:0,fl:0};
  const live=app.near&&app.at===goal;
  const gap=live?0:app.lost?.6:Math.abs(goal-app.guess);   // in zenders
  const close=Math.max(0,1-gap/6),q=live?app.q:0;
  const min=F.busy*.42;
  const size=app.hit?F.max:live?F.busy*(.86+.14*q):min+(F.busy*.84-min)*close;
  const room=Math.max(0,W/2-Math.max(F.w*size/2,look.arrow?air()*1.35:0)-16);
  return{x:(live?0:s)*Math.min(1,.3+gap*.18)*room,s:size,c:look.back?.92:.45+.55*close,
    q:live?.55+.45*q:(app.sure&&app.heard===app.at?.34:.16)+.2*close,fl:app.hit?1:0};
}
function group(F){                      // naam met de pijl eronder, samen in het midden
  const th=F.h*v.s,a=look.arrow&&!app.hit?air():0,h=th+(a?a+10:0);
  return{th,a,h,top:H/2+16-h/2,x:W/2+v.x};
}
function words(c,k,col,G){
  c.fillStyle=c.strokeStyle=col;c.textAlign='center';c.textBaseline='middle';
  let y=G.top;
  for(const [w,z] of ST[goal].l){const s=v.s*z;c.font=face(s*k);wide(c);c.fillText(w,G.x*k,(y+s*.46)*k);y+=s*.86}
  if(!G.a)return;
  const a=G.a*k;c.save();c.translate(G.x*k,(G.top+G.h)*k);c.scale(-look.arrow,1); // getekend naar links
  c.lineWidth=a*.27;c.beginPath();c.ellipse(a*.12,-a*.08,a*.95,a*.76,0,-.12,-Math.PI*.86,true);c.stroke();
  c.beginPath();c.moveTo(-a*1.32,-a*.52);c.lineTo(-a*.36,-a*.42);c.lineTo(-a*.98,a*.08);c.fill();c.restore();
}
function draw(roll){
  const N=C*R;
  const lively=ear?.06+.5*ear.loud:.3;   // hoe harder het geluid, hoe drukker de sneeuw: je ziet dat hij luistert
  if(roll)for(let i=0;i<N;i++)if(Math.random()<lively)rnd[i]=Math.random();
  mx.clearRect(0,0,C,R);
  const F=fit(),G=group(F);
  if(v.c>.02)words(mx,1/CELL,'#000',G);
  const m=mx.getImageData(0,0,C,R).data,col=rgb(ST[goal].c);
  const cx=G.x/CELL,cy=(G.top+G.h/2)/CELL,back=look.back,inkc=back?col:INK,field=back?INK:col;
  const pad=14+v.s*.3,rx=(Math.max(F.w*v.s/2,G.a*1.2)+pad)/CELL,ry=(G.h/2+pad)/CELL;
  const reach=v.fl*Math.hypot(C,R),solid=.8+.2*v.q;
  for(let y=0,i=0;y<R;y++)for(let x=0;x<C;x++,i++){
    const r=rnd[i],a=(x-cx)/rx,b=(y-cy)/ry,e=a*a+b*b;
    const halo=v.c*Math.max(0,Math.min(1,1.75-1.15*e));
    if(v.fl>0&&Math.hypot(x-cx,y-cy)<reach*(.8+.2*r)){px[i]=col;continue}
    if(m[i*4+3]>120&&r<solid*Math.min(1,v.c*2)){px[i]=inkc;continue}
    const z=(r*7.13)%1;                 // tweede worp uit dezelfde korrel
    px[i]=z<halo?field:e<1.05&&v.c>.3?(back?MID:r<.3?PALE:WHITE):r<.2?INK:r<.42?MID:r<.66?PALE:WHITE;
  }
  sx.putImageData(img,0,0);
  tx.setTransform(1,0,0,1,0,0);tx.clearRect(0,0,txt.width,txt.height);
  const sharp=Math.max(v.fl,Math.max(0,v.q-.05)/.95);
  if(sharp>.01){tx.globalAlpha=Math.min(1,sharp);words(tx,dpr,back&&!v.fl?ST[goal].c:'#141b1c',G);tx.globalAlpha=1}
}

/* ---------- klok ---------- */
let raf=0,last=0,rolled=0;
function wake(){if(!raf){last=0;raf=requestAnimationFrame(tick)}}
function tick(t){
  raf=0;const dt=last?Math.min(60,t-last):16;last=t;
  if(ear){listen(t);speak(t)}
  if(C){
    const w=want(),still=calm.matches,k=still?1:1-Math.exp(-dt/130);let moving=false;
    if(!v.s)v.s=w.s;
    for(const n in w){
      const e=n==='fl'?(still?1:1-Math.exp(-dt/(w.fl?170:70))):k;
      const d=w[n]-v[n];if(Math.abs(d)>(n==='x'||n==='s'?.3:.004)){v[n]+=d*e;moving=true}else v[n]=w[n];
    }
    const roll=!still&&t-rolled>70;
    if(roll)rolled=t;
    if(roll||moving||still)draw(roll);
    if(v.fl===1&&!moving)return;        // raak: het beeld staat stil tot je weer draait
  }
  raf=requestAnimationFrame(tick);
}

/* ---------- bediening ---------- */
function ready(h,p){$('head').textContent=h;$('sub').textContent=p;$('go').hidden=$('small').hidden=$('here').hidden=false;$('flip').hidden=true;$('app').classList.remove('hit')}
let lock=null;
async function awake(){try{lock=await navigator.wakeLock?.request('screen')}catch{}}
async function begin(){
  if(ear)return;
  if(!region)return list('region',begin);
  const b=$('go');if(!navigator.mediaDevices)return ready('Dit werkt alleen via https','Open de pagina op een https-adres, anders mag de browser de microfoon niet gebruiken.');
  b.disabled=true;$('sub').textContent='Sta de microfoon toe als je browser erom vraagt.';
  const e=new Ear(hears,ids());
  try{
    await e.open();
    Object.assign(app,{near:false,hit:false,close:false,lost:false,q:0,noise:now(),net:now(),online:undefined,down:false});
    if(!app.manual)Object.assign(app,{at:-1,guess:-1,learned:false,heard:-1,sure:false,mood:''});
    ear=e;b.hidden=$('small').hidden=true;awake();wake();
  }catch(x){
    if(x.name==='NotAllowedError')ready('Ik mag niet meeluisteren','Sta de microfoon toe in de instellingen van je browser en probeer het opnieuw.');
    else if(x.name==='NotFoundError')ready('Geen microfoon gevonden','Sluit er een aan, of open deze pagina op je telefoon.');
    else{console.error(x);ready('De microfoon start niet','Gebruikt een andere app hem? Sluit die en probeer het opnieuw.')}
    e.report(x.name+': '+x.message);
  }finally{b.disabled=false}
}
$('go').onclick=begin;
document.addEventListener('click',()=>ear?.kick());
document.addEventListener('visibilitychange',()=>{if(!ear)return;if(document.hidden)ear.pause();else{ear.resume();awake()}});
setInterval(()=>ear&&wake(),500);
$('flip').onclick=()=>{app.mirror=!app.mirror;app.mood='';app.told=side();keep();wake()};
const ids=()=>[...new Set(ST.map(s=>s.id))];
function aim(id){
  goal=spot(id,app.at);keep();const g=ST[goal];document.documentElement.style.setProperty('--st',g.c);$('pick').textContent='Ik wil '+g.n;
  app.near=app.hit=app.lost=app.close=false;app.mood='';v.fl=v.q=v.c=0;
  if(app.at>=0){app.guess=app.at;app.way=Math.sign(g.f-ST[app.at].f)||1;app.told=side()}
  wake();
}
function here(id){                      // je zegt zelf welke zender je hoort
  const i=spot(id,app.at);leave();app.lost=false;
  if(app.heard<0)app.since=now();
  app.heard=i;known(i);app.manual=true;app.last=now();
  if(i===goal){app.near=app.hit=true;app.nearAt=now();app.q=1;app.close=false;app.way||=1}
  if(ear)wake();else begin();
}
function settle(r){                     // regio gekozen: andere frequenties, dus opnieuw beginnen
  const spots=heardAt(masts,r.lat,r.lon).map(x=>({...x,...LOOK.find(l=>l.id===x.id)}));
  if(new Set(spots.map(s=>s.id)).size<5)return false;
  const want=ST[goal]?.id||saved.goal||'3fm';
  region=r;ST=spots;Object.assign(app,{at:-1,guess:-1,learned:false,manual:false,heard:app.heard<0?-1:NEW,sure:false,since:now()});
  if(ear)ear.want=ids();else fetch('warm',{method:'POST',body:JSON.stringify(ids())}).catch(()=>{});
  aim(ids().includes(want)?want:ST[0].id);return true;
}
let from=null,after=null;               // after: waar je mee bezig was toen de regio nog gekozen moest worden
const chosen=()=>{const f=after;after=null;shut();f?.()};
function shut(){$('list').hidden=true;from?.focus({preventScroll:true})}
const CHECK='<svg viewBox="0 0 24 24" role="img" aria-label="gekozen"><path d="M4 13l5 5L20 6"/></svg>';
function list(kind,then){                    // kind: goal, here of region
  const el=$('list');if(el.hidden)from=document.activeElement;if(then)after=then;else if(kind!=='region')after=null;
  el.dataset.kind=kind;el.hidden=false;el.scrollTop=0;
  const title={goal:'Wat wil je horen?',here:'Wat hoor je nu?',region:'Waar ben je?'}[kind];
  const row=(id,n,c,on)=>`<button type="button" data-id="${id}" style="--c:${c}"${on?' aria-current="true"':''}>${n}${on?CHECK:''}</button>`;
  const rows=kind==='region'?row('gps','Gebruik mijn locatie','#d4ec4c',region?.gps)+REGIONS.map((r,i)=>row(i,r.n,'#fff',region?.n===r.n)).join('')
    :ids().map(id=>{const s=LOOK.find(l=>l.id===id);return row(id,s.n,s.c,kind==='goal'?id===ST[goal].id:app.manual&&ST[app.at]?.id===id)}).join('');
  el.innerHTML=`<header><h2>${title}</h2><button type="button" id="shut">Sluiten</button></header>`
    +(kind==='region'?'<p id="gps">Zenders zitten per regio op een andere plek. Je locatie blijft op je telefoon.</p>':`<p>Je hoort hier de zenders van ${region.n}. <button type="button" data-region>Andere regio</button></p>`)+`<div>${rows}</div>`;
  (el.querySelector('[aria-current]')||$('shut')).focus();
}
for(const[b,kind]of[['pick','goal'],['here','here']])$(b).onclick=()=>region?list(kind):list('region',()=>list(kind));
$('list').onclick=e=>{
  const b=e.target.closest('button'),kind=$('list').dataset.kind;if(!b)return;
  if(b.id==='shut')return shut();
  if('region' in b.dataset)return list('region');
  const id=b.dataset.id;
  if(kind==='goal'){aim(id);shut()}
  else if(kind==='here'){shut();here(id)}
  else if(id!=='gps'){settle(REGIONS[id]);chosen()}
  else{
    b.textContent='Even zoeken…';
    navigator.geolocation?.getCurrentPosition(p=>{
      const ok=settle({n:'jouw locatie',gps:true,lat:+p.coords.latitude.toFixed(2),lon:+p.coords.longitude.toFixed(2)});
      if(ok)chosen();else{list('region');$('gps').textContent='Op jouw locatie ken ik te weinig zenders. Kies hieronder een regio.'}
    },()=>{list('region');$('gps').textContent='Je locatie is niet beschikbaar. Kies hieronder je regio.'},{timeout:10000,maximumAge:6e5});
  }
};
$('list').onkeydown=e=>{if(e.key==='Escape')shut()};

new ResizeObserver(size).observe($('screen'));
document.fonts?.load(face(40),'3FM').then(wake,()=>{});
calm.addEventListener('change',wake);
if(masts){const r=saved.region;if(!r||!settle(r)){settle(REGIONS.find(x=>x.n==='Utrecht'));region=null}}
else{$('go').disabled=$('pick').disabled=$('here').disabled=true;ready('Geen verbinding','Laad de pagina opnieuw als je weer online bent.');}
