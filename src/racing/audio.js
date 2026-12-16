export function createAudio() {
  let ctx, master, engine, engineGain, noise, noiseGain, filter, buffer;
  let muted=false;
  function unlock() {
    try {
      if(!ctx) {
        ctx=new AudioContext();
        master=ctx.createGain(); master.gain.value=muted?0:.37; master.connect(ctx.destination);
        engine=ctx.createOscillator(); engine.type='triangle'; engine.frequency.value=42;
        engineGain=ctx.createGain(); engineGain.gain.value=0; engine.connect(engineGain).connect(master); engine.start();
        buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const data=buffer.getChannelData(0); for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
        noise=ctx.createBufferSource(); noise.buffer=buffer; noise.loop=true;
        filter=ctx.createBiquadFilter(); filter.type='bandpass'; filter.frequency.value=650;
        noiseGain=ctx.createGain(); noiseGain.gain.value=0;
        noise.connect(filter).connect(noiseGain).connect(master); noise.start();
      }
      if(ctx.state==='suspended') void ctx.resume().catch(()=>{});
    } catch { /* Racing is still available without audio. */ }
  }
  function tone(f,start,len,volume,end=f,type='triangle') {
    const source=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime+start;
    source.type=type; source.frequency.setValueAtTime(f,t); source.frequency.exponentialRampToValueAtTime(end,t+len);
    gain.gain.setValueAtTime(.001,t); gain.gain.linearRampToValueAtTime(volume,t+.018); gain.gain.exponentialRampToValueAtTime(.001,t+len);
    source.connect(gain).connect(master); source.start(t); source.stop(t+len+.02);
  }
  return {
    unlock,
    mute(next){muted=next; if(master)master.gain.setTargetAtTime(next?0:.37,ctx.currentTime,.035);},
    event(name){
      if(!master || ctx.state!=='running') return;
      if(name==='count') tone(405,0,.14,.30);
      if(name==='go') {tone(640,0,.21,.29,790);tone(960,.07,.28,.18);}
      if(name==='boost') {tone(160,0,.39,.23,715,'sawtooth');tone(311,0,.59,.15,949);}
      if(name==='hit') {tone(119,0,.22,.31,30,'square');tone(239,0,.12,.16,42);}
      if(name==='land') tone(89,0,.15,.20,32);
      if(name==='finish') [523,659,784,1047].forEach((f,i)=>tone(f,i*.10,.35,.21));
    },
    update(speed,drift,boost,active){
      if(!noiseGain || ctx.state!=='running')return;
      const t=ctx.currentTime;
      engine.frequency.setTargetAtTime(43+speed*2.6+(boost?29:0),t,.046);
      engineGain.gain.setTargetAtTime(active?.067+speed*.0013:0,t,.07);
      filter.frequency.setTargetAtTime(boost?1120:drift?710:480,t,.10);
      noiseGain.gain.setTargetAtTime(active?(drift?.16:boost?.105:speed*.00036):0,t,.06);
    },
    dispose(){ if(ctx)void ctx.close().catch(()=>{}); },
  };
}
