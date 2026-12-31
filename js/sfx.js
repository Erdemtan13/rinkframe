// Synthesized sound effects (WebAudio, no audio files) plus the play analysis
// that drives them: who touched the puck, and when things happen.
// Coordinates in the tracking frames are raw units; /12 is feet, the rink is
// 200x85 ft centred on (0,0), goal lines at x=+-89, boards at x=+-100, y=+-42.5.
const puckFt=f=>{const p=f?.onIce?.['1'];return p?.x!=null?{x:p.x/12-100,y:p.y/12-42.5}:null};
// Closest player to the puck in a frame, if within reach (raw units; 60 = 5 ft).
function puckHolder(f,reach=60){
  const p=f?.onIce?.['1'];if(p?.x==null)return null;
  let best=reach,who=null;
  for(const o of Object.values(f.onIce)){if(!o.playerId||o.x==null)continue;
    const d=Math.hypot(o.x-p.x,o.y-p.y);if(d<best){best=d;who=o}}
  return who;
}
// One pass over the frames: the involved players (puck touchers + shooter +
// both goalies, for the decluttered slow-mo) and the sound events.
function analyzePlay(F,goal,info,goalies){
  const involved=new Set(goalies||[]);
  if(goal?.playerId)involved.add(goal.playerId);
  const events=[],P=F.map(puckFt);
  const speed=j=>{const a=P[j-1],b=P[j];if(!a||!b)return 0;
    const dt=(F[j].timeStamp-F[j-1].timeStamp)/10;return dt>0?Math.hypot(b.x-a.x,b.y-a.y)/dt:0}; // ft/s
  let holderId=null,lastBoard=-99;
  for(let j=0;j<F.length;j++){
    const who=puckHolder(F[j]);
    if(who){
      involved.add(who.playerId);
      // A new player on the puck: pass received, steal, or first touch.
      if(holderId!==null&&who.playerId!==holderId&&j>2)
        events.push({frame:j,type:'touch',strength:Math.min(1,speed(j)/45+.25)});
      holderId=who.playerId;
    }
    // Boards/post: fast puck suddenly changes direction near the boards or goal frame.
    if(j>1&&P[j]&&P[j-1]&&P[j-2]&&j-lastBoard>8){
      const v1={x:P[j-1].x-P[j-2].x,y:P[j-1].y-P[j-2].y},v2={x:P[j].x-P[j-1].x,y:P[j].y-P[j-1].y};
      const m1=Math.hypot(v1.x,v1.y),m2=Math.hypot(v2.x,v2.y);
      if(m1>2.2&&m2>.4){ // was moving at >~22 ft/s (frames are ~0.1 s)
        const cos=(v1.x*v2.x+v1.y*v2.y)/(m1*m2),p=P[j-1];
        const nearPost=Math.abs(Math.abs(p.x)-89)<3.5&&Math.abs(p.y)<5.5;
        const nearBoards=Math.abs(p.x)>93||Math.abs(p.y)>38.5;
        if(cos<.35&&(nearPost||nearBoards)){
          events.push({frame:j,type:nearPost?'post':'board',strength:Math.min(1,m1/6)});
          lastBoard=j;
        }
      }
    }
  }
  if(info?.r!=null)events.push({frame:info.r,type:'shot',strength:1});
  if(info?.c!=null)events.push({frame:info.c,type:goal?.save?'save':'goal',strength:1});
  // One event per frame at most; the big ones win over a touch on the same frame.
  const rank={goal:5,save:5,shot:4,post:3,board:2,touch:1},byFrame=new Map();
  for(const e of events){const old=byFrame.get(e.frame);if(!old||rank[e.type]>rank[old.type])byFrame.set(e.frame,e)}
  return{involved,events:[...byFrame.values()].sort((a,b)=>a.frame-b.frame)};
}

function createSfx(){
  let ctx=null,master=null,noiseBuf=null,enabled=true,events=[],last=0,voices=0;
  try{enabled=localStorage.getItem('sfx')!=='0'}catch{}
  function unlock(){
    if(typeof window==='undefined')return;
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    if(!ctx){
      ctx=new AC();
      const comp=ctx.createDynamicsCompressor();
      master=ctx.createGain();master.gain.value=.5;
      master.connect(comp);comp.connect(ctx.destination);
      noiseBuf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    }
    if(ctx.state==='suspended')ctx.resume();
  }
  // One enveloped noise burst through a filter.
  function burst({dur=.08,type='bandpass',freq=1800,q=1,gain=.3,slideTo}){
    const src=ctx.createBufferSource();src.buffer=noiseBuf;src.loop=true;
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
    const g=ctx.createGain(),now=ctx.currentTime;
    g.gain.setValueAtTime(gain,now);g.gain.exponentialRampToValueAtTime(.001,now+dur);
    if(slideTo)f.frequency.exponentialRampToValueAtTime(slideTo,now+dur);
    src.connect(f);f.connect(g);g.connect(master);src.start(now);src.stop(now+dur+.02);
  }
  // One enveloped oscillator tone.
  function tone({dur=.15,type='sine',freq=200,slideTo,gain=.25,delay=0}){
    const o=ctx.createOscillator();o.type=type;o.frequency.value=freq;
    const g=ctx.createGain(),now=ctx.currentTime+delay;
    g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(gain,now+.012);
    g.gain.exponentialRampToValueAtTime(.001,now+dur);
    if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,now+dur);
    o.connect(g);g.connect(master);o.start(now);o.stop(now+dur+.02);
  }
  function play(type,strength=1,slow=false){
    if(!enabled||!ctx||ctx.state!=='running'||voices>=6)return;
    voices++;setTimeout(()=>voices--,type==='goal'?1600:350);
    const k=(slow?.75:1)*strength; // slow-mo: a bit softer and lower
    const pitch=slow?.72:1;
    if(type==='touch'){ // stick on puck: short crack + wooden thock
      burst({dur:.05,freq:2600*pitch,q:.8,gain:.22*k});
      tone({dur:.07,type:'triangle',freq:210*pitch,slideTo:110*pitch,gain:.16*k});
    }else if(type==='shot'){ // the big crack
      burst({dur:.09,type:'highpass',freq:1200*pitch,gain:.5*k});
      burst({dur:.14,freq:700*pitch,q:.6,gain:.4*k});
      tone({dur:.16,type:'triangle',freq:160*pitch,slideTo:70*pitch,gain:.35*k});
    }else if(type==='board'){ // puck into the boards: hollow boom
      burst({dur:.22,type:'lowpass',freq:420*pitch,gain:.55*k});
      tone({dur:.25,freq:95*pitch,slideTo:55*pitch,gain:.4*k});
    }else if(type==='post'){ // metallic ping
      tone({dur:.7,type:'square',freq:1244*pitch,gain:.07*k});
      tone({dur:.5,type:'sine',freq:1866*pitch,gain:.1*k});
      burst({dur:.04,type:'highpass',freq:3000,gain:.15*k});
    }else if(type==='save'){ // thud into the goalie
      burst({dur:.16,type:'lowpass',freq:500*pitch,gain:.5*k});
      tone({dur:.2,freq:90*pitch,slideTo:48*pitch,gain:.45*k});
    }else if(type==='goal'){ // horn chord + crowd swell
      for(const f of [233,294,349,466])tone({dur:1.4,type:'sawtooth',freq:f,slideTo:f*.985,gain:.11});
      const src=ctx.createBufferSource();src.buffer=noiseBuf;src.loop=true;
      const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=.35;f.frequency.value=700;
      const g=ctx.createGain(),now=ctx.currentTime;
      g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(.22,now+.35);
      g.gain.exponentialRampToValueAtTime(.001,now+2.2);
      f.frequency.exponentialRampToValueAtTime(1200,now+.5);
      src.connect(f);f.connect(g);g.connect(master);src.start(now);src.stop(now+2.3);
    }
  }
  return{
    unlock,
    get enabled(){return enabled},
    setEnabled(on){enabled=on;try{localStorage.setItem('sfx',on?'1':'0')}catch{}if(on)unlock()},
    setEvents(list){events=list||[]},
    // Jump the playhead without firing anything (scrub, slow-mo start, new play).
    reset(frame){last=frame},
    // Fire events the playhead just crossed moving forward. Scrubbing back
    // re-arms them; a big forward jump skips them instead of machine-gunning.
    update(frame,slow=false){
      if(frame<last){last=frame;return}
      if(frame-last>30){last=frame;return}
      const due=events.filter(e=>e.frame>last&&e.frame<=frame);
      const rank={goal:5,save:5,shot:4,post:3,board:2,touch:1};
      due.sort((a,b)=>rank[b.type]-rank[a.type]).slice(0,3)
        .sort((a,b)=>a.frame-b.frame).forEach(e=>play(e.type,e.strength,slow));
      last=frame;
    },
    play, // exposed for testing
  };
}
if(typeof module!=='undefined')module.exports={analyzePlay,puckHolder,createSfx};
