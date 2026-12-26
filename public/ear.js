// Het oor: microfoon naar vingerafdruk, ruis of programma, en de vraag aan de server welke zender het is.
import {Fingerprint,HOP,BANDS} from './fp.js';
const F=s=>Math.round(s/HOP),MEM=F(1.6);

// Hoe gelijkmatig het geluid is: FM-ruis rond .92, muziek en spraak meestal onder .8.
// Vergelijkt per toonhoogte het meetkundig met het gewoon gemiddelde over de tijd,
// dus de klankkleur van radio, kamer en microfoon maakt niet uit.
export class Steady{
  constructor(){this.e=Array.from({length:MEM},()=>new Float32Array(BANDS));this.n=0}
  add(bands){this.e[this.n++%MEM].set(bands)}
  over(sec){
    const W=Math.min(F(sec),this.n);if(W<F(.5))return null;let s=0;
    for(let b=0;b<BANDS;b++){let m=0,l=0,c=0;for(let k=1;k<=W;k+=4){const v=this.e[(this.n-k)%MEM][b]+1e-12;m+=v;l+=Math.log(v);c++}s+=Math.exp(l/c)/(m/c)}
    return s/BANDS;
  }
}

const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a.buffer)));

const DIRECT='MediaStreamTrackProcessor' in window;
// Het liefst onbewerkt geluid. Sommige telefoons geven dan alleen stilte; dan proberen we de andere standen.
const MODES=[{echoCancellation:false,noiseSuppression:false,autoGainControl:false},{echoCancellation:true,noiseSuppression:false,autoGainControl:false},true];

export class Ear{
  // on: sound(), noise(), heard({id,ber,end}), shared(), quiet(bool), net(bool, antwoord), stuck(bool), lost()
  constructor(on,want){this.on=on;this.want=want;this.loud=0;this.mode=0;this.steady=new Steady;this.count=this.from=0;this.renew();this.state='';this.cand=0;this.programme=-120;this.zero=0}
  renew(){this.id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');this.queue=[];this.sent=this.count}
  async open(){
    // Rechtstreeks van de microfoon lezen kan in Chrome en Samsung Internet. Dat hangt niet af van de geluidsuitgang.
    // Elders is een AudioContext nodig. Die maken we vóór de toestemmingsvraag: daarna telt de tik soms niet meer.
    if(!DIRECT){this.ctx=new AudioContext;this.kick()}
    try{await this.source()}catch(e){this.close();throw e}
    this.heardAt=performance.now();this.timer=setInterval(()=>{this.ask();this.check()},300);
  }
  async source(){
    this.stream?.getTracks().forEach(t=>{t.onended=null;t.stop()});this.reader?.cancel().catch(()=>{});this.reader=null;
    const stream=this.stream=await navigator.mediaDevices.getUserMedia({audio:MODES[this.mode%MODES.length]}),track=stream.getAudioTracks()[0];
    if(this.closed||this.paused)return track.stop();
    track.onended=()=>{if(!this.closed){this.close();this.on.lost()}};
    this.zero=0;this.heardAt=performance.now();this.kick();
    if(DIRECT)this.read(track);else if(this.ctx)await this.tap();else this.record();
  }
  // Android geeft de microfoon aan één app tegelijk. Op de achtergrond laten we hem dus los, anders hoort een andere app niets.
  pause(){this.paused=true;this.ctx?.suspend().catch(()=>{});this.stream?.getTracks().forEach(t=>{t.onended=null;t.stop()})}
  async resume(){if(!this.paused||this.closed)return;this.paused=false;try{await this.source()}catch(e){this.report('terug: '+e.name);this.close();this.on.lost()}}
  async read(track){
    const reader=this.reader=new MediaStreamTrackProcessor({track}).readable.getReader();
    try{
      for(;;){
        const{done,value}=await reader.read();if(done)break;
        const x=new Float32Array(value.numberOfFrames);value.copyTo(x,{planeIndex:0,format:'f32-planar'});
        const rate=value.sampleRate;value.close();
        if(rate!==this.rate){this.rate=rate;this.fp=new Fingerprint(rate,f=>this.frame(f))}
        this.samples(x);
      }
    }catch(e){if(!this.closed)this.report('lezen: '+e.name+' '+e.message)}
  }
  async tap(){
    const ctx=this.ctx;await ctx.audioWorklet.addModule('tap.js');this.kick();
    const src=ctx.createMediaStreamSource(this.stream),tap=new AudioWorkletNode(ctx,'tap',{channelCount:1,channelCountMode:'explicit'});
    this.rate=ctx.sampleRate;this.fp=new Fingerprint(this.rate,f=>this.frame(f));
    tap.port.onmessage=e=>this.samples(e.data);
    src.connect(tap);tap.connect(ctx.destination); // tap geeft stilte door; zonder uitgang slaan sommige browsers hem over
  }
  // Reserve voor browsers die de geluidsmotor dichthouden (Firefox op Android): opnemen in korte stukjes en die
  // meteen uitpakken. De stukjes blijven op de telefoon en worden na 12 seconden weggegooid.
  async record(){
    this.ctx?.close().catch(()=>{});this.ctx=null;
    const mimeType=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
    const unpack=new OfflineAudioContext(1,48000,48000);
    this.rate=48000;this.fp=new Fingerprint(48000,f=>this.frame(f));
    const stream=this.stream,round=()=>{
      if(this.closed||this.paused||stream!==this.stream)return;
      const parts=[],rec=new MediaRecorder(stream,{mimeType,audioBitsPerSecond:96000}),began=performance.now();let used=0,busy=false;
      rec.ondataavailable=async e=>{
        if(e.data.size)parts.push(e.data);
        if(busy||this.closed||!parts.length)return;busy=true;
        try{
          const all=(await unpack.decodeAudioData(await new Blob(parts,{type:mimeType}).arrayBuffer())).getChannelData(0);
          if(all.length>used){this.samples(all.subarray(used));used=all.length}
        }catch(x){if(performance.now()-began>3000&&!this.told){this.told=true;this.report('uitpakken: '+x.name+' '+mimeType+' '+parts.length)}}
        busy=false;
        if(performance.now()-began>12000&&rec.state==='recording')rec.stop();
      };
      rec.onstop=round;rec.start(250);
    };
    round();
  }
  kick(){if(this.ctx&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{})}
  check(){                               // komt er nog geluid binnen?
    if(this.paused)return;
    const quiet=performance.now()-this.heardAt;
    if(quiet>1500&&this.ctx){this.heardAt=performance.now();return this.record()}
    const s=quiet>3500;
    if(s!==!!this.stuck){this.stuck=s;this.on.stuck(s);if(s)this.report(`geen geluid, ${this.ctx?'motor '+this.ctx.state:this.reader?'direct':'opname'}, microfoon ${this.stream.getAudioTracks()[0].readyState}, ${navigator.userAgent}`)}
  }
  // de server herkent iets terwijl het hier op ruis lijkt (harde muziek, veel galm): dan heeft de server gelijk
  trust(){if(this.state!=='sound'){this.state='sound';this.from=this.count}this.cand=0;this.till=this.count+F(2)}
  report(why){fetch('oops',{method:'POST',body:JSON.stringify(String(why).slice(0,300))}).catch(()=>{})}
  close(){this.closed=true;clearInterval(this.timer);this.reader?.cancel().catch(()=>{});this.stream?.getTracks().forEach(t=>t.stop());this.ctx?.close().catch(()=>{})}
  samples(x){
    const t=performance.now();if(t-this.heardAt>1800)this.renew();this.heardAt=t; // gat in het geluid (scherm uit): klok opnieuw zetten
    let top=0;for(const v of x)if(Math.abs(v)>top)top=Math.abs(v);
    this.loud+=.3*(Math.max(0,Math.min(1,1+Math.log10(top+1e-6)/2.5))-this.loud);
    this.zero=top<1e-5?this.zero+x.length/this.rate:0;
    const mute=top<1e-5?this.mute||this.mode>=3:false;
    if(mute!==!!this.mute){this.mute=mute;this.on.quiet(mute)}
    if(this.zero>2&&!this.moving&&!this.paused){         // helemaal geen signaal: volgende microfoonstand
      const t=this.stream.getAudioTracks()[0];
      if(this.mode<6)this.report(`stilte, stand ${this.mode%3}, ${this.reader?'direct':this.ctx?'motor':'opname'}, ${t.label}, muted ${t.muted}, ${navigator.userAgent}`);
      this.moving=true;this.mode++;this.source().catch(e=>this.report('stand '+this.mode+': '+e.name)).finally(()=>this.moving=false);
    }
    this.fp.push(x);
  }
  frame(f){
    this.queue.push(f.bits);this.count++;this.steady.add(this.fp.bands);
    if(this.zero>.3)return;                // digitale stilte is geen ruis
    if(this.count%8)return;
    const s=this.steady.over(.8);if(s===null)return;this.last={s:+s.toFixed(2),db:Math.round(f.level)};
    // een stilte in een gesprek is ook gelijkmatig, maar veel zachter dan ruis: dan langer wachten
    const next=s>.895&&!(this.count<this.till)?'noise':s<.85?'sound':this.state||'sound';
    if(next==='sound')this.programme=Math.max(f.level,this.programme-.05);
    if(next===this.state){this.cand=0;return}
    const drop=this.programme-f.level,need=next==='sound'?.15:drop<14?.25:drop<24?.6:2.5;
    this.cand+=8*HOP;
    if(this.cand>=need||!this.state){this.cand=0;this.state=next;this.from=this.count;this.on[next]()}
  }
  async ask(){
    if(this.asking||!this.queue.length)return;this.asking=true;
    const bits=this.queue.splice(0,Math.min(this.queue.length,380)),from=this.sent;this.sent+=bits.length;
    try{
      const r=await fetch('hear',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({id:this.id,from,want:this.want,ear:{...this.last,state:this.state},bits:b64(Int32Array.from(bits))}),signal:AbortSignal.timeout(5000)});
      if(!r.ok)throw new Error(r.status);
      const m=await r.json();if(this.closed)return;
      this.on.net(true,m);
      if(m.shared)this.on.shared();else if(m.id)this.on.heard(m);
    }catch{if(!this.closed)this.on.net(false)}
    finally{this.asking=false}
  }
}
