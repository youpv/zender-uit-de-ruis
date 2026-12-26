// Vingerafdruk van geluid, gedeeld door telefoon en server.
// Elke 16 ms één 32-bits getal: per band of de energie stijgt of daalt ten opzichte van
// de buurband en een moment eerder (Haitsma & Kalker). Volume en klankkleur vallen zo weg.
export const HOP=.016,SPAN=.256,BANDS=33,LO=300,HI=2600;

function fftPlan(n){
  const rev=new Uint32Array(n),cos=new Float32Array(n/2),sin=new Float32Array(n/2),bits=Math.log2(n);
  for(let i=0;i<n;i++){let r=0;for(let b=0;b<bits;b++)r|=(i>>b&1)<<(bits-1-b);rev[i]=r}
  for(let i=0;i<n/2;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=-Math.sin(2*Math.PI*i/n)}
  return(re,im)=>{
    for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
    for(let s=2;s<=n;s*=2){const h=s/2,k=n/s;
      for(let i=0;i<n;i+=s)for(let j=0;j<h;j++){
        const c=cos[j*k],d=sin[j*k],a=i+j,b=a+h,x=re[b]*c-im[b]*d,y=re[b]*d+im[b]*c;
        re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
      }}
  };
}

export class Fingerprint{
  // onFrame({bits,level,flat}): level in dB, flat 0 (toon) tot 1 (egale ruis)
  constructor(rate,onFrame){
    this.onFrame=onFrame;
    this.step=Math.max(1,Math.floor(rate/8000));this.rate=rate/this.step;
    this.size=Math.round(SPAN*this.rate);this.n=2**Math.ceil(Math.log2(this.size));
    this.fft=fftPlan(this.n);this.re=new Float32Array(this.n);this.im=new Float32Array(this.n);
    this.win=Float32Array.from({length:this.size},(_,i)=>.5-.5*Math.cos(2*Math.PI*(i+.5)/this.size));
    const hz=i=>LO*(HI/LO)**(i/BANDS),bin=f=>f*this.n/this.rate;
    this.edge=Float32Array.from({length:BANDS+1},(_,i)=>bin(hz(i)));
    if(this.step>1){                       // laagdoorlaat vóór het uitdunnen
      const taps=this.step*16+1,mid=(taps-1)/2,fc=3600/rate;let sum=0;
      this.fir=Float32Array.from({length:taps},(_,i)=>{const x=i-mid,w=.54-.46*Math.cos(2*Math.PI*i/(taps-1));
        const v=(x?Math.sin(2*Math.PI*fc*x)/(Math.PI*x):2*fc)*w;sum+=v;return v});
      for(let i=0;i<taps;i++)this.fir[i]/=sum;
      this.hist=new Float32Array(taps);this.hp=0;this.phase=0;
    }
    this.ring=new Float32Array(this.size);this.w=0;this.count=0;this.next=this.size;this.frames=0;
    this.prev=new Float32Array(BANDS);
  }
  push(x){
    if(this.step===1){for(let i=0;i<x.length;i++)this.put(x[i]);return}
    const T=this.fir.length;
    for(let i=0;i<x.length;i++){
      this.hist[this.hp]=x[i];this.hp=(this.hp+1)%T;
      if(++this.phase===this.step){this.phase=0;let s=0,p=this.hp;
        for(let k=0;k<T;k++){s+=this.hist[p]*this.fir[k];if(++p===T)p=0}
        this.put(s)}
    }
  }
  put(v){
    this.ring[this.w]=v;if(++this.w===this.size)this.w=0;
    if(++this.count>=this.next){this.frames++;this.next=this.size+Math.round(this.frames*HOP*this.rate);this.frame()}
  }
  frame(){
    const{re,im,size,n}=this;re.fill(0);im.fill(0);
    for(let i=0,p=this.w;i<size;i++){re[i]=this.ring[p]*this.win[i];if(++p===size)p=0}
    this.fft(re,im);
    const e=this.bands||(this.bands=new Float32Array(BANDS));let sum=0,logs=0;
    for(let b=0;b<BANDS;b++){
      const lo=Math.round(this.edge[b]),hi=Math.max(lo+1,Math.round(this.edge[b+1]));let s=0;
      for(let k=lo;k<hi;k++)s+=re[k]*re[k]+im[k]*im[k];
      s=s/(hi-lo)+1e-12;sum+=s;logs+=Math.log(s);e[b]=s*(hi-lo);
    }
    let bits=0;const p=this.prev;
    for(let b=0;b<BANDS-1;b++)if(e[b]-e[b+1]-(p[b]-p[b+1])>0)bits|=1<<b;
    p.set(e);
    this.onFrame({bits,level:10*Math.log10(sum/BANDS),flat:Math.exp(logs/BANDS)/(sum/BANDS)});
  }
}

export function ones(v){v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);return Math.imul(v+(v>>>4)&0x0f0f0f0f,0x01010101)>>>24}
