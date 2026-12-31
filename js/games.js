const day=$('#day');
const params=new URLSearchParams(location.search);
day.value=params.get('d')||LATEST||new Date(Date.now()-864e5).toISOString().slice(0,10);
async function show(){
  const g=$('#g');g.textContent=t('games.loading');
  // Published data only covers recent days. If the newest date isn't in the
  // last build yet (404), step back a day at a time instead of failing.
  for(let back=0;back<8;back++){
    const d=new Date(Date.parse(day.value)-back*864e5).toISOString().slice(0,10);
    try{const {games}=await api('api/score/'+d);
      if(back)day.value=d;
      g.innerHTML=games.map(x=>{const a=x.awayTeam,h=x.homeTeam;return `<a class="card" href="match.html?g=${x.id}" style="--h:${COLORS[h.abbrev]||'#888'};--a:${COLORS[a.abbrev]||'#888'}"><h3>${esc(t('games.matchup',{away:a.abbrev,home:h.abbrev}))}</h3><p class="score">${logoTag(a.abbrev,52)}<b>${a.score??''} – ${h.score??''}</b>${logoTag(h.abbrev,52)}</p></a>`}).join('')||esc(t('games.none'));
      return;
    }catch(e){if(!BASE||params.get('d')){g.textContent=help(e);return}}
  }
  g.textContent=help(Error('status 404'));
}
day.onchange=show;$('#prev').onclick=()=>{day.value=new Date(Date.parse(day.value)-864e5).toISOString().slice(0,10);show()};
I18N_READY.then(show);
