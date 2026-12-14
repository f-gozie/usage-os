/* The made-up year behind wrapped.html and wrapped-film.html. Both boards compute every
   figure from this, so the numbers agree. Synthetic: no real person, no real data. */
/* ───────────────────────── a made-up year ─────────────────────────
   Everything on the board is computed from this, never typed in. */
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const CATS=[{k:'deep',n:'Work'},{k:'research',n:'Browsing'},{k:'comms',n:'Messaging'},{k:'breaks',n:'Entertainment'},{k:'personal',n:'Personal'}];
const CATN=Object.fromEntries(CATS.map(c=>[c.k,c.n]));
const ICON={Zed:'zed',Claude:'claude',Ghostty:'ghostty',Cursor:'cursor',Figma:'figma',TablePlus:'tableplus',Notion:'notion',Xcode:'xcode',
  Safari:'safari','Google Chrome':'chrome','Brave Browser':'brave',iTerm2:'iterm','Visual Studio Code':'vscode',Code:'vscode',Discord:'discord',Telegram:'telegram',Teams:'teams',Slack:'slack',WhatsApp:'whatsapp',Mail:'mail',Telegram:'telegram',Zoom:'zoom','Prime Video':'primevideo',Spotify:'spotify',Messages:'messages',Music:'music'};
const MS=864e5;

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function pick(R,table){let x=R()*table.reduce((s,t)=>s+t[1],0);for(const t of table){if((x-=t[1])<0)return t[0];}return table[table.length-1][0];}

const MODE={
  work:[['deep',.46],['research',.25],['comms',.2],['personal',.05],['breaks',.04]],
  weekend:[['breaks',.3],['research',.3],['personal',.17],['deep',.15],['comms',.08]],
  evening:[['breaks',.36],['research',.24],['deep',.24],['comms',.1],['personal',.06]],
};
const LEN={deep:[12,75],research:[4,28],comms:[3,20],breaks:[10,60],personal:[5,30]};
const ERA=[ // which project the code editors were in, month by month
  [['ledger-api',1]],[['ledger-api',1]],
  [['ledger-api',.8],['dotfiles',.2]],[['ledger-api',.7],['portfolio-site',.3]],
  [['fieldnotes',.75],['ledger-api',.25]],[['fieldnotes',.9],['dotfiles',.1]],
  [['fieldnotes',.6],['kiln',.4]],[['kiln',.9],['fieldnotes',.1]],
  [['kiln',.7],['ledger-api',.3]],[['fieldnotes-ios',.65],['kiln',.35]],
  [['fieldnotes-ios',.8],['fieldnotes',.2]],[['fieldnotes-ios',.5],['portfolio-site',.5]],
];
const CODE=new Set(['Zed','Ghostty','Cursor','Xcode']);
function place(R,cat,month){
  let v;
  if(cat==='deep'){
    const late=month>=9;
    v=pick(R,[['Zed',late?.14:.3],['Claude',.2],['Ghostty',.15],['Cursor',.08],['Figma',.08],['chatgpt.com',.07],['TablePlus',.04],['Notion',.04],['Xcode',late?.26:.02]]);
  }else if(cat==='research'){
    v=pick(R,[['github.com',.22],['x.com',.14],['news.ycombinator.com',.12],['reddit.com',.12],['developer.apple.com',.1],['stackoverflow.com',.08],['wikipedia.org',.08],['docs.rs',.06],['bbc.co.uk',.08]]);
  }else if(cat==='comms'){
    v=pick(R,[['Slack',.45],['WhatsApp',.22],['Mail',.2],['Telegram',.08],['Zoom',.05]]);
  }else if(cat==='breaks'){
    v=pick(R,[['youtube.com',.5],['Prime Video',.2],['netflix.com',.15],['Spotify',.08],['twitch.tv',.07]]);
  }else{
    v=pick(R,[['Messages',.3],['Notion',.25],['amazon.co.uk',.3],['Music',.15]]);
  }
  const o=v.includes('.')?{app:'Safari',site:v}:{app:v};
  if(cat==='deep'&&CODE.has(o.app)) o.proj=(o.app==='Xcode'&&month>=9)?'fieldnotes-ios':pick(R,ERA[month]);
  return o;
}

function makeYear(o){
  const R=mulberry32(o.seed), g=()=>(R()+R()+R()+R()-2)/0.577, rn=(a,b)=>a+(b-a)*R();
  const n=Math.round((o.end-o.start)/MS)+1, days=[]; let carry=[];
  const inR=(k,rs)=>(rs||[]).some(([a,b])=>k>=a&&k<=b);
  for(let i=0;i<n;i++){
    const dt=new Date(o.start.getFullYear(),o.start.getMonth(),o.start.getDate()+i);
    const day={date:dt,segs:carry,gap:false}; carry=[];
    const dow=dt.getDay(), wk=dow===0||dow===6, mon=dt.getMonth(), key=(mon+1)*100+dt.getDate();
    days.push(day);
    if(inR(key,o.unrecorded)){day.gap=true;day.segs=[];continue;}
    if(inR(key,o.away)||(R()<(wk?.2:.035)&&!(o.plant&&[615,804,1017].includes(key)))) continue;
    const push=seg=>{
      seg.s=Math.round(seg.s);seg.e=Math.round(seg.e); if(seg.e<=seg.s)return;
      // How many app switches this block stood for: about one a minute, as on a real Mac.
      seg.sw=Math.max(1,Math.round((seg.e-seg.s)/(.8+((seg.s*7+seg.e*13)%15)/10)));
      if(seg.s>=1440) carry.push({...seg,s:seg.s-1440,e:seg.e-1440});
      else if(seg.e>1440){day.segs.push({...seg,e:1440});carry.push({...seg,s:0,e:seg.e-1440});}
      else day.segs.push(seg);
    };
    const fill=(a,b,mode)=>{let t=a;while(t<b-2){const c=pick(R,MODE[mode]);const len=rn(LEN[c][0],LEN[c][1]);const e=Math.min(b,t+len);
      push({s:t,e,cat:c,...place(R,c,mon)});t=e+(R()<.5?rn(4,18):0);}};
    const plant=o.plant?key:0;
    if(wk){
      const s=Math.max(420,650+g()*50); fill(s,s+rn(90,300),'weekend');
    }else{
      let s=Math.max(345,560+g()*28); if(plant===615)s=350;
      const ls=770+g()*15, le=ls+rn(30,65), end=1090+g()*40;
      if(plant===804){push({s:580,e:825,cat:'deep',app:'Zed',proj:'kiln'});fill(872,end,'work');}
      else{fill(s,ls,'work');fill(le,end,'work');}
    }
    if(plant===1017){fill(1270,1500,'evening');push({s:1500,e:1660,cat:'breaks',app:'Safari',site:'youtube.com'});}
    else if(R()<(wk?.5:.66)){
      const es=1195+g()*50; let len=rn(45,190); if(R()<.2)len+=rn(60,150);
      fill(es,Math.min(es+len,1440+170),'evening');
    }
  }
  return days;
}

const add=(o,k,v)=>{o[k]=(o[k]||0)+v;};
const topN=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n);
const AI_APPS=new Set(['Claude','ChatGPT','Codex','Cursor','Copilot','Gemini','Perplexity']);
const AI_SITES=/claude|chatgpt|openai|gemini\.google|perplexity|copilot/;
function stats(days){
  const S={total:0,byCat:{},byApp:{},bySite:{},byMonth:{},byProj:{},daysWith:0,empty:0,gaps:0,noProj:0,starts:[],
    switches:0,ai:0,firstThing:{},byHour:Array(24).fill(0),byWeekday:Array(7).fill(0)};
  let latest=null,longest=null,earliest=null,biggest=null;
  for(const d of days){
    d.total=0;d.byCat={};
    if(d.gap)S.gaps++;
    if(!d.segs.length){S.empty++;continue;}
    S.daysWith++; d.segs.sort((a,b)=>a.s-b.s);
    let run=null;
    for(const x of d.segs){
      const len=x.e-x.s; d.total+=len; add(d.byCat,x.cat,len); add(S.byCat,x.cat,len); add(S.byApp,x.app,len);
      if(x.site)add(S.bySite,x.site,len);
      if(AI_APPS.has(x.app)||(x.site&&AI_SITES.test(x.site)))S.ai+=len;
      for(let t=x.s;t<x.e;){const nx=Math.min(x.e,(Math.floor(t/60)+1)*60);S.byHour[Math.floor(t/60)%24]+=nx-t;t=nx;}
      if(x.cat==='deep'){ if(x.proj){const m=S.byMonth[d.date.getMonth()]??={};add(m,x.proj,len);add(S.byProj,x.proj,len);} else S.noProj+=len; }
      if(run&&x.s-run.e<=5){run.e=x.e;add(run.by,x.cat+'|'+(x.site||x.app),len);}
      else{run={s:x.s,e:x.e,by:{[x.cat+'|'+(x.site||x.app)]:len}};}
      if(!longest||run.e-run.s>longest.len) longest={len:run.e-run.s,s:run.s,day:d,by:{...run.by}};
    }
    // The night's tail: activity after midnight that a gap of 3h or more separates from the day,
    // the same rule the daily recap uses (D74). The day starts at whatever follows it.
    let tail=-1, end=d.segs[0].e;
    if(d.segs[0].s<360){
      for(let k=1;k<d.segs.length;k++){ if(d.segs[k].s-end>=180&&end<=600){tail=k-1;break;} end=Math.max(end,d.segs[k].e); }
      if(tail<0&&end<=360) tail=d.segs.length-1;
    }
    if(tail>=0&&(!latest||end>latest.at)) latest={at:end,day:d,seg:d.segs[tail]};
    const first=d.segs[tail+1];
    if(first&&first.s>=240){S.starts.push(first.s); add(S.firstThing,first.site||first.app,1); if(!earliest||first.s<earliest.at)earliest={at:first.s,day:d};}
    S.switches+=d.segs.reduce((a,x)=>a+(x.sw||1),0); S.byWeekday[d.date.getDay()]+=d.total;
    if(!biggest||d.total>biggest.total)biggest=d;
    S.total+=d.total;
  }
  const st=[...S.starts].sort((a,b)=>a-b); S.usual=Math.round(st[Math.floor(st.length/2)]/15)*15;
  S.latest=latest;S.longest=longest;S.earliest=earliest;S.biggest=biggest;
  S.peakHour=S.byHour.indexOf(Math.max(...S.byHour));S.first=days.find(d=>d.segs.length);
  S.projNames=topN(S.byProj,99).map(p=>p[0]);
  return S;
}

/* A real year, when one was loaded (see the "?mine" loader in the boards), in the same shape. */
const MINE=typeof window!=='undefined'&&window.__MY_YEAR__||null;
const realYear=m=>m.days.map(d=>{const [y,mo,da]=d.d.split('-').map(Number);
  return {date:new Date(y,mo-1,da),gap:d.g,segs:d.s.map(x=>({s:x[0],e:x[1],cat:m.cats[x[2]],app:m.apps[x[3]],site:x[4]<0?undefined:m.sites[x[4]],proj:x[5]<0?undefined:m.projs[x[5]]}))};});
const BROWSERS=new Set(['Safari','Google Chrome','Brave Browser','Arc','Firefox','Microsoft Edge']);
const YEAR=MINE?realYear(MINE):makeYear({seed:20261214,start:new Date(2026,2,9),end:new Date(2026,11,14),plant:true,unrecorded:[[602,605],[921,921],[1107,1108]],away:[[808,819]]});
const TODAY=YEAR[YEAR.length-1].date;
const S=stats(YEAR);
const NEW=makeYear({seed:7,start:new Date(2026,11,2),end:new Date(2026,11,14)});
const TEN=makeYear({seed:11,start:new Date(2026,9,5),end:new Date(2026,11,14),unrecorded:[[1118,1120]]});
const FULL=makeYear({seed:3,start:new Date(2026,0,1),end:new Date(2026,11,31),unrecorded:[[310,316]],away:[[801,814],[1224,1231]]});
[NEW,TEN,FULL].forEach(stats);

/* ───────────────────────── words and numbers ───────────────────────── */
const hrs=m=>Math.round(m/60).toLocaleString('en-GB');
const hm=m=>{const h=Math.floor(m/60),r=Math.round(m%60);return h?(r?`${h}h ${r}m`:`${h}h`):`${r}m`;};
const clock=m=>{m=Math.round(m);const h=Math.floor(m/60)%24,r=m%60;return `${(h%12)||12}${r?':'+String(r).padStart(2,'0'):''}${h<12?'am':'pm'}`;};
const dlong=d=>`${DOW[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
const dshort=d=>`${DOW[d.getDay()].slice(0,3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0,3)}`;
/* "69 seconds" or "3 minutes": how often the apps changed. */
const switchEvery=S=>{const secs=S.total*60/S.switches;return secs<90?`${Math.round(secs)} seconds`:`${Math.round(secs/60)} minutes`;};
const pct=(a,b)=>Math.round(a/b*100)+'%';
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
const topCat=d=>CATN[topN(d.byCat,1)[0][0]];
const dayLine=d=>d.gap?`${dshort(d.date)} · UsageOS wasn’t running`:!d.segs.length?`${dshort(d.date)} · Nothing tracked`:`${dshort(d.date)} · ${hm(d.total)} · mostly ${topCat(d)}`;
