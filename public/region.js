// Welke zenders hoor je waar, en op welke frequentie? Rekent met plaats en vermogen van alle zendmasten.
// Gebeurt op de telefoon zelf, dus je locatie gaat nergens heen.
export const REGIONS=[
  ['Groningen',53.219,6.567],['Friesland',53.201,5.800],['Drenthe',52.993,6.564],['Zwolle en omgeving',52.516,6.083],
  ['Twente',52.240,6.850],['Achterhoek',51.965,6.290],['Arnhem en Nijmegen',51.920,5.870],['Veluwe',52.210,5.960],
  ['Flevoland',52.510,5.475],['Utrecht',52.091,5.122],['Het Gooi',52.223,5.176],['Amsterdam',52.373,4.893],
  ['Noord-Holland Noord',52.750,4.850],['Den Haag en Leiden',52.110,4.390],['Rotterdam',51.922,4.479],['Zeeland',51.500,3.750],
  ['West-Brabant',51.570,4.650],['Tilburg en Den Bosch',51.620,5.180],['Eindhoven',51.441,5.478],['Noord-Limburg',51.370,6.170],
  ['Zuid-Limburg',50.880,5.900]].map(([n,lat,lon])=>({n,lat,lon}));

const WEAK=64,SECOND=72,CLOSE=.15;       // dBµV/m voor goede ontvangst; MHz tussen twee zenders

const far=(a,b,c,d)=>Math.hypot((a-c)*111.2,(b-d)*111.2*Math.cos(a*Math.PI/180));
// Vrije ruimte plus een vaste demping per km: grof, maar goed genoeg om de sterkste mast te kiezen.
const strength=(kW,km)=>107+10*Math.log10(kW)-20*Math.log10(Math.max(1,km))-.35*km;

// masts: {zender:[[MHz,lat,lon,kW],...]}. Geeft plekken op de schaal [{id,f,s}] van laag naar hoog.
// Een zender staat er twee keer in als je hem op twee ver uit elkaar liggende frequenties goed hoort.
export function heardAt(masts,lat,lon){
  const all=[];
  for(const[id,list]of Object.entries(masts)){
    const spots=list.map(([f,a,b,kW])=>({id,f,s:strength(kW,far(lat,lon,a,b))})).sort((x,y)=>y.s-x.s),kept=[];
    for(const x of spots)if(x.s>=(kept.length?Math.max(SECOND,kept[0].s-12):WEAK)&&kept.every(y=>Math.abs(y.f-x.f)>1))kept.push(x);
    all.push(...kept);
  }
  const out=[];for(const x of all.sort((a,b)=>b.s-a.s))if(out.every(y=>Math.abs(y.f-x.f)>CLOSE))out.push(x); // de sterkste drukt zijn buur weg
  return out.sort((a,b)=>a.f-b.f);
}
