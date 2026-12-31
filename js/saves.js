// Saved shots, taken from the play-by-play, and a stand-in animation for them.
// Shared: the goal drawing used by the replay card and the info screen.
function goalArt(x,y,w,h){
  let cords='';for(let i=1;i<12;i++)cords+=`M${x+w*i/12} ${y}L${x+w*.08+w*.84*i/12} ${y+h*.9}`;for(let j=1;j<8;j++){const k=j/8;cords+=`M${x+w*.08*k} ${y+h*.9*k}H${x+w-w*.08*k}`}
  return `<path d="${cords}M${x} ${y}L${x+w*.08} ${y+h*.9}H${x+w*.92}L${x+w} ${y}" fill="none" stroke="#c9d2e0" stroke-width="1" opacity=".7"/><path d="M${x} ${y+h}V${y}H${x+w}V${y+h}" fill="none" stroke="#e8354a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
}
// Which way a team is attacking in a given play: 1 towards +x, -1 towards -x.
const attacking=(play,isHome)=>(play.homeTeamDefendingSide==='left')===isHome?1:-1;

function saveList(pbp,G){
  const spot=Object.fromEntries((pbp.rosterSpots||[]).map(p=>[p.playerId,p]));let away=0,home=0;const out=[];
  for(const e of pbp.plays||[]){const d=e.details||{};
    if(e.typeDescKey==='goal'){away=d.awayScore??away;home=d.homeScore??home;continue}
    const p=spot[d.shootingPlayerId],k=spot[d.goalieInNetId];
    if(e.typeDescKey!=='shot-on-goal'||!p||!k||d.xCoord==null||e.periodDescriptor.periodType==='SO')continue;
    const isHome=p.teamId===pbp.homeTeam?.id,dir=e.homeTeamDefendingSide?attacking(e,isHome):Math.sign(d.xCoord)||1;
    const first=p.firstName.default,lastName=p.lastName.default;
    out.push({save:true,eventId:e.eventId,playerId:p.playerId,goalieId:k.playerId,period:e.periodDescriptor.number,timeInPeriod:e.timeInPeriod,
      teamAbbrev:{default:isHome?G.homeTeam.abbrev:G.awayTeam.abbrev},goalieTeam:isHome?G.awayTeam.abbrev:G.homeTeam.abbrev,
      name:{default:`${first[0]}. ${lastName}`},firstName:{default:first},lastName,number:p.sweaterNumber,goalieNumber:k.sweaterNumber,goalieName:`${k.firstName.default} ${k.lastName.default}`,
      headshot:p.headshot,shotType:d.shotType||'',awayScore:away,homeScore:home,dir,x:d.xCoord,z:-d.yCoord,distance:Math.hypot(89*dir-d.xCoord,d.yCoord)*.3048});
  }
  return out;
}

// Frames in the same shape as the tracking feed. Only the shot spot and who was involved are known.
function rebuildSave(e){
  const R=30,C=38,END=56,net=89*e.dir,aim=((e.eventId%5)-2)*1.1,side=aim<0?-1:1;
  const stopX=net-3.2*e.dir,u=Math.abs(e.x-net)>4?(stopX-e.x)/(net-e.x):1,stopZ=e.z+(aim-e.z)*u;
  const ease=k=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k)},mix=(a,b,k)=>a+(b-a)*k;
  const at=(o,x,z)=>({...o,x:(x+100)*12,y:(z+42.5)*12});
  e.release=R;e.stop=C;
  return Array.from({length:END},(_,f)=>{
    const run=ease(f/R),sx=e.x-e.dir*14*(1-run),sz=e.z+(e.z>0?5:-5)*(1-run),fly=Math.max(0,Math.min(1,(f-R)/(C-R))),away=ease((f-C)/14);
    const px=f<=R?sx+e.dir*2.6:f<=C?mix(e.x+e.dir*2.6,stopX,fly):stopX-e.dir*7*away,pz=f<=R?sz+1.5:f<=C?mix(e.z+1.5,stopZ,fly):stopZ+side*9*away;
    const move=ease((f-R+4)/(C-R+4));
    return {timeStamp:f,onIce:{'1':at({},px,pz),
      s:at({playerId:e.playerId,sweaterNumber:e.number,teamAbbrev:e.teamAbbrev.default},sx,sz),
      g:at({playerId:e.goalieId,sweaterNumber:e.goalieNumber,teamAbbrev:e.goalieTeam},mix(net-4.5*e.dir,stopX+e.dir*1.2,move),mix(0,stopZ-side*1.5,move))}};
  });
}
