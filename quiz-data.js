/* Données types / évolutions (PokeAPI) et fabrication des questions « type » et « évolution ». */
window.PQD=(()=>{
  const NAMES=window.POKE_NAMES,MAXID=649;
  const TYPES={normal:['Normal','#9a9a6a'],fire:['Feu','#e8732b'],water:['Eau','#4f86e8'],grass:['Plante','#4fa83a'],electric:['Électrik','#d9b20f'],
    ice:['Glace','#4bb5b5'],fighting:['Combat','#b8322a'],poison:['Poison','#9440a0'],ground:['Sol','#c49a3c'],flying:['Vol','#7d6bd9'],
    psychic:['Psy','#e8507f'],bug:['Insecte','#8a9a1c'],rock:['Roche','#a8902e'],ghost:['Spectre','#665090'],dragon:['Dragon','#5b30e0'],
    dark:['Ténèbres','#594a40'],steel:['Acier','#7f8aa8'],fairy:['Fée','#d97fcf']};
  const KEYS=Object.keys(TYPES);
  const KINDS={n:'Nom',t:'Type',e:'Évolution'};
  const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const rnd=a=>a[Math.floor(Math.random()*a.length)];
  let C={t:{},e:{},c:{}};
  try{const v=JSON.parse(localStorage.getItem('pqd1')||'null');if(v&&v.t&&v.e&&v.c)C=v}catch(e){}
  let saveT=null;const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('pqd1',JSON.stringify(C))}catch(e){}},300)};
  const idOf=u=>+String(u).split('/').filter(Boolean).pop();

  async function getJSON(path){
    const urls=['https://pokeapi.co/api/v2/'+path+'/','https://cdn.jsdelivr.net/gh/PokeAPI/api-data@master/data/api/v2/'+path+'/index.json'];
    for(const url of urls){
      try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),7000);
        const r=await fetch(url,{signal:ctl.signal});clearTimeout(t);
        if(r.ok)return await r.json()}catch(e){}
    }
    throw new Error('réseau');
  }
  async function types(id){
    if(C.t[id])return C.t[id];
    const d=await getJSON('pokemon/'+id);
    const t=d.types.slice().sort((a,b)=>a.slot-b.slot).map(x=>x.type.name).filter(k=>TYPES[k]);
    C.t[id]=t;save();return t;
  }
  async function evos(id){
    if(C.e[id])return C.e[id];
    const sp=await getJSON('pokemon-species/'+id);
    if(!sp.evolution_chain){C.e[id]=[];C.c[id]=[id];save();return []}
    const ch=await getJSON('evolution-chain/'+idOf(sp.evolution_chain.url));
    const fam=[];
    const walk=n=>{const sid=idOf(n.species.url);fam.push(sid);C.e[sid]=n.evolves_to.map(x=>idOf(x.species.url)).filter(x=>x<=MAXID);n.evolves_to.forEach(walk)};
    walk(ch.chain);
    for(const f of fam)C.c[f]=fam.filter(x=>x<=MAXID);
    if(!C.e[id])C.e[id]=[];
    save();return C.e[id];
  }
  const typeLabel=k=>TYPES[k][0];
  const deN=n=>/^[aeiouyàâäéèêëîïôöùûü]/i.test(n)?'d’'+n:'de '+n;
  const joinFr=(a,sep)=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' '+sep+' '+a[a.length-1];

  async function makeType(pool,used){
    const cand=shuffle(pool.filter(i=>!used.has(i)));
    for(const id of cand.slice(0,4)){
      used.add(id);
      try{
        const ty=await types(id);if(!ty.length)continue;
        const good=rnd(ty),wrong=shuffle(KEYS.filter(k=>!ty.includes(k))).slice(0,3);
        const keys=shuffle([good,...wrong]);
        return {kind:'t',id,ask:`Quel est le type ${deN(NAMES[id-1])} ?`,
          reveal:`${NAMES[id-1]} est de type ${joinFr(ty.map(typeLabel),'et')}`,
          choices:keys.map(k=>({name:typeLabel(k),color:TYPES[k][1],ok:ty.includes(k)}))};
      }catch(e){return null}
    }
    return null;
  }
  async function makeEvo(pool,used){
    // d'abord les Pokémon dont on sait déjà qu'ils évoluent, puis les inconnus
    const free=shuffle(pool.filter(i=>!used.has(i)));
    const known=free.filter(i=>C.e[i]&&C.e[i].length),unknown=free.filter(i=>!C.e[i]);
    const cand=known.length>=3&&Math.random()<.8?known:[...unknown.slice(0,8),...known];
    for(const id of cand.slice(0,10)){
      if(used.has(id))continue;
      used.add(id);
      try{
        const ev=await evos(id);if(!ev.length){used.delete(id);continue}
        const tgt=rnd(ev),fam=new Set([...(C.c[id]||[]),id,...ev]);
        let wrong=shuffle(pool.filter(x=>!fam.has(x))).slice(0,3);
        if(wrong.length<3){const all=[];for(let i=1;i<=MAXID;i++)if(!fam.has(i)&&!wrong.includes(i))all.push(i);wrong=[...wrong,...shuffle(all).slice(0,3-wrong.length)]}
        const ids=shuffle([tgt,...wrong]);
        return {kind:'e',id,ask:`En quoi évolue ${NAMES[id-1]} ?`,
          reveal:`${NAMES[id-1]} évolue en ${joinFr(ev.map(x=>NAMES[x-1]),'ou')}`,
          choices:ids.map(x=>({name:NAMES[x-1],img:x,ok:ev.includes(x)}))};
      }catch(e){return null}
    }
    return null;
  }
  /* kinds : chaîne avec n (nom), t (type), e (évolution). makeName(id) fournit une question « nom ». */
  async function prepare(kinds,pool,n,makeName){
    kinds=normKinds(kinds);
    const used=new Set(),slots=[];
    const off=Math.floor(Math.random()*kinds.length);for(let i=0;i<n;i++)slots.push(kinds[(i+off)%kinds.length]);slots.splice(0,slots.length,...shuffle(slots));
    const tasks=slots.map(async k=>{
      let q=null;
      if(k==='t')q=await makeType(pool,used);
      else if(k==='e')q=await makeEvo(pool,used);
      return q;
    });
    const out=await Promise.all(tasks);
    // questions « nom » (et remplacement de celles qui ont échoué)
    const freeIds=shuffle(pool.filter(i=>!used.has(i)));
    return out.map(q=>{if(q)return q;const id=freeIds.pop()||rnd(pool);used.add(id);return Object.assign({kind:'n',id},makeName(id))});
  }
  const normKinds=k=>{const s=[...new Set(String(k||'').replace(/[^nte]/g,'').split(''))].join('');return s||'n'};
  const kindsHtml=k=>{k=normKinds(k);return `<div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${Object.entries(KINDS).map(([c,l])=>`<button data-q="${c}" aria-pressed="${k.includes(c)}">${l}</button>`).join('')}</div>`};
  const toggleKind=(k,c)=>{k=normKinds(k);const n=k.includes(c)?k.replace(c,''):k+c;return n?normKinds(n):k};
  return {TYPES,prepare,normKinds,kindsHtml,toggleKind,types,evos};
})();
