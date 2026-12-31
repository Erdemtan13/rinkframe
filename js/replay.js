// Plays one match's clips: live, then a sweep into a slow-motion replay, and back.
(async()=>{
  const id=+new URLSearchParams(location.search).get('m')||1;
  let match,names={};
  try{match=await load(`data/match${id}.json`);names=await load('data/names.json').catch(()=>({}))}catch(e){$('#title').textContent=help(e);return}
  if(!window.THREE){$('#title').textContent='three.js didn’t load. Check your connection and reload.';return}
  const info=Object.fromEntries(match.players.map(p=>[p.id,p]));
  // Real names aren't in the data. Add them to data/names.json to fill the Names toggle.
  const fullName=p=>names[`match${id}`]?.[p]||null,shortName=p=>{const n=fullName(p);if(!n)return `Player ${info[p].num}`;const [first,...rest]=n.trim().split(/\s+/);return rest.length?`${first[0]}. ${rest.join(' ')}`:first};
  const S3=createScene($('#view')),meshes={};
  for(const p of match.players)(meshes[p.id]=S3.player(p.team,p.keeper)).visible=false;
  $('#title').innerHTML=`${logoTag('home',44)} Home ${match.score.home} – ${match.score.away} Away ${logoTag('away',44)}`;
  const flat=createFlat($('#flat'),()=>draw());
  let clip=null,F=[],motion={},holder=[],slow=false,t=0,playing=false,last=0,raf,sel=null,mode=null,flatOn=store('flat')==='1',timers=[];

  // Unpack a clip and work out speeds, distance run and who has the ball.
  function prepare(c){
    F=c.f.map(row=>{const at=i=>row[i]==null?null:[row[i]/100,row[i+1]/100],p={};c.ids.forEach((q,j)=>{const v=at(2+j*2);if(v)p[q]=v});return{ball:at(0),p}});
    motion={};for(const q of [...c.ids,'ball']){let dist=0,prev=null;motion[q]=F.map(f=>{const v=q==='ball'?f.ball:f.p[q],d=v&&prev?Math.hypot(v[0]-prev[0],v[1]-prev[1]):0;prev=v;dist+=d;return{d,dist}});
      motion[q].forEach((m,i,a)=>{let sum=0,n=0;for(let j=Math.max(1,i-3);j<=Math.min(a.length-1,i+3);j++){sum+=a[j].d;n++}m.speed=n?sum/n/c.dt:0})}
    let team=null;holder=F.map(f=>{if(f.ball){let best=2;for(const [q,v] of Object.entries(f.p)){const d=Math.hypot(v[0]-f.ball[0],v[1]-f.ball[1]);if(d<best){best=d;team=info[q].team}}}return team});
  }
  const lerp=(a,b,u)=>a&&b?[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]:a;
  const ballColor=j=>COLORS[holder[j]]||'#ffffff';
  // Second-last defender, or the ball if it is nearer the goal; never inside the attackers' own half.
  function offsideX(now,j){
    const team=holder[j];if(!team||!now.ball)return null;
    // The defending keeper's end gives the direction of attack.
    const keeper=Object.entries(now.p).find(([q])=>info[q].keeper&&info[q].team!==team);if(!keeper)return null;
    const dir=Math.sign(keeper[1][0])||1,xs=Object.entries(now.p).filter(([q])=>info[q].team!==team).map(([,v])=>v[0]*dir).sort((a,b)=>b-a);
    return xs.length<2?null:dir*Math.max(0,xs[1],now.ball[0]*dir);
  }
  function trailPoints(q,i,now,N){
    const pts=[];for(let n=0;n<N;n++){const j=i-n;if(j<0)break;const v=n===0?now:q==='ball'?F[j].ball:F[j].p[q];if(!v)break;pts.push([v[0],v[1],motion[q][j].speed,q==='ball'?ballColor(j):COLORS[info[q].team]])}return pts;
  }
  const released=()=>t>=clip.r;
  const shooterMesh=()=>meshes[clip.shooter];
  const followed=()=>sel||clip.shooter;
  function aim(){
    if(slow){if(!released()&&shooterMesh().visible)S3.follow(shooterMesh(),9,38);else if(S3.ball.visible)S3.follow(S3.ball,5,34)}
    else if(mode==='ball')S3.follow(S3.ball,5);else if(mode==='player'){if(meshes[followed()].visible)S3.follow(meshes[followed()],9)}
    else if(aim.was)S3.view(0,.65,190);
    aim.was=slow||!!mode;
    document.querySelectorAll('[data-follow]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.follow===mode));
  }
  S3.onframe=()=>{
    const svg=$('#links'),box=svg.getBoundingClientRect();let out='';
    const link=(card,object,y)=>{if(card.hidden||!object.visible)return;const c=card.getBoundingClientRect(),to=S3.project(object,y),x0=Math.max(c.left-box.left,Math.min(to.x,c.right-box.left)),y0=Math.max(c.top-box.top,Math.min(to.y,c.bottom-box.top));
      const a=Math.atan2(to.y-y0,to.x-x0),len=Math.hypot(to.x-x0,to.y-y0),gap=to.off?0:14;if(len<30)return;const x=to.x-Math.cos(a)*gap,yy=to.y-Math.sin(a)*gap;
      out+=`<path d="M${x0} ${y0}L${x} ${yy}" stroke="#b6f23a" stroke-width="3" fill="none"/><path transform="translate(${x} ${yy}) rotate(${a*180/Math.PI})" d="M4 0L-13 -9L-13 9Z" fill="#b6f23a"/><circle cx="${x0}" cy="${y0}" r="4" fill="#b6f23a"/>`};
    if(slow&&!flatOn&&clip){link($('#who'),shooterMesh(),4);if(released())link($('#shot'),S3.ball,1)}
    if(svg.innerHTML!==out)svg.innerHTML=out;
  };

  function draw(){
    if(!clip)return;
    const i=Math.min(F.length-1,t|0),u=$('#sm').checked?t-i:0,f=F[i],g=F[i+1]||f,named=$('#names').checked,trails=$('#tr').checked;
    const now={p:{},ball:lerp(f.ball,g.ball,u)};for(const [q,v] of Object.entries(f.p))now.p[q]=lerp(v,g.p[q]||v,u);
    S3.ball.visible=!!now.ball;
    if(now.ball){const b=S3.ball.position,x=now.ball[0]*S,z=now.ball[1]*S,dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);if(d&&d<8)S3.ball.rotateOnWorldAxis(new THREE.Vector3(dz/d,0,-dx/d),d/1.05);b.set(x,1.05,z)}
    S3.hideTrails();
    for(const [q,m] of Object.entries(meshes)){
      const v=now.p[q];m.visible=!!v;if(!v)continue;
      const dx=v[0]*S-m.position.x,dz=v[1]*S-m.position.z,d=Math.hypot(dx,dz);m.position.set(v[0]*S,0,v[1]*S);
      const mo=motion[q][i],p=info[q],args={phase:mo.dist*2.1,stride:Math.min(1,mo.speed/6)};
      if(d>.05&&d<8)m.rotation.y=Math.atan2(dx,dz);
      if(q===clip.shooter)args.kick=t-clip.r;
      for(const [s,,from] of clip.passes)if(from===q&&Math.abs(t-s)<8)args.kick=t-s;
      if(p.keeper&&now.ball){const bx=now.ball[0]*S-m.position.x,bz=now.ball[1]*S-m.position.z;
        if(Math.hypot(bx,bz)<50)m.rotation.y=Math.atan2(bx,bz);
        if(q===clip.keeper){const k=t-clip.c;args.dive=Math.max(0,Math.min(1,k<0?(k+7)/6:1-(k-8)/8));
          // Dive towards where the ball ends up, decided once per clip.
          const end=F[clip.c].ball;if(end){const ex=end[0]*S-m.position.x,ez=end[1]*S-m.position.z;args.side=(Math.cos(m.rotation.y)*ex-Math.sin(m.rotation.y)*ez)<0?-1:1}}}
      m.userData.pose(args);m.userData.setLabel(named?shortName(q):p.num);m.userData.ring.visible=q===sel;
      if(trails)S3.trail(q,trailPoints(q,i,v,14),14,9);
    }
    if(trails&&now.ball)S3.trail('ball',trailPoints('ball',i,now.ball,30),30,28);
    for(const side of [-1,1])S3.nets[side](clip.type==='goal'&&side===clip.dir?t-clip.c:-1);
    const off=$('#offside').checked?offsideX(now,i):null;S3.offside.visible=off!=null;if(off!=null)S3.offside.position.x=off*S;
    const passes=$('#passes').checked?clip.passes.filter(([s])=>s<=t&&s>t-45).map(([s,e])=>F[s].ball&&F[Math.min(e,F.length-1)].ball&&[...F[s].ball,...F[Math.min(e,F.length-1)].ball]).filter(Boolean):[];
    S3.showPasses(passes);
    if(flatOn){const list=Object.entries(now.p).map(([q,v])=>({id:q,team:info[q].team,keeper:info[q].keeper,x:v[0],z:v[1],mark:q===(sel||clip.shooter),label:named?shortName(q):info[q].num}));
      flat.draw($('#theme').value,{players:list,ball:now.ball,passes,offside:off,trails:trails?[...list.map(p=>trailPoints(p.id,i,[p.x,p.z],14)),...(now.ball?[trailPoints('ball',i,now.ball,30)]:[])]:[]})}
    aim();score();cards();
    $('#seek').value=i;const left=(i-clip.r)*clip.dt;$('#clock').textContent=`${left>=0?'+':'−'}${Math.abs(left).toFixed(1)}s`;
    const who=sel||(mode==='player'?clip.shooter:null);
    $('#stats').textContent=who&&now.p[who]?`${fullName(who)||shortName(who)} (${TEAM[info[who].team]}): ${(motion[who][i].speed*3.6).toFixed(1)} km/h now`:'Click a player to see their speed.';
  }
  const put=(el,html)=>{if(el.dataset.h!==html){el.dataset.h=html;el.innerHTML=html}};
  function score(){
    const counted=clip.type==='goal'&&!slow&&t<clip.c,v=team=>clip.score[team==='home'?0:1]-(counted&&team===clip.team?1:0);
    $('#bug').hidden=false;put($('#bug'),`<span>${logoTag('home',34)}Home ${v('home')}</span><span>${logoTag('away',34)}Away ${v('away')}</span><small>${clip.minute}'</small>`);
  }
  function cards(){
    $('#ov').hidden=$('#replaybug').hidden=!slow;if(!slow)return;
    const c=clip,p=info[c.shooter],a=F[c.r].ball,b=F[c.c].ball;
    put($('#who'),`${logoTag(c.team,64)}<div><b>${esc(fullName(c.shooter)||shortName(c.shooter))}</b><br>${TEAM[c.team]} #${p.num}<br>${c.type==='goal'?'Goal':'Shot, saved'}, ${c.minute}'</div>`);
    $('#shot').hidden=!released();if(!a||!b)return;
    const speed=Math.hypot(b[0]-a[0],b[1]-a[1])/Math.max(c.dt,(c.c-c.r)*c.dt)*3.6,out=Math.hypot(52.5*c.dir-a[0],a[1]);
    put($('#shot'),`<b>${c.type==='goal'?'GOAL':'SAVE'}</b><br>${c.type==='save'?`by ${esc(shortName(c.keeper))}<br>`:''}<b>${speed.toFixed(0)} km/h</b> average<br>${out.toFixed(1)} m from goal`);
  }

  function cancelWipe(){timers.forEach(clearTimeout);timers=[];const w=$('#wipe');w.hidden=true;w.firstElementChild.getAnimations().forEach(a=>a.cancel())}
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function wipe(cut){
    cancelWipe();const w=$('#wipe'),at=x=>`translateX(${x}%) skewX(-12deg)`;w.hidden=false;$('#wipeteam').src=`crest-${clip.team}.svg`;
    w.firstElementChild.animate(still?[{opacity:0,transform:at(0)},{opacity:1,transform:at(0),offset:.4},{opacity:0,transform:at(0)}]:[{transform:at(-130)},{transform:at(0),offset:.38},{transform:at(0),offset:.62},{transform:at(130)}],{duration:1100,easing:'ease-in-out'});
    timers=[setTimeout(()=>{cut();S3.snap()},500),setTimeout(()=>w.hidden=true,1100)];
  }
  function toggle(on){playing=on;$('#pp').textContent=on?'Pause':'Play';cancelAnimationFrame(raf);if(on){if(t>=F.length-1)t=0;last=performance.now();raf=requestAnimationFrame(tick)}}
  function tick(now){if(!playing)return;t+=Math.max(0,now-last)/1000/clip.dt*(slow?.25:+$('#rate').value);last=now;
    const stop=slow?Math.min(F.length-1,clip.c+22):F.length-1,end=t>=stop;if(end){t=stop;toggle(false)}draw();
    if(!end)raf=requestAnimationFrame(tick);else timers=[setTimeout(()=>slow?wipe(()=>{slow=false;t=F.length-1;draw()}):replay(),700)]}
  const begin=isSlow=>{slow=isSlow;t=isSlow?Math.max(0,clip.r-28):Math.max(0,clip.r-90);draw();toggle(true)};
  const replay=()=>{toggle(false);wipe(()=>begin(true))},live=()=>{toggle(false);wipe(()=>begin(false))};
  function open(n){
    toggle(false);cancelWipe();clip=match.clips[n];slow=false;sel=null;prepare(clip);t=Math.max(0,clip.r-90);$('#seek').max=F.length-1;
    $('#now').textContent=`${TEAM[clip.team]} ${clip.type==='goal'?'goal':'shot, saved'}: ${shortName(clip.shooter)}, ${clip.minute}'`;
    document.querySelectorAll('#evs button').forEach(b=>b.classList.toggle('on',+b.dataset.n===n));draw();wipe(()=>begin(false));
  }

  $('#evs').innerHTML=match.clips.map((c,n)=>`<li data-k="${c.type}"><button data-n="${n}">${logoTag(c.team,34)}<span>${c.minute}' ${esc(shortName(c.shooter))}</span>${c.type==='save'?'<em>Save</em>':`<b>${c.score[0]} – ${c.score[1]}</b>`}</button></li>`).join('');
  createInfo({match,fullName,shortName,opening:()=>{cancelWipe();toggle(false)}});
  $('#theme').innerHTML=Object.entries(THEMES).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('');$('#theme').value=store('theme')||'normal';
  $('#names').checked=store('names')==='1';
  function dimension(){$('#flat').hidden=$('#theme').hidden=!flatOn;$('#dim').textContent=flatOn?'3D mode':'2D mode';$('#dim').setAttribute('aria-pressed',flatOn);document.querySelectorAll('[data-cam],[data-follow]').forEach(b=>b.disabled=flatOn);draw()}
  $('#dim').onclick=()=>{flatOn=!flatOn;store('flat',flatOn?'1':'0');dimension()};
  $('#theme').onchange=()=>{store('theme',$('#theme').value);draw()};
  $('#names').onchange=()=>{store('names',$('#names').checked?'1':'0');draw()};
  for(const c of ['#tr','#sm','#offside','#passes'])$(c).onchange=draw;
  $('#pp').onclick=()=>{cancelWipe();toggle(!playing)};$('#seek').oninput=e=>{cancelWipe();toggle(false);t=+e.target.value;draw()};
  $('#slow').onclick=replay;$('#live').onclick=live;
  $('#view').onclick=e=>{const k=Object.keys(meshes),n=S3.hit(e,k.map(q=>meshes[q]));if(n<0&&mode)return;sel=k[n]||null;draw()};
  $('#flat').onclick=e=>{sel=flat.hit(e);draw()};
  addEventListener('resize',draw);
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.n)open(+b.dataset.n);
    else if(b.dataset.show){document.querySelectorAll('[data-show]').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('#evs li').forEach(li=>li.hidden=b.dataset.show!=='all'&&li.dataset.k!==b.dataset.show)}
    else if(b.dataset.follow){mode=mode===b.dataset.follow?null:b.dataset.follow;slow=false;draw()}
    else if(b.dataset.cam){mode=null;slow=false;aim.was=false;S3.view(...b.dataset.cam.split(',').map(Number));draw()}});
  dimension();open(Math.max(0,match.clips.findIndex(c=>c.type==='goal')));
})();
