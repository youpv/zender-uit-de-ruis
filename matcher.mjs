// Zoekt in de laatste seconden van elke zender het stuk dat de telefoon hoort.
import {ones,HOP} from './public/fp.js';
const F=s=>Math.round(s/HOP),SIZE=4096,MASK=SIZE-1;        // ruim een minuut geschiedenis
// Venster (s) en het hoogste aandeel afwijkende bits dat nog als herkend telt.
// Laagste toevalstreffer in 2208 zoekacties tussen foute zenders: .390 / .412 / .436 / .449.
// Een galmende kamer zit rond .31.
const WIDE=[[1.2,.372],[2,.395],[3,.41],[5,.42]].map(([s,m])=>[F(s),m]);
const TIGHT=[[.8,.37],[1.2,.39],[2,.405],[3,.42],[5,.43]].map(([s,m])=>[F(s),m]);
const BEHIND=F(20),AHEAD=F(10),NARROW=F(.3),GAP=.03,STOP=F(1.2),SWITCH=.07;

export class Track{                      // doorlopende rij vingerafdrukken met een klok
  constructor(){this.bits=new Int32Array(SIZE);this.reset()}
  reset(){this.count=0;this.shift=null;this.base=Infinity;this.last=0;this.maybe=null}
  add(bits,t){this.bits[this.count++&MASK]=bits;this.last=t}
}

// Per zender het beste venster, eindigend op het nieuwste stuk dat beide kennen.
// shift = nummer bij de zender min nummer bij de telefoon.
function scan(phone,st,from,to,rules){
  const P=phone.bits,S=st.bits,longest=rules.at(-1)[0];let best=null;
  for(let shift=from;shift<=to;shift++){
    const end=Math.min(phone.count,st.count-shift)-1;      // telefoonnummer waar de overlap stopt
    const room=Math.min(longest,end+1,end+shift+1,SIZE-(phone.count-end),SIZE-(st.count-end-shift));
    let err=0,r=0;
    for(let k=0;k<room;k++){
      err+=ones(P[end-k&MASK]^S[end+shift-k&MASK]);
      if(k+1===STOP&&err>STOP*32*.445)break;               // kansloos, scheelt het meeste rekenwerk
      if(k+1===rules[r][0]){
        const ber=err/32/(k+1),spare=rules[r][1]-ber;
        if(!best||spare>best.spare)best={spare,ber,shift,end,frames:k+1};
        r++;
      }
    }
  }
  return best;
}

// Aandeel afwijkende bits als we zender a leggen op het stuk waar b gevonden is.
function differs(phone,a,b){
  let err=0;for(let k=0;k<b.frames;k++)err+=ones(phone.bits[b.end-k&MASK]^a.st.bits[b.end+a.shift-k&MASK]);
  return err/32/b.frames;
}

export function recognise(phone,stations,t,peek){
  const found=[];
  for(const st of stations){
    if(st.count<F(.8))continue;
    let b=null;
    if(st.shift!==null){                 // achterstand bekend: smal zoeken mag korter en soepeler
      const c=st.shift+phone.base;b=scan(phone,st,Math.round(c)-NARROW,Math.round(c)+NARROW,TIGHT);
    }
    if(!b||b.spare<0){
      const c=st.count-phone.count-Math.round((t-phone.last)/1000/HOP);
      const w=scan(phone,st,c-AHEAD,c+BEHIND,WIDE);
      // muziek herhaalt zichzelf: tegen een bekende achterstand in moet een treffer veel beter zijn
      if(w&&st.shift!==null)w.spare-=SWITCH;
      if(w&&(!b||w.spare>b.spare))b=w;
    }
    if(b)found.push({...b,st});
  }
  found.sort((a,b)=>b.spare-a.spare);
  let[a,b]=found;
  peek?.(found);
  if(!a||a.spare<0)return null;
  if(b&&b.spare>-GAP&&Math.abs(b.ber-a.ber)<GAP){
    // Horen beide bij hetzelfde stukje geluid, dan is het hetzelfde nieuws of nummer op twee zenders.
    // Anders ben je net gewisseld en geldt de nieuwste.
    const[early,late]=a.end<b.end?[a,b]:[b,a];
    if(differs(phone,late,early)<.42)return{shared:true};
    if(late.spare>=0)a=late;
  }
  // breed gevonden: pas geloven als de volgende vraag hetzelfde punt aanwijst
  if(a.st.shift===null||Math.abs(a.shift-a.st.shift-phone.base)>NARROW){
    const p=phone.maybe;phone.maybe=a;
    if(!p||p.st!==a.st||Math.abs(p.shift-a.shift)>2)return null;
  }
  if(a.frames>=F(2))a.st.shift=a.shift-phone.base;
  return{station:a.st,ber:a.ber,end:a.end,start:a.end-a.frames+1};
}
// base: servertijd (in stapjes van HOP) van telefoonnummer 0, zodat elke telefoon dezelfde klok deelt
export const clock=(track,index,t)=>{track.base=Math.min(track.base,t/1000/HOP-index)};
