// Geeft het microfoongeluid in blokjes door aan de pagina.
registerProcessor('tap',class extends AudioWorkletProcessor{
  constructor(){super();this.buf=new Float32Array(1024);this.n=0}
  process([input]){
    const x=input[0];
    if(x)for(let i=0;i<x.length;i++){this.buf[this.n++]=x[i];if(this.n===1024){this.port.postMessage(this.buf.slice());this.n=0}}
    return true;
  }
});
