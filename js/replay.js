const gameId=new URLSearchParams(location.search).get('g');
async function start(){
  if(!/^\d{10}$/.test(gameId)){location.replace('index.html');return}
  if(!window.THREE){$('#title').textContent=t('replay.no3d');return}
  const G=await api(`api/gamecenter/${gameId}/landing`),home=G.homeTeam.abbrev,away=G.awayTeam.abbrev;
  $('#title').textContent=t('replay.titleLine',{away,home,date:G.gameDate,awayScore:G.awayTeam.score??0,homeScore:G.homeTeam.score??0});
  const goals=(G.summary?.scoring||[]).flatMap(p=>p.goals.map(g=>({...g,period:p.periodDescriptor.number}))).filter(g=>g.pptReplayUrl);
  const pbp=await api(`api/gamecenter/${gameId}/play-by-play`).catch(()=>({})),roster=pbp.rosterSpots||[];
  const spot=Object.fromEntries(roster.map(p=>[p.playerId,p])),saves=saveList(pbp,G);
  const goalies=new Set(roster.filter(p=>p.positionCode==='G').map(p=>p.playerId));
  const S=createScene($('#view'),home,COLORS[home]||'#888'),players={},trails=createTrails(S.scene);
  $('#title').innerHTML=`${logoTag(away,44)}${esc(t('replay.titleLine',{away,home,date:G.gameDate,awayScore:G.awayTeam.score??0,homeScore:G.homeTeam.score??0}))}${logoTag(home,44)}`;
  let F=[],motion={},holder=[],slow=false,info=null,goal,clockT=0,playing=false,last,sel=null,mode=null,shotEnd=0,involved=new Set();
  const sfx=createSfx();
  // Slow-mo shows only puck touchers + both goalies; full speed shows everyone.
  const shownPlayer=id=>!slow||involved.has(id);
  // Follow player: whoever was clicked, else the goal scorer, else whoever is nearest the puck.
  const scorer=()=>{const s=players[goal?.playerId];return s?.mesh.visible?s:null};
  const followed=()=>sel||scorer()||Object.values(players).filter(p=>p.mesh.visible).sort((a,b)=>a.mesh.position.distanceTo(S.ball.position)-b.mesh.position.distanceTo(S.ball.position))[0];
  const released=()=>info?.r!=null&&clockT>=info.r;
  // In the slow-mo replay the camera is on the scorer until the shot leaves the stick, then on the puck.
  function aim(){
    if(slow){const p=scorer();if(p&&!released())S.follow(p.mesh,12,37);else if(S.ball.visible)S.follow(S.ball,6,34)}
    else if(mode==='puck')S.follow(S.ball,6);else if(mode==='player'){const p=followed();if(p)S.follow(p.mesh,12)}
    else if(aim.was)S.view(0,.65,165);
    aim.was=slow||!!mode;
    document.querySelectorAll('[data-follow]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.follow===mode));
  }
  // Leader lines from each replay card to the player or puck it describes.
  S.onframe=()=>{
    const svg=$('#links'),box=svg.getBoundingClientRect(),p=scorer();let out='';
    const link=(card,object,y)=>{if(card.hidden||!object?.visible)return;const c=card.getBoundingClientRect(),to=S.project(object,y);
      const x0=Math.max(c.left-box.left,Math.min(to.x,c.right-box.left)),y0=Math.max(c.top-box.top,Math.min(to.y,c.bottom-box.top));
      const a=Math.atan2(to.y-y0,to.x-x0),len=Math.hypot(to.x-x0,to.y-y0),gap=to.off?0:14;if(len<30)return;
      const x=to.x-Math.cos(a)*gap,yy=to.y-Math.sin(a)*gap;
      out+=`<path d="M${x0} ${y0}L${x} ${yy}" stroke="#ffb238" stroke-width="3" fill="none"/><path transform="translate(${x} ${yy}) rotate(${a*180/Math.PI})" d="M4 0L-13 -9L-13 9Z" fill="#ffb238"/><circle cx="${x0}" cy="${y0}" r="4" fill="#ffb238"/>`};
    if(slow&&!flatOn){link($('#who'),p?.mesh,3.5);if(released())link($('#shot'),S.ball,.8)}
    if(svg.innerHTML!==out)svg.innerHTML=out;
  };
  // Distance covered and speed for every player at every frame, to drive the hand swing.
  function measure(){
    const m={};F.forEach((f,j)=>{for(const o of Object.values(f.onIce)){if(!o.playerId||o.x==null)continue;const a=m[o.playerId]||=[],p=a.last,dt=p?(f.timeStamp-p.ts)/10:0,d=p&&j-p.j===1?Math.hypot(o.x-p.x,o.y-p.y)/12:0;
      a[j]={dist:(p?a[p.j].dist:0)+d,speed:dt>0&&d?d/dt:0};a.last={j,x:o.x,y:o.y,ts:f.timeStamp}}});return m}
  // Who has the puck in each frame: the closest player within reach. A loose puck keeps the last one.
  function possession(){let team=null;return F.map(f=>{const p=f.onIce['1'];if(p?.x!=null){let best=60;for(const o of Object.values(f.onIce)){if(!o.playerId||o.x==null)continue;const d=Math.hypot(o.x-p.x,o.y-p.y);if(d<best){best=d;team=o.teamAbbrev}}}return team})}
  const puckColor=j=>COLORS[holder[j]]||'#ff8a00';
  function pose(p){
    const a=motion[p.id],i=clockT|0,u=clockT-i,now=a?.[i],next=a?.[i+1]||now;let speed=0,n=0;for(let j=i-2;j<=i+2;j++)if(a?.[j]){speed+=a[j].speed;n++}
    const args={phase:now?(now.dist+(next.dist-now.dist)*u)*.9:0,swing:Math.min(1,(n?speed/n:0)/22)};
    if(p.id===goal.playerId&&info?.r!=null)args.shot=clockT-info.r;
    // The goalie in the path of the shot reaches, leans and jumps at the puck.
    if(goalies.has(p.id)){const g=p.mesh.position,b=S.ball.position,dx=b.x-g.x,dz=b.z-g.z,d=Math.hypot(dx,dz);
      if(S.ball.visible&&d<45){p.mesh.rotation.y=Math.atan2(dx,dz);
        if(info&&d<25){const k=clockT-info.c;args.save=Math.max(0,Math.min(1,k<0?(k+6)/5:1-(k-4)/6));
          p.side=p.side&&args.save>.3?p.side:(Math.cos(p.mesh.rotation.y)*dx-Math.sin(p.mesh.rotation.y)*dz)<0?-1:1;args.side=p.side}}}
    p.mesh.userData.pose(args);
  }
  let flatOn=false;
  const flat=createFlat($('#flat'),()=>draw());
  function drawFlat(){
    if(!flatOn||!F.length)return;
    const i=clockT|0,marked=(sel||scorer())?.id,list=Object.values(players).filter(p=>p.mesh.visible).map(p=>{const who=spot[p.id];return{id:p.id,team:p.team,x:p.mesh.position.x,z:p.mesh.position.z,mark:p.id===marked,label:$('#names').checked&&who?`${who.firstName.default[0]}. ${who.lastName.default}`:p.n}});
    const lines=[];if($('#tr').checked)for(const [key,o] of Object.entries(F[i].onIce)){if(o.playerId&&!shownPlayer(o.playerId))continue;const points=[],from=Math.max(0,i-(o.playerId?16:40));let prev;
      for(let j=from;j<=i;j++){const q=F[j].onIce[key];if(q?.x==null){points.length=0;prev=null;continue}const x=q.x/12-100,z=q.y/12-42.5;points.push([x,z,.8+2.4*Math.min(1,prev?Math.hypot(x-prev[0],z-prev[1])*10/70:0)]);prev=[x,z]}
      lines.push({points,color:o.playerId?COLORS[o.teamAbbrev]||'#888':n=>puckColor(i-points.length+1+n)})}
    flat.draw($('#theme').value,list,S.ball.visible?S.ball.position:null,lines);
  }
  function draw(){
    if(!F.length)return;
    clockT=Math.max(0,Math.min(clockT,F.length-1));const i=clockT|0,a=F[i].onIce,b=F[i+1]?.onIce,k=$('#sm').checked?clockT-i:0;
    const pos=(o,n)=>{const x=o.x+((n?.x??o.x)-o.x)*k,y=o.y+((n?.y??o.y)-o.y)*k;return[x/12-100,y/12-42.5]};
    Object.values(players).forEach(p=>p.mesh.visible=false);S.ball.visible=false;
    for(const [key,o] of Object.entries(a)){
      if(o.x==null)continue;const [x,z]=pos(o,b?.[key]);
      if(!o.playerId){S.ball.visible=true;S.ball.position.set(x,.5,z);continue}
      const p=players[o.playerId]||={mesh:S.player(o.teamAbbrev,COLORS[o.teamAbbrev]||'#888',o.sweaterNumber,goalies.has(o.playerId)),team:o.teamAbbrev,n:o.sweaterNumber,id:o.playerId};
      const who=spot[o.playerId];p.mesh.userData.setLabel($('#names').checked&&who?`${who.firstName.default[0]}. ${who.lastName.default}`:o.sweaterNumber);
      p.mesh.visible=shownPlayer(o.playerId);const dx=x-p.mesh.position.x,dz=z-p.mesh.position.z;if(Math.hypot(dx,dz)>.2)p.mesh.rotation.y=Math.atan2(dx,dz);
      p.mesh.position.set(x,0,z);p.mesh.userData.ring.visible=sel===p;
    }
    Object.values(players).forEach(p=>p.mesh.visible&&pose(p));
    for(const side of [-1,1])S.ripple(side,!goal.save&&info&&info.side===side?clockT-info.c:-1);
    trails.draw(F,clockT,$('#tr').checked,$('#sm').checked,(o,j)=>o.playerId?COLORS[o.teamAbbrev]||'#888':puckColor(j),o=>!o.playerId||shownPlayer(o.playerId));aim();score();overlay();
    S.board(away,home,`${goal.awayScore} - ${goal.homeScore}`,t('replay.periodTime',{period:goal.period,time:goal.timeInPeriod}));
    drawFlat();$('#seek').value=i;$('#clock').textContent=t('replay.clock',{seconds:((F[i].timeStamp-F[0].timeStamp)/10).toFixed(1)});
    let text=t('stats.clickPlayer');const stat=mode==='player'?followed():(sel&&shownPlayer(sel.id)?sel:slow?scorer():sel);
    if(stat){let d=0,v=0,prev;for(let j=0;j<=i;j++){const o=Object.values(F[j].onIce).find(o=>o.playerId===stat.id);if(o&&prev){const step=Math.hypot(o.x-prev.x,o.y-prev.y)/12,dt=(F[j].timeStamp-prev.ts)/10;d+=step;v=dt?step/dt:0}else v=0;prev=o&&{x:o.x,y:o.y,ts:F[j].timeStamp}}
      text=t('stats.player',{team:stat.team,number:stat.n,speed:(v*1.097).toFixed(1),distance:(d*.3048).toFixed(0)})}
    $('#stats').textContent=text;
  }
  function score(){
    const scored=goal.save||slow||(info?clockT>=info.c:clockT>=F.length-1),mine=goal.teamAbbrev.default;
    const n=(team,v)=>`<span>${logoTag(team,34)}${esc(team)} ${(v??0)-(!scored&&team===mine?1:0)}</span>`,el=$('#bug');
    const html=n(away,goal.awayScore)+n(home,goal.homeScore)+`<small>${esc(t('replay.periodTime',{period:goal.period,time:goal.timeInPeriod}))}</small>`;
    el.hidden=false;if(el.dataset.h!==html){el.dataset.h=html;el.innerHTML=html}
  }
  // Release = last frame the puck was by the scorer; crossing = first frame past the goal line.
  function shot(){
    const P=F.map(f=>{const o=f.onIce['1'];return o&&o.x!=null?{x:o.x/12-100,y:o.y/12-42.5,t:f.timeStamp/10}:null});
    let c=-1;for(let j=1;j<P.length;j++){const a=P[j-1],b=P[j];if(a&&b&&Math.abs(a.x)<89&&Math.abs(b.x)>=89){const u=(89-Math.abs(a.x))/(Math.abs(b.x)-Math.abs(a.x)),y=a.y+(b.y-a.y)*u;if(Math.abs(y)<=4)c=j}}
    if(c<0)return null;const side=Math.sign(P[c].x),u=(89-Math.abs(P[c-1].x))/(Math.abs(P[c].x)-Math.abs(P[c-1].x)),y=P[c-1].y+(P[c].y-P[c-1].y)*u;
    for(let j=c-1;j>=0;j--){const o=Object.values(F[j].onIce).find(o=>o.playerId===goal.playerId),p=P[j];
      if(o&&p&&Math.hypot(o.x/12-100-p.x,o.y/12-42.5-p.y)<6){const dx=89-side*p.x,d=Math.hypot(dx,y-p.y),dt=P[c].t-p.t;
        return{c,r:j,y,side,dist:d,speed:dt>0?d/dt*1.097:0,angle:Math.atan2(Math.abs(p.y),dx)*180/Math.PI}}}
    return{c,r:Math.max(0,c-10),y,side};
  }
  function net(h){const x=100+Math.max(-3,Math.min(3,h.y*h.side))*30;
    return `<svg viewBox="0 0 200 135" width="100%" aria-label="${esc(t('net.aria'))}">${goalArt(10,10,180,120)}<path d="M${x} 16V128" stroke="#ffb238" stroke-width="8" stroke-dasharray="10 6"/></svg><small>${esc(t('net.caption'))}</small>`}
  function overlay(){
    const g=goal,h=info,who=$('#who'),shotCard=$('#shot');$('#ov').hidden=$('#replaybug').hidden=!slow;if(!slow)return;
    const put=(el,html)=>{if(el.dataset.h!==html){el.dataset.h=html;el.innerHTML=html}};
    if(g.save){
      put(who,`<img class="face" src="${esc(g.headshot)}" alt="" onerror="this.remove()" width="84" height="84"><div>${logoTag(g.teamAbbrev.default,34)}<br><b>${esc(g.firstName.default)} ${esc(g.lastName)}</b><br>${esc(g.teamAbbrev.default)} #${g.number}<br>${esc(t('overlay.shotSaved',{shotType:g.shotType}))}</div>`);
      shotCard.hidden=!released();put(shotCard,`<b>${esc(t('overlay.save'))}</b><br>${esc(t('overlay.byGoalie',{name:g.goalieName}))}<br>${g.distance!=null?esc(t('overlay.distanceOut',{distance:g.distance.toFixed(1)})):''}`);return}
    put(who,`<img class="face" src="${esc(g.headshot)}" alt="" onerror="this.remove()" width="84" height="84"><div>${logoTag(g.teamAbbrev.default,34)}<br><b>${esc(g.firstName?.default)} ${esc(g.name.default.split(' ').slice(1).join(' ')||g.name.default)}</b><br>${esc(t('overlay.goalSeason',{team:g.teamAbbrev.default,number:players[g.playerId]?.n??'',goals:g.goalsToDate??'?'}))}<br>${esc(t('overlay.shot',{shotType:g.shotType||''}))}<br>${esc(t('overlay.assists',{names:(g.assists||[]).map(a=>a.name.default).join(', ')||t('overlay.assistsNone')}))}</div>`);
    shotCard.hidden=!!h&&!released();
    put(shotCard,!h?esc(t('overlay.noPath')):`${h.speed?`<b>${esc(t('overlay.avgSpeed',{speed:h.speed.toFixed(0)}))}</b><br>${esc(t('overlay.angle',{angle:h.angle.toFixed(0)}))}<br>${esc(t('overlay.distanceOut',{distance:(h.dist*.3048).toFixed(1)}))}<br>`:esc(t('overlay.releaseNotDetected'))+'<br>'}${net(h)}`);
  }
  // The broadcast-style sweep. cut() runs while the logo covers the whole window.
  let timers=[];
  function cancelWipe(){timers.forEach(clearTimeout);timers=[];const w=$('#wipe');w.hidden=true;w.firstElementChild.getAnimations().forEach(a=>a.cancel())}
  function wipe(cut){
    cancelWipe();const w=$('#wipe'),panel=w.firstElementChild,team=$('#wipeteam');w.hidden=false;
    team.style.visibility='';team.onerror=()=>team.style.visibility='hidden';team.src=logoURL(goal.teamAbbrev.default);
    const still=matchMedia('(prefers-reduced-motion: reduce)').matches,at=x=>`translateX(${x}%) skewX(-12deg)`;
    panel.animate(still?[{opacity:0,transform:at(0)},{opacity:1,transform:at(0),offset:.35},{opacity:1,transform:at(0),offset:.65},{opacity:0,transform:at(0)}]
      :[{transform:at(-130)},{transform:at(0),offset:.38},{transform:at(0),offset:.62},{transform:at(130)}],{duration:1100,easing:'ease-in-out'});
    timers=[setTimeout(()=>{cut();S.snap()},500),setTimeout(()=>w.hidden=true,1100)];
  }
  function begin(isSlow){Object.values(players).forEach(p=>p.side=0);slow=isSlow;sel=null;
    clockT=isSlow?(info?Math.max(0,info.r-20):Math.max(0,F.length-50)):0;
    shotEnd=info?Math.min(F.length-1,info.c+12):F.length-1;sfx.reset(clockT);draw();overlay();toggle(true)}
  const replay=()=>{toggle(false);wipe(()=>begin(true))};
  const live=()=>{toggle(false);wipe(()=>begin(false))};
  function toggle(on){if(on)sfx.unlock();playing=on&&F.length>1;$('#pp').textContent=t(playing?'controls.pause':'controls.play');cancelAnimationFrame(raf);if(playing){if(clockT>=F.length-1)clockT=0;last=performance.now();raf=requestAnimationFrame(tick)}}
  let raf;function tick(now){if(!playing)return;clockT+=Math.max(0,now-last)/100*(slow?.25:+$('#rate').value);last=now;
    const stop=slow?shotEnd:F.length-1,end=clockT>=stop;if(end){clockT=stop;toggle(false)}sfx.update(clockT,slow);draw();
    // Live goal, sweep into the slow-mo replay; after the replay, sweep back out to the full picture.
    if(!end)raf=requestAnimationFrame(tick);else if(!slow)timers=[setTimeout(replay,600)];else timers=[setTimeout(()=>wipe(()=>{slow=false;clockT=F.length-1;draw();overlay()}),900)]}
  async function load(g){
    if(!g.save)return{frames:await api(g.pptReplayUrl.slice(g.pptReplayUrl.indexOf('/sprites/')+1))};
    // The NHL links tracking for goals only. Try this event anyway, then fall back to a reconstruction.
    const year=+gameId.slice(0,4);
    try{const frames=await api(`sprites/${G.season||`${year}${year+1}`}/${gameId}/ev${g.eventId}.json`);if(frames.length>1)return{frames}}catch{}
    return{frames:rebuildSave(g),rebuilt:true};
  }
  // Where a tracked save happens: the shot leaves when the puck last touches the shooter.
  function trackedSave(){for(let j=F.length-1;j>=0;j--){const p=F[j].onIce['1'],o=Object.values(F[j].onIce).find(o=>o.playerId===goal.playerId);if(p&&o&&Math.hypot(o.x-p.x,o.y-p.y)<72)return{r:j,c:Math.min(F.length-1,j+8)}}return null}
  async function open(g){
    toggle(false);cancelWipe();goal=g;F=[];$('#recon').hidden=true;slow=false;info=null;$('#ov').hidden=$('#replaybug').hidden=$('#bug').hidden=true;$('#now').textContent=t('now.loadingTracking');
    try{const data=await load(g);if(goal!==g)return;
      F=data.frames;motion=measure();holder=possession();info=data.rebuilt?{r:g.release,c:g.stop}:g.save?trackedSave():shot();const analysis=analyzePlay(F,g,info,goalies);involved=analysis.involved;sfx.setEvents(analysis.events);sfx.reset(0);$('#recon').hidden=!data.rebuilt;clockT=0;sel=null;$('#seek').max=F.length-1;$('#now').textContent=t(g.save?'now.shotSaved':'now.goal',{team:g.teamAbbrev.default,name:g.name.default,away,awayScore:g.awayScore,homeScore:g.homeScore,home});wipe(()=>begin(false));
    }catch(e){if(goal===g)$('#now').textContent=t('now.noTracking',{error:e.message})}
  }
  // Goals and saves together, in game order.
  const seconds=e=>e.period*3600+e.timeInPeriod.split(':').reduce((m,x)=>m*60+ +x,0);
  const events=[...goals,...saves].sort((a,b)=>seconds(a)-seconds(b));
  $('#evs').innerHTML=events.map((g,i)=>`<li data-k="${g.save?'save':'goal'}"><button data-g="${i}">${logoTag(g.teamAbbrev.default,34)}<span>${esc(t('replay.periodTime',{period:g.period,time:g.timeInPeriod}))} ${esc(g.name.default)}</span>${g.save?`<em>${esc(t('events.save'))}</em>`:`<b>${g.awayScore} – ${g.homeScore}</b>`}</button></li>`).join('')||`<li>${esc(t('events.none'))}</li>`;
  createInfo({G,pbp,home,away,opening:()=>{cancelWipe();toggle(false)}});
  // Any manual control cancels a pending transition.
  $('#pp').onclick=()=>{cancelWipe();toggle(!playing)};$('#seek').oninput=e=>{cancelWipe();toggle(false);clockT=+e.target.value;sfx.reset(clockT);draw()};$('#sm').onchange=draw;$('#tr').onchange=draw;
  // Remember the choice between visits where the browser allows it.
  try{$('#names').checked=localStorage.getItem('names')==='1'}catch{}
  $('#names').onchange=e=>{try{localStorage.setItem('names',e.target.checked?'1':'0')}catch{}draw()};
  const sfxBtn=$('#sfx'),sfxLabel=()=>{sfxBtn.textContent=t(sfx.enabled?'controls.soundOn':'controls.soundOff');sfxBtn.setAttribute('aria-pressed',sfx.enabled)};
  sfxLabel();sfxBtn.onclick=()=>{sfx.setEnabled(!sfx.enabled);sfxLabel()};
  $('#slow').onclick=()=>{if(F.length)replay()};$('#live').onclick=()=>{if(F.length)live()};
  $('#theme').innerHTML=Object.entries(THEMES).map(([id,v])=>`<option value="${id}">${esc(t(v.nameKey))}</option>`).join('');
  try{$('#theme').value=localStorage.getItem('theme')||'normal';flatOn=localStorage.getItem('flat')==='1'}catch{}
  // Camera buttons only mean something in 3D.
  function dimension(){$('#flat').hidden=$('#theme').hidden=!flatOn;$('#dim').textContent=t(flatOn?'mode.3d':'mode.2d');$('#dim').setAttribute('aria-pressed',flatOn);
    document.querySelectorAll('[data-cam],[data-follow]').forEach(b=>b.disabled=flatOn);draw()}
  const keep=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  $('#dim').onclick=()=>{flatOn=!flatOn;keep('flat',flatOn?'1':'0');dimension()};
  $('#theme').onchange=e=>{keep('theme',e.target.value);draw()};
  $('#flat').onclick=e=>{const id=flat.hit(e);sel=id==null?null:players[id];draw()};
  addEventListener('resize',drawFlat);dimension();
  $('#view').onclick=e=>{const l=Object.values(players).filter(p=>p.mesh.visible),n=S.hit(e,l.map(p=>p.mesh));if(n<0&&mode)return;sel=l[n]||null;draw()};
  document.addEventListener('click',e=>{sfx.unlock();const b=e.target.closest('button');if(!b)return;
    if(b.dataset.g){document.querySelectorAll('#evs button').forEach(x=>x.classList.toggle('on',x===b));open(events[b.dataset.g])}
    else if(b.dataset.show){document.querySelectorAll('[data-show]').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('#evs li[data-k]').forEach(li=>li.hidden=b.dataset.show!=='all'&&li.dataset.k!==b.dataset.show)}
    else if(b.dataset.follow){mode=mode===b.dataset.follow?null:b.dataset.follow;slow=false;overlay();aim();draw()}
    else if(b.dataset.cam){mode=null;slow=false;overlay();aim.was=false;S.view(...b.dataset.cam.split(',').map(Number));aim();draw()}});
  const first=events.findIndex(e=>!e.save),start=Math.max(0,first);
  if(events[start]){document.querySelector(`[data-g="${start}"]`).classList.add('on');open(events[start])}
}
I18N_READY.then(()=>start()).catch(e=>$('#title').textContent=help(e));
