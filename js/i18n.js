// Translations. ALL user-visible text lives in i18n/<lang>.json (Tolgee Native
// JSON: flat dotted keys, ICU MessageFormat placeholders). To add a language:
// drop its exported file into i18n/ and add one line to LANGUAGES below.
const LANGUAGES=[
  {code:'en',name:'English'},
  {code:'fr',name:'Français'},
  {code:'tr',name:'Türkçe'},
];
const I18N=(()=>{
  const supported=code=>LANGUAGES.some(l=>l.code===code)?code:null;
  const pick=()=>{
    const fromUrl=new URLSearchParams(location.search).get('lang');
    // Any ?lang=xx is tried, even if not listed yet: if i18n/xx.json exists it loads.
    if(fromUrl&&/^[a-z]{2,3}(-[a-z0-9]+)?$/i.test(fromUrl))return fromUrl.toLowerCase();
    try{const saved=localStorage.getItem('lang');if(supported(saved))return saved}catch{}
    for(const wanted of navigator.languages||[navigator.language]){
      const code=supported((wanted||'').toLowerCase().split('-')[0]);
      if(code)return code;
    }
    return 'en';
  };
  let lang=pick();
  let messages={};
  // Small ICU MessageFormat formatter: {name}, {n, plural, one {...} other {...}}
  // with # for the number inside a plural, and '' for a literal apostrophe.
  function format(pattern,params){
    let i=0;
    const parse=(stopAtBrace,pluralValue)=>{
      let out='';
      while(i<pattern.length){
        const ch=pattern[i];
        if(stopAtBrace&&ch==='}'){i++;return out}
        if(ch==="'"){
          if(pattern[i+1]==="'"){out+="'";i+=2}
          else{ // quoted literal until the next apostrophe
            const end=pattern.indexOf("'",i+1);
            if(end<0){out+=pattern.slice(i+1);i=pattern.length}
            else{out+=pattern.slice(i+1,end);i=end+1}
          }
        }else if(ch==='#'&&pluralValue!==undefined){out+=pluralValue;i++}
        else if(ch==='{'){
          i++;
          let name='';
          while(i<pattern.length&&!/[\s,}]/.test(pattern[i]))name+=pattern[i++];
          while(pattern[i]===' ')i++;
          if(pattern[i]==='}'){i++;out+=params[name]??''}
          else if(pattern[i]===','){
            i++;while(pattern[i]===' ')i++;
            let type='';
            while(i<pattern.length&&!/[\s,}]/.test(pattern[i]))type+=pattern[i++];
            while(pattern[i]===' ')i++;
            if(type!=='plural')throw Error('Unsupported ICU type: '+type);
            if(pattern[i]===',')i++;
            const value=Number(params[name]??0);
            const wanted=new Intl.PluralRules(lang).select(value);
            let chosen=null,other=null;
            for(;;){
              while(pattern[i]===' ')i++;
              if(pattern[i]==='}'){i++;break}
              let selector='';
              while(i<pattern.length&&!/[\s{]/.test(pattern[i]))selector+=pattern[i++];
              while(pattern[i]===' ')i++;
              if(pattern[i]==='{'){i++;const text=parse(true,value);
                if(selector===wanted||selector==='='+value)chosen=text;
                if(selector==='other')other=text;
              }
            }
            out+=chosen??other??'';
          }else throw Error('Bad ICU placeholder in: '+pattern);
        }else{out+=ch;i++}
      }
      return out;
    };
    return parse(false,undefined);
  }
  const t=(key,params={})=>{
    const pattern=messages[key];
    if(typeof pattern!=='string')return key; // missing everywhere: show the key, never crash
    try{return format(pattern,params)}catch{return pattern}
  };
  const has=key=>key in messages;
  function applyI18n(root=document){
    root.querySelectorAll('[data-i18n]').forEach(el=>{
      if(has(el.dataset.i18n))el.textContent=t(el.dataset.i18n);
    });
    root.querySelectorAll('[data-i18n-html]').forEach(el=>{
      if(has(el.dataset.i18nHtml))el.innerHTML=t(el.dataset.i18nHtml);
    });
    root.querySelectorAll('[data-i18n-attr]').forEach(el=>{
      for(const pair of el.dataset.i18nAttr.split(';')){
        const [attr,key]=pair.split(':').map(s=>s.trim());
        if(attr&&key&&has(key))el.setAttribute(attr,t(key));
      }
    });
  }
  function addLanguageSelect(){
    const nav=document.querySelector('header nav');
    if(!nav||nav.querySelector('.lang'))return;
    const select=document.createElement('select');
    select.className='lang';
    select.setAttribute('aria-label',t('lang.label'));
    select.innerHTML=LANGUAGES.map(l=>`<option value="${l.code}">${l.name}</option>`).join('');
    select.value=lang;
    select.onchange=()=>{
      try{localStorage.setItem('lang',select.value)}catch{}
      const url=new URL(location.href);
      url.searchParams.set('lang',select.value);
      location.href=url; // reload: canvas and dynamic text all pick up the new language
    };
    nav.append(select);
  }
  const load=async code=>{
    try{
      const r=await fetch(`i18n/${code}.json`,{cache:'no-cache'});
      return r.ok?await r.json():{};
    }catch{return{}}
  };
  const ready=(async()=>{
    const english=await load('en');
    const chosen=lang==='en'?{}:await load(lang);
    // Tolgee exports untranslated keys as null: drop those (and empties) so
    // they fall back to English instead of blanking the text.
    const clean=obj=>Object.fromEntries(Object.entries(obj).filter(([,v])=>typeof v==='string'&&v!==''));
    if(lang!=='en'&&!Object.keys(clean(chosen)).length&&!supported(lang))lang='en';
    messages={...clean(english),...clean(chosen)}; // per-key fallback to English
    document.documentElement.lang=lang;
    applyI18n();
    addLanguageSelect();
    return lang;
  })();
  return{lang,t,has,applyI18n,ready,LANGUAGES,format};
})();
const t=I18N.t;
window.I18N_READY=I18N.ready;
