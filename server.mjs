// Haalt de zenders binnen, maakt er vingerafdrukken van en vergelijkt die met wat telefoons horen.
// Start: node server.mjs            (alleen deze computer: http://localhost:4480)
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {STREAMS} from './stations.mjs';
import {Fingerprint} from './public/fp.js';
import {Track,recognise,clock} from './matcher.mjs';

const PORT=+(process.env.PORT||4480),HOST=process.env.HOST||'127.0.0.1';
const REPLAY=process.env.REPLAY;         // map met opnames in plaats van live zenders, voor tests
const IDLE=120e3,FORGET=30e3,MAX_PHONES=20;

/* ---------- zenders ---------- */
const stations=new Map(Object.entries(STREAMS).map(([id,url])=>[id,Object.assign(new Track,{id,url,proc:null,on:false,used:0,retry:0})]));
function tune(st){
  st.reset();
  const fp=new Fingerprint(8000,f=>st.add(f.bits,Date.now()));
  const src=REPLAY?['-re','-f','s16le','-ar','8000','-ac','1','-i',`${REPLAY}/${st.id}.raw`]
    :['-user_agent','VLC/3.0','-fflags','nobuffer','-probesize','4096','-analyzeduration','0','-rw_timeout','10000000','-i',st.url];
  const p=st.proc=spawn('ffmpeg',['-nostdin','-loglevel','error',...src,'-vn','-ac','1','-ar','8000','-f','s16le','-flush_packets','1','pipe:1'],{stdio:['ignore','pipe','pipe']});
  let odd=null,why='';
  p.stderr.on('data',d=>why=(why+d).slice(-300));
  p.stdout.on('data',b=>{
    if(odd){b=Buffer.concat([odd,b]);odd=null}
    if(b.length&1){odd=b.subarray(-1);b=b.subarray(0,-1)}
    const x=new Float32Array(b.length/2);for(let i=0;i<x.length;i++)x[i]=b.readInt16LE(i*2)/32768;
    fp.push(x);st.retry=0;
  });
  p.on('error',e=>why=e.message);
  p.on('close',()=>{
    if(st.proc!==p)return;st.proc=null;st.reset();
    if(!st.on)return;
    console.error(`${st.id} viel weg: ${why.trim()||'stream gestopt'}`);
    setTimeout(()=>{if(st.on&&!st.proc)tune(st)},Math.min(30e3,1000*2**st.retry++));
  });
}
function use(ids){                       // zenders aan zolang een telefoon erom vraagt
  for(const id of ids){const st=stations.get(id);st.used=Date.now();if(!st.on){st.on=true;tune(st)}}
}
function off(st){st.on=false;const p=st.proc;st.proc=null;st.reset();p?.kill('SIGKILL')}
const live=(st,t)=>st.count>0&&t-st.last<8000;
setInterval(()=>{
  const t=Date.now();
  for(const[id,p]of phones)if(t-p.last>FORGET)phones.delete(id);
  for(const s of stations.values()){
    if(s.on&&t-s.used>IDLE)off(s);
    else if(!REPLAY&&s.proc&&s.last&&t-s.last>15e3)s.proc.kill('SIGKILL'); // hangt zonder geluid: opnieuw beginnen
  }
},5000).unref();

/* ---------- telefoons ---------- */
const phones=new Map();
function hear(m){
  const t=Date.now();let p=phones.get(m.id);
  if(!p||m.from!==p.count){              // nieuw, of er ontbreekt een stuk: schoon beginnen
    if(!p&&phones.size>=MAX_PHONES)return null;
    p=new Track;p.count=p.first=m.from;phones.set(m.id,p);
  }
  for(const b of m.bits)p.add(b,t);
  clock(p,p.count,t);
  const want=m.want.map(id=>stations.get(id)),on=want.filter(s=>live(s,t)),r=recognise(p,on,t);
  const out={online:on.length,down:want.filter(s=>!on.includes(s)).map(s=>s.id)};
  if(process.env.DEBUG&&t-(p.told||0)>3000){
    p.told=t;use(stations.keys());let top='';
    const all=[...stations.values()].filter(s=>live(s,t)),copy=Object.assign(Object.create(Track.prototype),p);
    recognise(copy,all.map(s=>Object.assign(Object.create(Track.prototype),s)),t,f=>top=f.slice(0,3).map(x=>`${x.st.id} ${x.ber.toFixed(2)}/${(x.frames*.016).toFixed(1)}s@${((p.count-1-x.end)*.016).toFixed(1)}`).join(', '));
    console.log(m.id.slice(0,4),JSON.stringify(m.ear),r?.shared?'GEDEELD':r?r.station.id.toUpperCase():'-','| top van',all.length+':',top);
  }
  if(r?.shared)out.shared=true;
  else if(r&&r.end>=p.first)Object.assign(out,{id:r.station.id,ber:+r.ber.toFixed(3),end:r.end});
  return out;
}
function wanted(ids){
  if(!Array.isArray(ids)||ids.length>stations.size||!ids.every(i=>stations.has(i)))throw new Error('want');
  return[...new Set(ids)];
}
function parse(text){                    // enige plek waar invoer van buiten wordt gecontroleerd
  const m=JSON.parse(text);
  if(typeof m.id!=='string'||!/^[\w-]{8,40}$/.test(m.id))throw new Error('id');
  if(!Number.isSafeInteger(m.from)||m.from<0||m.from>1e8)throw new Error('from');
  if(typeof m.bits!=='string')throw new Error('bits');
  const b=Buffer.from(m.bits,'base64');
  if(b.length%4||b.length>4*400)throw new Error('bits');
  return{id:m.id,from:m.from,want:wanted(m.want),ear:{state:String(m.ear?.state).slice(0,8),s:+m.ear?.s,db:+m.ear?.db},bits:Array.from({length:b.length/4},(_,i)=>b.readInt32LE(i*4))};
}

/* ---------- http ---------- */
const FILES={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/ear.js':['ear.js','text/javascript'],
  '/fp.js':['fp.js','text/javascript'],'/tap.js':['tap.js','text/javascript'],'/region.js':['region.js','text/javascript'],'/masts.json':['masts.json','application/json']};
const json=(res,code,o)=>{res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(o))};
async function text(req){let b='';for await(const c of req){b+=c;if(b.length>4000)throw new Error('te groot')}return b}
createServer(async(req,res)=>{
  try{
    const path=req.url.split('?')[0];
    if(req.method==='POST'&&path==='/hear'){
      let m;try{m=parse(await text(req))}catch{return json(res,400,{error:'ongeldig'})}
      use(m.want);const r=hear(m);return r?json(res,200,r):json(res,503,{error:'te druk'});
    }
    if(req.method==='POST'&&path==='/oops'){  // storing op de telefoon, voor in het log
      let w;try{w=JSON.parse(await text(req))}catch{}
      if(typeof w!=='string')return json(res,400,{error:'ongeldig'});
      console.log('Telefoon meldt: '+w.replace(/[^\x20-\x7e]/g,' ').slice(0,300));return json(res,200,{});
    }
    if(req.method==='POST'&&path==='/warm'){ // pagina open: alvast verbinden, dan gaat het eerste herkennen sneller
      let ids;try{ids=wanted(JSON.parse(await text(req)))}catch{return json(res,400,{error:'ongeldig'})}
      use(ids);return json(res,200,{});
    }
    const file=req.method==='GET'&&FILES[path];
    if(!file)return json(res,404,{error:'niet gevonden'});
    const data=await readFile(new URL('./public/'+file[0],import.meta.url));
    res.writeHead(200,{'content-type':file[1]+'; charset=utf-8','cache-control':'no-cache'});res.end(data);
  }catch(e){console.error(e);if(!res.headersSent)json(res,500,{error:'fout'});else res.end()}
}).listen(PORT,HOST,()=>console.log(`Klaar op http://localhost:${PORT}`));
for(const s of['SIGINT','SIGTERM'])process.on(s,()=>{for(const st of stations.values())off(st);process.exit()});
