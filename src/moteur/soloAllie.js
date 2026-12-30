// ======== SOLO ALLIÉ : le système allemand des règles Allied Solo ========
import { creerIaAllemande, ETATS_RAV } from './iaAllemande.js'
import { remplacer } from './table.js'
import { d10, hasard } from '../lib/hasard.js'
import { bordeMeuse, ouestMeuse } from './regles/terrain.js'

/** Crée le moteur du solo allié : la table dirige le système allemand (règles Allied Solo). */
export function creerSoloAllie(table){
const {S,K,PH,DATA,CARD,IMGS,byId,lvOf,imgOf,pname,SC,SCN,SOLO,ASOLO,center,shuffle,pickRand,fuelOut,impSide,matches,actOf,PHN,note2,highlight,verdict,ui,undo,handLim}=table;
// le rendu de la carte, des cartes et des phases est réactif (Vue) : ces appels n'ont plus rien à faire
const layout=()=>{},renderCards=()=>{},renderPhase=()=>{},renderChits=()=>{},renderPlayed=()=>{},renderCal=()=>{};
const inD=(r,d)=>!r||(d>=r[0]&&d<=r[1]);
const dr=r=>r?(r[0]===r[1]?` (le ${r[0]})`:` (${r[0]}–${r[1]})`):'';
const P_=s=>byId[s.id];
const isA=s=>{const p=P_(s);return !p.mk&&p.fm&&p.fm.sd==='A'};
const isG=s=>{const p=P_(s);return !p.mk&&p.fm&&p.fm.sd==='G'};
const onMap=s=>s.loc==='map';
const U=s=>{const p=P_(s);return p.us?p.us[Math.min(lvOf(s),p.us.length-1)]:null};
const str=s=>(U(s)||[0])[0],brk=s=>!!(U(s)||[0,0])[1],sel=s=>{const u=U(s);return u?u[2]:99},typ=s=>(U(s)||[])[4]||'I';
const steps=s=>{const p=P_(s);return p.stn?p.stn[Math.min(lvOf(s),p.stn.length-1)]:1};
const asc=(a,b)=>sel(a)-sel(b),desc=(a,b)=>sel(b)-sel(a);
const two=n=>n==null||n===99?'—':String(n).padStart(2,'0');
const short=s=>pname(s).replace(/^(US|Britannique|Allemand) – /,'');
const ARMY={ISS:'6',IISS:'6',LXVII:'6',XLVII:'5',LVIII:'5',LXVI:'5',LXXX:'7',LXXXV:'7',LIII:'7',OKW:'O'};
const ANAME={'6':'6e Armée blindée','5':'5e Armée blindée','7':'7e Armée','O':'OKW'};
const armyOf=s=>ARMY[P_(s).fm.co];
const MAXD={'1':16,'2':18,'3':21,'4':29,'5':29}[SC];
const noDet=SC==='1'||SC==='2';
// ---- grille ----
const dc=h=>{const r=+h.slice(0,2),c=+h.slice(2);return [2*(7-c)-(r%2?0:1),r]};
const hx=(x,y)=>{const c=7-(x+(y%2?0:1))/2;if(y<1||y>40||!Number.isInteger(c)||c<1||c>45)return null;return String(y).padStart(2,'0')+String(c).padStart(2,'0')};
const nb=h=>{const [x,y]=dc(h);return [[x+2,y],[x-2,y],[x+1,y+1],[x-1,y+1],[x+1,y-1],[x-1,y-1]].map(([a,b])=>hx(a,b)).filter(Boolean)};
const hd=(a,b)=>{const [x1,y1]=dc(a),[x2,y2]=dc(b),dx=Math.abs(x1-x2),dy=Math.abs(y1-y2);return dy+Math.max(0,(dx-dy)/2)};
const col=h=>+h.slice(2);
const TOWNH=new Set(Object.values(DATA.town));
const at=(h,f)=>S.filter(q=>onMap(q)&&q.hex===h&&f(q));
const mkAt=(h,img)=>at(h,q=>P_(q).img===img);
const hasMk=(h,...imgs)=>imgs.some(i=>mkAt(h,i).length);
const unsup=s=>s.sup>0||hasMk(s.hex,'Low_Supply_German.png','Out_Of_Supply_German.png','Isolated_German.png');
const dispG=s=>!!s.disp||hasMk(s.hex,'Dispursed_German.png');
const aSec=s=>!!s.oof||onMap(s)&&hasMk(s.hex,'Out_Of_Fuel.png');
const topO=()=>Math.max(...S.map(q=>q.o))+1;
const putMk=(img,h)=>{const q=S.find(x=>x.loc==='pool'&&P_(x).pool===img);if(!q)return false;Object.assign(q,{loc:'map',hex:h,dx:0,dy:0,moved:false,o:topO()});return true};
const pullMk=q=>{q.loc='pool';q.moved=false};
const log=m=>{(PH.alog=PH.alog||[]).unshift(`${PH.day} déc. · ${m}`);PH.alog.length=Math.min(PH.alog.length,50)};
const dice=(r,lbl,res)=>{(PH.dice=PH.dice||[]).unshift({r,lbl,res});PH.dice.length=Math.min(PH.dice.length,6);log(`${lbl} : dé ${r} → ${res}`)};
const EVFR={'Bridge Engineers':'Bridge Engineers (pontonniers)','Consolidation':'Consolidation','Fuel Priority':'Fuel Priority (priorité carburant)','Commandos':'Commandos (Opération Greif)',
  'Ground Freeze':'Ground Freeze (sol gelé)','Fury of Bastogne':'Fury of Bastogne','Manteuffel Directs Traffic':'Manteuffel Directs Traffic','Eisenhower Hesitates':'Eisenhower Hesitates',
  'von der Heydte':'von der Heydte (parachutage)','Allied Command Crisis':'Allied Command Crisis','Monty Tidies the Lines':'Monty Tidies the Lines'};
const ev=n=>EVFR[n]||n;
const gtac=(n,d)=>{const c=CARD[n],a=c.act;if(a.t==='army'||a.t==='all')return {T:['Artillery','Assault Coordination'],big:1};
  return {T:(c.as.tac||[]).filter(t=>inD(t.d,d)).map(t=>t.nm),big:0}};
const lbl=n=>CARD[n].act.lbl.replace(/ \((un corps|un Kampfgruppe)[^)]*\)/,'').replace(' ou ',' et ');

// ---------- objectifs (9.1) ----------
const TW=DATA.town,H=nm=>TW[nm]||nm;
const T1={'6':[['0709','W'],['0408','W'],['1108','N']],'5':[['1412','W'],['1814','N'],['1111','W']],'7':[['2208','S'],['2508','W'],['1911','S']]};
const T2={'0709':[['0512','W'],['0812','W'],['1014','N']],'0408':[['0212','W'],['0512','W'],['0109','W']],'1108':[['1014','N'],['0812','W'],['0512','W']],
  '1412':[['1219','W'],['0817','W'],['1421','N']],'1814':[['1421','N'],['1219','W'],['1719','N']],'1111':[['0817','W'],['1118','S'],['1316','W']],
  '2208':[['2314','S'],['2612','W'],['1916','S']],'2508':[['2515','W'],['2612','W'],['2314','S']],'1911':[['1916','S'],['2218','W'],['2314','S']]};
const T3={'0512':[['0117','W'],['0319','W'],['0117','W']],'0812':[['0319','W'],['0117','W'],['0521','W']],'0212':[['0117','W'],['0113','W',1],['0319','W']],
  '0109':[['0113','W',1],['0117','W'],['0117','W']],'1014':[['0319','W'],['0521','W'],['0922','N']],'0817':[['0625','N'],['0926','N'],['0521','W']],
  '1118':[['0926','W'],['0625','W'],['1125','W']],'1219':[['0926','W'],['1125','W'],['0625','W']],'1421':[['1125','W'],['1326','W'],['0926','W']],
  '1719':[['1326','W'],['1426','N'],['1125','W']],'1316':[['0922','W'],['1125','W'],['1421','N']],'1916':[['1523','S'],['1719','S'],['2019','W']],
  '2218':[['1523','S'],['1719','S'],['2221','W']],'2314':[['1719','S'],['2019','W'],['2615','W',1]],'2515':[['2019','W'],['2221','W'],['2615','W',1]],
  '2612':[['2518','W'],['2019','W'],['2614','W',1]]};
T3['0112']=T3['0212']; // sauvegardes d'avant la correction de l'hex de Verviers
const HN=Object.fromEntries(Object.entries(TW).map(([k,v])=>[v,k]));
const hn=h=>HN[h]?`${HN[h]} (${h})`:`hex ${h}`;
const objP=a=>S.find(q=>P_(q).obj===a),cobP=c=>S.find(q=>P_(q).cobj===c);
const dirOf=q=>{const p=P_(q);return p.dirs?p.dirs[Math.min(lvOf(q),p.dirs.length-1)]:'W'};
const DIRFR={W:'ouest',N:'nord',S:'sud'};
const objTxt=a=>{const q=objP(a);if(!q||!onMap(q))return 'pas encore sur la carte';const st=PH.ost[a];
  return `${hn(q.hex)}, face ${DIRFR[dirOf(q)]} · ${st>=4?'fixé (9.15)':st===3?'3e objectif':st===2?'2e objectif':'1er objectif'}`};
const placeObj=(a,res)=>{const q=objP(a),p=P_(q);Object.assign(q,{loc:'map',hex:res[0],dx:0,dy:0,moved:false,o:topO()});
  const i=p.dirs.indexOf(res[1]);q.lv=i<0?0:i;if(res[2]){putMk('Exit.png',res[0]);(PH.exits=PH.exits||[]).push(res[0])}};
const rollObj=a=>{const q=objP(a),st=PH.ost[a]||0,r=d10(),i=r<=6?0:r<=9?1:2;let res=null;
  if(st===0)res=T1[a][i];else if(st===1)res=(T2[q.hex]||[])[i];else if(st===2)res=(T3[q.hex]||[])[i];
  if(!res){log(`Objectif de la ${ANAME[a]} : aucune table pour ${hn(q.hex)}.`);return}
  const from=onMap(q)?q.hex:null;placeObj(a,res);PH.ost[a]=st+1;
  dice(r,`Objectif de la ${ANAME[a]}${from?` (depuis ${hn(from)})`:''}`,`${hn(res[0])} face ${DIRFR[res[1]]}${res[2]?' · hex de sortie (Exit)':''}`);
  if(SC==='1'&&Object.values(PH.ost).filter(v=>v>=2).length>=2&&!PH.over){PH.over='Défaite alliée : deux objectifs d’armée ont été déplacés (18.1)';log(PH.over+'.')}
  layout()};
const objNear=a=>{const q=objP(a);if(!q||!onMap(q))return false;return S.some(s=>onMap(s)&&isG(s)&&hd(s.hex,q.hex)<=2)};
const okwObj=U=>{const ms=U.filter(onMap);let best=null;for(const a of ['6','5','7']){const q=objP(a);if(!q||!onMap(q))continue;
  const d=ms.length?Math.min(...ms.map(s=>hd(s.hex,q.hex))):99,r=+q.hex.slice(0,2);if(!best||d<best.d||d===best.d&&r<best.r)best={a,d,r}}return best&&best.a};

// ---------- paquets ----------
const init=()=>{const D={side:'A',hide:false,min:false,played:[],okwIn:false},st=SCN.start;
  const G=DATA.cards.filter(c=>c.side==='G'),A=DATA.cards.filter(c=>c.side==='A'&&c.date<=MAXD);
  D.A={deck:A.filter(c=>c.prim&&c.date<=st).map(c=>c.n),avail:A.filter(c=>!c.prim&&c.date<=st).map(c=>c.n),future:A.filter(c=>c.date>st).map(c=>c.n),okw:[],hand:[],disP:[],disS:[]};
  const g0=G.filter(c=>c.date!=='OR'&&c.date<=st),gf=G.filter(c=>c.date!=='OR'&&c.date>st&&c.date<=MAXD);
  D.G={deck:[],dis:[],future:gf.map(c=>c.n),okw:G.filter(c=>c.date==='OR').map(c=>c.n),hand:[],disP:[],disS:[],avail:[]};
  if(st===16){D.G.deck=shuffle(g0.filter(c=>!c.prim&&c.cv<4).map(c=>c.n));D.G.dis=g0.filter(c=>c.prim||c.cv>=4).map(c=>c.n)}
  else D.G.deck=shuffle(g0.map(c=>c.n));
  return D};
const prep=(D,d)=>{const P=D.A,c=DATA.cal[d];
  for(const n of [...P.hand,...P.deck])(CARD[n].prim?P.disP:P.disS).push(n);P.hand=[];P.deck=[];
  for(const q of D.played)(CARD[q.n].prim?P.disP:P.disS).push(q.n);D.played=[];
  const enter=P.future.filter(n=>CARD[n].date===d);P.future=P.future.filter(n=>CARD[n].date!==d);
  for(const n of enter)(CARD[n].prim?P.deck:P.avail).push(n);
  const drawn=pickRand(P.avail,c.a);P.avail.push(...P.disS);P.disS=[];P.deck.push(...P.disP,...drawn);P.disP=[];shuffle(P.deck);
  const G=D.G;G.deck.push(...G.dis);G.dis=[];shuffle(G.deck);const fade=d>=19?G.deck.splice(G.deck.length-c.gd,c.gd):[];G.dis.push(...fade);
  if(fade.length)log(`Initiative déclinante (4.2) : ${fade.length} carte(s) allemande(s) défaussée(s) (${fade.join(', ')}).`);
  return `Allié : ${P.deck.length} cartes en pioche${enter.length?` (${enter.length} nouvelle(s))`:''} · Allemand : ${G.deck.length} cartes${fade.length?` après ${fade.length} défausse(s)`:''}`};
const lim=()=>PH?DATA.cal[PH.day].h:4;
// Army Group B : réserves et cartes de renfort (8.2)
const release=()=>{const d=PH.day,G=K.G;let n=0;S.forEach(s=>{if(s.loc==='cal'&&isG(s)&&s.day<=d){s.loc='res';s.arr=d;n++}});
  const rc=G.future.filter(c=>CARD[c].date<=d);G.future=G.future.filter(c=>CARD[c].date>d);G.deck.push(...rc);shuffle(G.deck);layout();
  log(`Army Group B (8.2) : ${n} unité(s) allemande(s) du calendrier en réserve, ${rc.length} carte(s) de renfort mélangée(s) dans la pioche${rc.length?` (${rc.join(', ')})`:''}.`);return {n,rc}};
const drawG=()=>{const n=K.G.deck.pop();if(n===61)release();return n};
// tirage pour une tactique : la pioche épuisée est remélangée pour ce seul usage (12.38)
const drawT=()=>{const G=K.G;if(G.deck.length){const n=G.deck.pop();if(n===61)release();
    if(CARD[n].as.ret&&G.deck.length){G.deck.push(n);shuffle(G.deck)}else G.dis.push(n);return {n,ret:CARD[n].as.ret&&G.deck.includes(n)}}
  if(!G.dis.length)return null;const n=G.dis[Math.floor(hasard()*G.dis.length)];if(n===61)release();return {n,re:1}};

// ---------- formation d'une carte ----------
const formOf=(n,cm)=>{const a=CARD[n].act;if(cm&&cm.pe==='Peiper')return s=>isG(s)&&P_(s).fm.un==='Peiper';
  if(cm&&cm.pe==='150')return s=>isG(s)&&P_(s).fm.dv==='150';return s=>isG(s)&&matches(a,P_(s).fm)};
const ctrOf=(a)=>{const ms=S.filter(s=>onMap(s)&&isG(s)&&!brk(s)&&!dispG(s));
  const inA=s=>a==='B'||armyOf(s)===a||armyOf(s)==='O';const cand=ms.filter(s=>a==='B'||armyOf(s)===a);if(!cand.length)return null;
  const oq=a!=='B'&&objP(a),oh=oq&&onMap(oq)?oq.hex:null;let best=null;
  for(const g of cand){const k=ms.filter(s=>s!==g&&inA(s)&&hd(s.hex,g.hex)<=2).length,far=oh?hd(g.hex,oh):0;
    if(!best||k>best.k||k===best.k&&(a==='B'?col(g.hex)<col(best.g.hex):far>best.far))best={g,k,far}}
  return best};
const activeSet=(n,cm)=>{const a=CARD[n].act,d=PH.day;
  if(cm.ctr){const b=ctrOf(cm.ctr);if(!b)return {U:[],why:'aucune unité allemande non entre crochets sur la carte'};
    const inA=s=>cm.ctr==='B'||armyOf(s)===cm.ctr||armyOf(s)==='O';
    const M=S.filter(s=>onMap(s)&&isG(s)&&inA(s)&&hd(s.hex,b.g.hex)<=2&&!dispG(s)),co=new Set(M.map(s=>P_(s).fm.co));
    const R=S.filter(s=>s.loc==='res'&&isG(s)&&co.has(P_(s).fm.co));return {U:[...M,...R],g:b.g,k:b.k}}
  const f=formOf(n,cm);return {U:S.filter(s=>(onMap(s)&&!dispG(s)||s.loc==='res')&&f(s))}};
const armiesOf=(n,cm,U)=>{if(cm.ctr==='B')return ['6','5','7'];if(cm.ctr)return [cm.ctr];
  const set=new Set(U.map(armyOf));if(set.has('O')){set.delete('O');const o=okwObj(U);if(o)set.add(o)}return [...set].filter(a=>a!=='O')};
/** Un pas regagné tient-il dans la limite d'empilement de 6 pas (10.4) ? */
const pasPossible=s=>!onMap(s)||at(s.hex,isG).reduce((t,q)=>t+steps(q),0)-steps(s)+(P_(s).stn?P_(s).stn[lvOf(s)-1]:1)<=6;
const reducedOf=co=>S.filter(s=>isG(s)&&(onMap(s)||s.loc==='res')&&P_(s).fm.co===co&&lvOf(s)>0&&ia.ravReserve(s.id));

// ---------- impulsion allemande (8.1) ----------
const cmdTxt=(c,n)=>({sp:`Événement spécial : ${ev(c.nm)}${dr(c.d)}`,ev:`Événement de commandement : ${ev(c.nm)}${dr(c.d)}`,
  rp:`Remplacements : ${c.n} pas pour le corps${dr(c.d)} (8.12)`,one:'Activer une unité au choix (6.3)',
  act:c.ctr?`Activation ${c.ctr==='B'?'du groupe d’armées':'d’armée'} autour du centre (8.13)`:c.pe?`Activer ${c.pe==='Peiper'?'Peiper seul':'la 150e brigade seule'}${dr(c.d)} (8.14)`:`Activer la formation${dr(c.d)} (8.13)`})[c.k];
const check=(n,c)=>{const d=PH.day;if(!inD(c.d,d))return {ok:0,why:'pas aujourd’hui'};
  if(c.k==='sp'||c.k==='ev')return {ok:1};
  if(c.k==='rp'){if(noDet)return {ok:0,why:'pas de remplacements dans ce scénario'};const co=CARD[n].act.co[0],R=reducedOf(co).sort(desc);
    return R.length>=c.n?{ok:1,R:R.slice(0,c.n).map(s=>s.id)}:{ok:0,why:`${R.length} unité(s) réduite(s) dans le corps, il en faut ${c.n}`}}
  if(c.k==='act'){const r=activeSet(n,c);if(!r.U.length)return {ok:'waste',why:r.why||'aucune unité de la formation sur la carte ni en réserve'};return {ok:1,...r,U:r.U.map(s=>s.id),g:r.g&&r.g.id}}
  if(c.k==='one')return {ok:1};return {ok:0,why:'?'}};
const evalCmd=()=>{const gi=PH.gi,cm=CARD[gi.cmd].as.cmd;
  while(gi.i<cm.length){const r=check(gi.cmd,cm[gi.i]);if(r.ok){gi.r=r;gi.st='cmd';return}gi.skip[gi.i]=r.why;gi.i++}
  endCmd('Aucune commande de la carte ne s’applique.')};
const startG=()=>{const G=K.G,d=PH.day;
  if(!G.deck.length){PH.gi={st:'done',res:'La pioche allemande est vide : l’impulsion allemande est sans effet.'};return}
  const a=drawG(),b=G.deck.length?drawG():null,drawn=[a,b].filter(x=>x!=null);
  PH.gi={i:0,skip:{},st:'sel',drawn,log:[]};const gi=PH.gi; // relu dans PH : les écritures restent réactives
  const fz=d>=20&&!(PH.depot||[]).includes(d)&&SC!=='1'&&SC!=='2';
  if(fz&&b!=null){const fa=fuelOut(a,d),fb=fuelOut(b,d);
    if(fa.length&&fb.length){G.dis.push(a,b);gi.st='done';gi.fuel=[a,b];gi.res=`Pénurie de carburant sur les deux cartes (${a} : ${fa.join(', ')} · ${b} : ${fb.join(', ')}) : défaussées, l’impulsion allemande se termine sans commande (13.5).`;log(gi.res);return}
    const [x,y,fx]=fa.length?[a,b,fa]:fb.length?[b,a,fb]:[null];
    if(x!=null){G.dis.push(x);gi.fuel=[x];gi.oof=fx;gi.cmd=y;gi.sup=null;gi.why=`Carte ${x} : ${fx.join(', ')} sans carburant aujourd’hui (13.5) ; elle est défaussée et la carte ${y} devient la carte de commandement, sans carte de soutien.`;
      oof(fx);log(gi.why);evalCmd();return}}
  let cmd=a,sup=b;
  if(b!=null){const pe=(d===17||d===18)&&[a,b].includes(38);
    if(pe)cmd=38;else{const ca=CARD[a],cb=CARD[b];if(ca.prim!==cb.prim)cmd=ca.prim?a:b;else cmd=ca.cv!==cb.cv?(ca.cv>cb.cv?a:b):Math.min(a,b)}
    sup=cmd===a?b:a;gi.why=pe?`Carte 38 (Peiper / 150e) prise comme commande les 17 et 18 (8.14).`:CARD[a].prim!==CARD[b].prim?`Carte ${cmd} : principale (8.1).`:CARD[a].cv!==CARD[b].cv?`Carte ${cmd} : CV ${CARD[cmd].cv} la plus forte (8.1).`:`CV égales : numéro le plus bas, carte ${cmd} (8.1).`}
  else gi.why='Une seule carte en pioche : elle sert de carte de commandement (8.0).';
  gi.cmd=cmd;gi.sup=sup;log(`Cartes allemandes tirées : ${gi.drawn.join(' et ')} → commandement ${cmd}${sup!=null?`, soutien ${sup}`:''}.`);
  const se=sup!=null&&CARD[sup].as.cmd.find(c=>c.k==='ev'&&inD(c.d,d));if(se){gi.st='sup';gi.se=se}else evalCmd()};
const oof=fx=>{let k=0;for(const s of S)if(isG(s)&&(onMap(s)||s.loc==='res')&&(fx.includes(P_(s).fm.dv)||fx.includes(P_(s).fm.un))){s.oof=true;k++}
  log(`${k} unité(s) sans carburant aujourd’hui (13.51).`)};
const endCmd=msg=>{const gi=PH.gi;if(gi.cmd!=null&&!gi.kept)K.G.dis.push(gi.cmd);if(msg)log(`Carte ${gi.cmd} : ${msg}`);
  gi.A=null;gi.r=null;PH.cb=null;
  if(gi.sup!=null){const n=gi.sup;gi.prev=(gi.prev||[]).concat([{n:gi.cmd,res:msg}]);Object.assign(gi,{cmd:n,sup:null,i:0,skip:{},second:true,kept:false});log(`Le soutien ${n} devient la carte de commandement : deuxième impulsion (8.1, 3).`);PH.log=`Impulsion ${PH.imp} (allemande) : carte ${gi.prev.at(-1).n} exécutée ; le soutien ${n} devient la carte de commandement (deuxième commande).`;evalCmd();return}
  gi.st='done';gi.res=msg||'Commande exécutée.';PH.log=`Impulsion ${PH.imp} (allemande) terminée dans le panneau : cliquez « Fin de l’impulsion allemande ».`;gi.prev=(gi.prev||[]).concat([{n:gi.cmd,res:msg}])};

// ---------- activation (9.0) ----------
const ST=['Barrages alliés adjacents (9.0, 1)','Objectifs d’armée et de corps (9.1)','Mouvement (9.2)','Réserves sur les détachements (15.4)','Attaques (9.5)','Retour en réserve (9.6)','Positions améliorées (9.7)','Fin de la dispersion (12.9)'];
const startAct=r=>{const gi=PH.gi,cm=CARD[gi.cmd].as.cmd[gi.i];let U=r.U.map(id=>S.find(q=>q.id===id));
  // première carte OKW : toute la réserve OKW arrive (9.81)
  if(!U.some(onMap)&&U.some(s=>P_(s).fm.co==='OKW')&&!S.some(s=>onMap(s)&&isG(s)&&P_(s).fm.co==='OKW'))U=S.filter(s=>s.loc==='res'&&isG(s)&&P_(s).fm.co==='OKW');
  const f=cm.ctr?s=>r.g&&hd(s.hex,unite(r.g).hex)<=2&&(cm.ctr==='B'||armyOf(s)===cm.ctr||armyOf(s)==='O'):formOf(gi.cmd,cm);
  const ar=armiesOf(gi.cmd,cm,U),co=[...new Set(U.map(s=>P_(s).fm.co))].filter(c=>['LXVII','LXVI','LXXX'].includes(c));
  S.forEach(q=>q.moved=false);undo.length=0;
  gi.A={u:U.map(s=>s.id),fait:{},disp:S.filter(s=>onMap(s)&&isG(s)&&dispG(s)&&f(s)).map(s=>s.id),g:r.g,ctr:cm.ctr||null,stage:0,ar,co,obj:{},att:{},chk:{},opt:{},stay:{},dep:{},big:!!cm.ctr,pe:cm.pe||null};gi.st='act';
  if(!U.some(onMap)){gi.A.only=1}
  corpsObj();
  log(`Activation de ${U.length} unité(s) (${U.filter(onMap).length} sur la carte, ${U.filter(s=>s.loc==='res').length} en réserve).`);layout()};
const A_=()=>PH.gi&&PH.gi.A;
const actU=()=>{const A=A_();return A?A.u.map(id=>S.find(q=>q.id===id)).filter(Boolean):[]};
const infOK=s=>{const t=typ(s);return t==='I'||PH.day>=23&&t==='M'||PH.a7&&armyOf(s)==='7'};
const advH=h=>nb(h).filter(x=>at(x,isA).length);
const objFor=s=>{const A=A_(),c=P_(s).fm.co;if(PH.cob[c]==='on')return {k:'c',q:cobP(c)};
  let a=armyOf(s);if(a==='O')a=A&&A.ctr&&A.ctr!=='B'?A.ctr:okwObj([s]);const q=a&&objP(a);return q&&onMap(q)?{k:'a',a,q}:null};

// ---------- attaque : test (9.5) ----------
const MARG={1:'si seul défenseur d’élite, ou seul défenseur blindé',2:'si moins de 1,5:1, ou défenseur dans un bourg sans PV',3:'si moins de 1,5:1, ou attaque depuis un seul hex',
  4:'si moins de 2:1, ou seul défenseur blindé',5:'si moins de 2:1, ou seul défenseur d’élite',6:'si moins de 2:1, ou défenseur dans un bourg',7:'si moins de 3:1, ou attaque depuis un seul hex',
  8:'si moins de 3:1',9:'si moins de 3:1',10:'si moins de 4:1'};
const atkCalc=(lead,th)=>{const A=A_(),U=actU(),d=PH.day;const G=U.filter(s=>onMap(s)&&!A.att[s.id]&&nb(s.hex).includes(th)&&!unsupOOS(s)&&!aSec(s)&&!dispG(s));
  const sup=PH.gi.sup!=null?gtac(PH.gi.sup,d).T:[];
  const AC=sup.includes('Assault Coordination')?S.filter(s=>onMap(s)&&isG(s)&&!A.u.includes(s.id)&&nb(s.hex).includes(th)&&!dispG(s)):[];
  const D=at(th,isA);const o=(A.opt||{})[th]||{};
  const R=U.filter(s=>s.loc==='res'&&(o.res||{})[s.id]);
  let gs=[...G,...AC,...R].reduce((t,s)=>t+str(s),0);if(o.riv)gs=Math.floor(gs/2);
  let ds=D.reduce((t,s)=>t+str(s),0);if(o.city)ds*=2;
  const ip=hasMk(th,'Improved_Position_Allied.png'),dis=hasMk(th,'Dispursed_Allied.png','Low_Supply_Allied.png','Out_Of_Supply_Allied.png'),iso=hasMk(th,'Isolated_Allied.png');
  const adjS=nb(th).some(h=>at(h,isA).length&&!hasMk(h,'Low_Supply_Allied.png','Out_Of_Supply_Allied.png','Isolated_Allied.png'));
  const mods=[['forest','en forêt',+1,o.forest],['ip','en position améliorée',+1,o.ip??ip],['adj','adjacent à une unité alliée ravitaillée',+1,o.adj??adjS],['clear','en terrain clair',-1,o.clear],['dis','dispersé ou mal ravitaillé',-1,o.dis??dis]];
  for(const m of mods)if(m[3])ds+=m[2];ds=Math.max(1,ds);
  const ratio=gs/ds,hexes=new Set([...G,...AC].map(s=>s.hex)).size;
  const elD=o.eld,onlyArm=D.length&&D.every(s=>typ(s)==='A'),town=TOWNH.has(th);
  const dm=(d===16?1:0)+(o.elA&&!elD?1:0)+(A.big?1:0)+(o.tac?1:0);
  const allLow=[...G].length&&G.every(s=>hasMk(s.hex,'Low_Supply_German.png'));
  return {G,AC,R,D,gs,ds,ratio,mods,hexes,onlyArm,town,dm,iso,allLow,o,sup}};
const unsupOOS=s=>s.sup>1||hasMk(s.hex,'Out_Of_Supply_German.png','Isolated_German.png');
const leads=()=>{const A=A_();return actU().filter(s=>onMap(s)&&!A.att[s.id]&&steps(s)>=2&&!unsupOOS(s)&&!dispG(s)&&!aSec(s)&&advH(s.hex).some(h=>!A.chk[h])).sort(asc)};
const fmtR=r=>r>=1?`${(Math.floor(r*10)/10).toString().replace('.',',')}:1`:`1:${(Math.ceil(10/r)/10).toString().replace('.',',')}`;
const decide=c=>{if(c.iso)return {k:'go',t:'tous les défenseurs sont isolés : l’attaque a lieu'};if(c.ratio>=4)return {k:'go',t:'rapport d’au moins 4:1 : l’attaque a lieu'};
  if(c.ratio<1)return {k:'no',t:'rapport inférieur à 1:1 : attaque annulée'};if(c.ratio<3&&c.allLow)return {k:'no',t:'moins de 3:1 et tous les attaquants mal ravitaillés : annulée'};
  return {k:'roll',t:`entre 1:1 et 4:1 : jet de dé sur la table des attaques marginales${c.dm?` (−${c.dm})`:''}`}};
const marg=(c,r)=>{const m=r-c.dm,R=c.ratio,o=c.o;if(m<=0)return [true,'0 ou moins : l’attaque a lieu'];
  const one=c.hexes<=1,el=!!o.eld;
  const t={1:el||c.onlyArm,2:R<1.5||c.town&&!o.vp,3:R<1.5||one,4:R<2||c.onlyArm,5:R<2||el,6:R<2||c.town,7:R<3||one,8:R<3,9:R<3,10:R<4}[Math.min(10,m)];
  return [!t,`${Math.min(10,m)} : annulée ${MARG[Math.min(10,m)]} → ${t?'annulée':'l’attaque a lieu'}`]};

// ---------- phases ----------
const enter=()=>{const d=PH.day,c=DATA.cal[d];
  if(d===16&&PH.ph<3){PH.ph=3;PH.imp=1;startImp();return true}
  if(PH.ph===0){let n=0;S.forEach(s=>{if(s.loc==='cal'&&isA(s)&&s.day===d){s.loc='res';s.arr=d;n++}});layout();
    const late=d>=18?S.filter(s=>s.loc==='res'&&isA(s)&&s.day&&s.day<=d-2).length:0;
    const meuse=!PH.okw&&S.some(s=>s.loc==='okw'),okw=meuse&&S.some(s=>onMap(s)&&isG(s)&&(bordeMeuse(s.hex)||ouestMeuse(s.hex)));if(okw)okwrel();
    note2(`Phase des réserves : ${n} renfort(s) allié(s) du ${d} passent dans la case des réserves ; les renforts allemands restent sur le calendrier jusqu’à la carte Army Group B (8.2).`+(late?` ${late} réserve(s) alliée(s) retardée(s) peuvent être déployées sans carte (7.3).`:'')+(okw?' Une unité allemande est à la Meuse : la réserve OKW est libérée (9.8).':''));return true}
  if(PH.ph===1){let msg='';if(!PH.prepDay||PH.prepDay<d)msg=prep(K,d);else msg=`Allié : ${K.A.deck.length} cartes · Allemand : ${K.G.deck.length}`;
    PH.prepDay=d;const P=K.A;while(P.hand.length<lim()&&P.deck.length)P.hand.push(P.deck.pop());renderCards();renderPlayed();
    note2(`Paquets du ${d} préparés. ${msg}. Main initiale tirée (${P.hand.length} cartes).`);return true}
  if(PH.ph===2){const P=K.A;if(!P.hand.length&&P.deck.length){while(P.hand.length<lim()&&P.deck.length)P.hand.push(P.deck.pop());renderCards();log(`Main initiale tirée (${P.hand.length} cartes).`)}
    ia.phaseRavitaillement();
    note2(`Phase de ravitaillement (13.0) :${d>=18&&!noDet?' détachements allemands générés (15.5),':''} ravitaillement ${d>=19?'des deux camps':'des unités alliées et des barrages'} vérifié par la table (détail dans le journal du panneau IA). Interdiction aérienne : vous pouvez jouer un événement Airpower de votre main (5.1).`);return true}
  if(PH.ph===3){PH.imp=1;startImp();return true}
  if(PH.ph===4){oublier();PH.cbt=null;PH.trace=[];table.viderTasse();ia.finDeJour();let k=0;
    for(const q of S)if(onMap(q)&&['Dispursed_German.png','Dispursed_Allied.png','Out_Of_Fuel.png'].includes(P_(q).img)){pullMk(q);k++}
    const r=verd();if(!PH.over&&r.end)PH.over=r.txt;
    note2(`Fin du ${d} : jetons remis dans la tasse, ${k} marqueur(s) Dispersé / Sans carburant retiré(s). ${PH.vp} PV allemands. `+(PH.over?`${PH.over}. ${r.rule||''}`:'Pas de décision ce jour, la partie continue.'));return true}
  return false};
const startImp=()=>{const sd=impSide(PH.imp);S.forEach(q=>q.moved=false);undo.length=0;layout();highlight(null);PH.np=0;PH.cb=null;PH.bonus=null;ia.nouvelleImpulsion();oublier();
  if(sd==='G'){startG();const gi=PH.gi;note2(`Impulsion ${PH.imp} (allemande) : ${gi.st==='done'?gi.res:`commande ${gi.cmd}${gi.sup!=null?`, soutien ${gi.sup}`:''}. « Étape suivante » dans le panneau la fait jouer.`}`)}
  else{PH.gi=null;const s16=PH.day===16?' Le 16 : unités non mécanisées limitées à un hex, pas de destruction de pont par Engineers ni d’Artillery (4.12).':'';
    note2(`Impulsion ${PH.imp} (alliée)${PH.last?' — dernière de la journée':''} : jouez une carte de votre main (double-clic) ou passez, puis « Fin de votre impulsion ».${s16}`)}};
const next=()=>{const d=PH.day;
  if(combatEnCours()){note2('Terminez d’abord le combat en cours dans le panneau IA.');return}
  if(impSide(PH.imp)==='G'){const gi=PH.gi;
    if(gi&&gi.st!=='done'&&!gi.force){gi.force=1;note2('L’impulsion allemande n’est pas terminée dans le panneau IA. Cliquez à nouveau pour la clore quand même.');return}
    if(gi&&gi.st!=='done'){if(gi.cmd!=null)K.G.dis.push(gi.cmd);if(gi.sup!=null)K.G.dis.push(gi.sup)}
    log(`Impulsion allemande ${PH.imp} terminée.`);PH.gi=null;if(!K.G.deck.length)PH.last=true;PH.imp++;startImp();return}
  const P=K.A;let k=0;while(P.hand.length<lim()&&P.deck.length){P.hand.push(P.deck.pop());k++}renderCards();
  if(K.played.length){for(const q of K.played)(CARD[q.n].prim?P.disP:P.disS).push(q.n);K.played=[];renderPlayed();highlight(null)}
  PH.lastAct=PH.curAct||null;PH.curAct=null;
  log(`Impulsion alliée ${PH.imp} terminée${k?` ; ${k} carte(s) tirée(s)`:''}.`);
  if(!K.G.deck.length){PH.last=false;PH.ph=4;enter();return}
  PH.imp++;startImp()};
const newDay=()=>{PH.cbt=null;PH.gi=null;PH.last=false;PH.cb=null;PH.np=0;PH.lastAct=null;PH.curAct=null};
// textes de la barre de phase : bouton « suivant » et intitulé de l'impulsion
const bar=()=>{const o={};if(PH.ph===3&&PH.imp){o.next=impSide(PH.imp)==='G'?'Fin de l’impulsion allemande':'Fin de votre impulsion';
    o.phase=`${PH.day} déc. 1944 · IV. Commandement · impulsion ${PH.imp} (${impSide(PH.imp)==='G'?'allemande':'alliée'}) · pioche allemande ${K.G.deck.length}`}
  else if(PH.ph===2)o.next='Phase de commandement';else if(PH.ph<0)o.next=SC==='5'?'Commencer':'Commencer le 16 décembre';
  return o};
const played=n=>{if(PH.ph!==3||!PH.imp||impSide(PH.imp)!=='A')return;PH.np=(PH.np||0)+1;const a=CARD[n].act;Object.assign(PH,{cibles:[],recul:[],ontAttaque:[],bonus:a.t==='army'||a.t==='all'?n:null}); // nouvelle activation : attaques de nouveau permises (12.1)

  if(PH.np===1){PH.curAct=a.lbl;if(PH.lastAct&&PH.lastAct===a.lbl)ui.dlog+=` Attention (6.4) : ${a.lbl} a été activée à l’impulsion alliée précédente.`}};

// ---------- victoire (17–18, perspective alliée) ----------
const verd=()=>{const d=PH.day,v=PH.vp,c=DATA.cal[d],sc=SC;
  if(PH.over)return {end:true,txt:PH.over};
  if(sc==='1')return {end:true,txt:v>=6?'Défaite tactique alliée':'Victoire tactique alliée',rule:'6 PV ou plus : défaite tactique ; 5 ou moins : victoire tactique (18.1).'};
  if(sc==='2'){if(d<18)return {end:false};return {end:true,txt:v>=21?'Défaite opérationnelle alliée':v>=12?'Défaite tactique alliée':v>=7?'Victoire tactique alliée':'Victoire opérationnelle alliée',rule:'≥ 21 défaite op. · 12–20 défaite tact. · 7–11 victoire tact. · ≤ 6 victoire op. (18.2).'}}
  const cal_=()=>{if(!c.vp)return null;const [w,wl,l,ll]=c.vp;if(v<w)return `Victoire ${wl} alliée`;if(d===29?v>=l:v>l)return `Défaite ${ll} alliée`;return null};
  if(sc==='3'){if(d===20){const r=cal_();return r?{end:true,txt:r,rule:'Seuils du calendrier du 20 (18.3).'}:{end:false}}if(d<21)return {end:false};
    const t=v>=48?'Défaite stratégique alliée':v>=38?'Défaite opérationnelle alliée':v>=30?'Défaite tactique alliée':v>=24?'Victoire tactique alliée':v>=18?'Victoire opérationnelle alliée':'Victoire stratégique alliée';
    return {end:true,txt:t,rule:'Table du 21 décembre (18.3).'}}
  if(sc==='4'){if(d<20)return {end:false};const r=cal_();return r?{end:true,txt:r,rule:'Seuils du calendrier (18.4).'}:{end:false}}
  if(sc==='5'){if(v>=35)return {end:true,txt:'Défaite opérationnelle alliée',rule:'35 PV ou plus (18.5).'};
    if(d>=24&&v<=15)return {end:true,txt:'Victoire opérationnelle alliée',rule:'15 PV ou moins à partir du 24 (18.5).'};
    if(d>=28)return {end:true,txt:v>=25?'Défaite tactique alliée':v>=21?'Match nul':'Victoire tactique alliée',rule:'≥ 25 défaite tact. · 21–24 nul · ≤ 20 victoire tact. (18.5).'};return {end:false}}
  return {end:false}};
/** Résumé du jour pour le calendrier (affiché par JourCalendrier.vue). */
const jourCalendrier=d=>{const c=DATA.cal[d];
  const vt=SC==='4'||SC==='3'&&d===20?(c.vp?`Fin de journée : moins de ${c.vp[0]} PV = victoire ${c.vp[1]} alliée · ${d===29?'au moins':'plus de'} ${c.vp[2]} PV = défaite ${c.vp[3]} alliée.`:''):
    {'1':'Le 16 au soir : 6 PV ou plus = défaite tactique alliée, sinon victoire tactique. Défaite immédiate si deux objectifs d’armée sont déplacés (18.1).',
     '2':'Le 18 au soir : ≥ 21 défaite op. · 12–20 défaite tact. · 7–11 victoire tact. · ≤ 6 victoire op. (18.2).',
     '3':'Le 21 au soir : ≥ 48 défaite strat. · 38–47 op. · 30–37 tact. · 24–29 victoire tact. · 18–23 op. · ≤ 17 strat. (18.3).',
     '5':'Chaque soir : 35 PV ou plus = défaite opérationnelle ; dès le 24, 15 ou moins = victoire opérationnelle ; le 28 : ≥ 25 défaite tact., 21–24 nul, ≤ 20 victoire tact. (18.5).'}[SC]||'';
  return {jour:d,victoire:vt,regles:c.k,
    faits:[{txt:`artillerie fixe allemande : ${c.far}`},{txt:`défausses allemandes (initiative déclinante) : ${c.gd}`},{txt:`cartes suppl. alliées : ${c.a}`},{txt:'main alliée : ',fort:c.h},
      ...((PH.depot||[]).includes(d)?[{txt:'',fort:'dépôt de carburant : pas de contrôle de carburant'}]:[])]}};

// ---------- mise en place (3.0, 18.5) ----------
const dealSetup=()=>{const deck=shuffle(DATA.setup.map(c=>c.n)),pil={};const CO=['ISS','LXVII','LXVI','LVIII','XLVII','LXXXV','LXXX'];
  const byN=Object.fromEntries(DATA.setup.map(c=>[c.n,c]));
  while(deck.length){const n=deck.pop(),c=byN[n];(pil[c.co]=pil[c.co]||[]).push(n);if(CO.every(k=>pil[k])&&Object.values(pil).some(p=>p.length>=3))break}
  return CO.map(k=>({co:k,p:(pil[k]||[]).slice().reverse()}))};
const setup=()=>{Object.assign(PH,{alog:[],dice:[],gi:null,last:false,np:0,ost:{'6':0,'5':0,'7':0},cob:{},depot:[],a7:false,lastAct:null,curAct:null,villes:SC==='5'?null:{},ponts:{},cbt:null,trace:[],meuse:false,meuse10:false,elimA:SC==='5'?null:0,wwA:[],ravJour:null,bonus:null});oublier();
  if(SC==='5'){Object.assign(PH.ost,{'6':3,'5':2,'7':3});PH.cob={LXVII:'on',LXVI:'on',LXXX:'on'};PH.depot=[];
    const G=K.G;for(const n of [38,56,62,66,39,50]){const i=G.deck.indexOf(n);if(i>=0)G.deck.splice(i,1)}G.dis.push(38,56,62,66);shuffle(G.deck);
    const A=K.A;const drawn=pickRand(A.avail,8);A.deck.push(...drawn);shuffle(A.deck);while(A.hand.length<7&&A.deck.length)A.hand.push(A.deck.pop());PH.prepDay=22;
    PH.ph=3;PH.imp=1;PH.gi={i:0,skip:{},st:'sel',drawn:[39,50],cmd:39,sup:50,why:'Crisis at the Meuse : cartes 39 (commandement) et 50 (soutien) déjà en place (18.5).'};ia.synchro();evalCmd();
    log('Crisis at the Meuse : cartes 38, 56, 62 et 66 défaussées ; 39 en commandement, 50 en soutien ; main alliée de 7 cartes (18.5).');
    PH.log='Crisis at the Meuse : la partie commence par l’impulsion allemande. « Étape suivante » dans le panneau la fait jouer.'}
  else{const A=K.A,c=DATA.cal[16];const drawn=pickRand(A.avail,c.a);A.deck.push(...drawn);shuffle(A.deck);while(A.hand.length<c.h&&A.deck.length)A.hand.push(A.deck.pop());PH.prepDay=16;
    PH.su=dealSetup();PH.suDone=false;
    PH.log=`Mise en place de ${SCN.name} (solo allié) : ${PH.su.reduce((t,x)=>t+x.p.length,0)} cartes de mise en place tirées, ${K.G.deck.length} cartes allemandes en pioche et ${K.G.dis.length} en défausse. Ajustez les positions selon les cartes de mise en place du panneau, puis « Commencer le 16 décembre ».`}};
const dep=s=>{const A=A_();if(A&&isG(s))A.dep[s.id]=1};
const replier=s=>{const A=A_();if(A)delete A.dep[s.id]};

// ---------- l'IA joue son impulsion ----------
/** Objectif d'armée d'une unité : hex, direction du marqueur et armée. */
const objectifDe=s=>{let a=armyOf(s);const A=A_();if(a==='O')a=A&&A.ctr&&A.ctr!=='B'?A.ctr:okwObj([s]);const q=a&&objP(a);
  return q&&onMap(q)?{hex:q.hex,dir:dirOf(q)[0],armee:a}:{}};
/** Une unité de l'armée entre dans son objectif : le troisième est définitif (9.15). */
const atteint3=a=>{if(PH.ost[a]!==3)return false;if(a==='7'){PH.a7=true;PH.ost[a]=4;log('7e Armée : 3e objectif atteint, méthodes 1 à 9 seulement et toutes ses unités comptent comme infanterie (9.15).')}
  else{objP(a).hex='0139';PH.ost[a]=4;log(`3e objectif atteint : celui de la ${ANAME[a]} passe en 0139 (9.15).`)}return true};
const atteintObjectif=(s,h)=>{const a=armyOf(s),q=objP(a);if(q&&onMap(q)&&q.hex===h)atteint3(a)};
/** Étape 2 d'une activation : place ou déplace les objectifs des armées activées (9.11). Vrai si l'un d'eux a changé. */
const verifierObjectifs=s=>{const A=A_();let k=0;for(const a of A.ar){const st=PH.ost[a]||0,q=objP(a);A.obj[a]='vérifié';
    if(st===0||st<3&&onMap(q)&&(objNear(a)||ia.aPorteeDe(s,q.hex))){rollObj(a);k++}
    else if(st===3&&at(q.hex,x=>isG(x)&&armyOf(x)===a).length&&atteint3(a))k++}
  return k>0};
const ia=creerIaAllemande(table,{log,dice,short,sansDetachements:noDet,objectif:objectifDe,corps:c=>cobP(c).hex,tactiques:gtac,drawT,matches,atteintObjectif,verifierObjectifs,reserveDefense:(n,D)=>reserveDefense(n,D),decide:c=>decide(c),marg:(c,r)=>marg(c,r),fmtR:r=>fmtR(r),hn:h=>HN[h]?`${HN[h]} (${h})`:h});
/** Commande en cours, jouée par la table ; un événement reste au joueur. */
const jouerCommande=()=>{const gi=PH.gi,c=CARD[gi.cmd].as.cmd[gi.i];
  if(c.k==='rp'){const l=[];for(const s of reducedOf(CARD[gi.cmd].act.co[0]).sort(desc))if(l.length<c.n&&pasPossible(s)){s.lv=lvOf(s)-1;l.push(short(s))}
    return endCmd(`remplacements : ${l.join(' et ')||'aucun pas possible (empilement)'}${l.length?' regagne'+(l.length>1?'nt':'')+' un pas':''} (16.2).`)}
  if(gi.r.ok==='waste')return endCmd(`activation gaspillée (${gi.r.why}).`);
  startAct(gi.r)};
const remplacer_=ids=>{let k=0;for(const s of unites(ids))if(lvOf(s)>0){s.lv=lvOf(s)-1;k++}endCmd(`remplacements : ${k} pas regagné(s) (16.2).`)};
const finActivation=()=>{const n=Object.keys(A_().att).length;endCmd(`activation terminée${n?` (${n} unité(s) ont attaqué)`:''}.`)};
const enG=()=>PH.ph===3&&PH.imp>0&&impSide(PH.imp)==='G'&&!!PH.gi;
const attendEvenement=()=>enG()&&(PH.gi.st==='sup'||PH.gi.st==='cmd'&&/^(sp|ev|one)$/.test(CARD[PH.gi.cmd].as.cmd[PH.gi.i].k));
const combatEnCours=()=>!!PH.cbt&&PH.cbt.st!=='fini';
/** L'IA peut-elle continuer seule ? Non pendant un combat à décider, un événement à appliquer, ou une fois l'impulsion finie. */
const peutContinuer=()=>enG()&&!PH.over&&!combatEnCours()&&!attendEvenement()&&PH.gi.st!=='done';
const pas1=()=>{if(PH.gi.st==='cmd'){ia.fermerCombat();jouerCommande()}else if(!ia.pasActivation())finActivation()};
// instantanés pour annuler une étape de l'IA (en mémoire seulement)
const instantanes=[];
const memoriser=()=>{instantanes.push(JSON.stringify([S,K,PH,table.C]));if(instantanes.length>40)instantanes.shift();ui.iaAnnulables=instantanes.length;undo.length=0};
function oublier(){instantanes.length=0;ui.iaAnnulables=0}
const montrer=()=>{const l=PH.trace||[],x=l.length&&l[l.length-1].id;if(x&&unite(x)?.loc==='map')table.centrerSur(x);else if(PH.cbt)focus(PH.cbt.def.concat(PH.cbt.att).find(i=>unite(i)?.loc==='map'))};
/** Tactiques alliées jouables ce jour : une entrée par carte, plus le bonus d'une activation d'armée (12.33, 12.34). */
const JOKER=['Airpower','Artillery','Assault Coordination','Engineers','Reinforce Battle','Tank Battalion'];
const tactiquesA=defense=>{const joker=(defense?[...JOKER.filter(x=>x!=='Assault Coordination'),'Bug Out','Screen']:JOKER).map(nm=>({lbl:nm,nms:[nm]}));
  const l=K.A.hand.map(n=>{const a=CARD[n].act.t,T=(CARD[n].tac||[]).filter(x=>inD(x.d,PH.day)).map(x=>x.nm);return {n,l:a==='army'||a==='all'?joker:T.length?[{lbl:T.join(' et '),nms:T}]:[]}}).filter(x=>x.l.length);
  return !defense&&PH.bonus?[{n:null,l:joker},...l]:l};
/** État d'un pion pour ses pastilles et son menu ; null hors unité. */
const etatDe=s=>P_(s).mk||!P_(s).fm?.sd?null:{sd:P_(s).fm.sd,disp:!!s.disp,oof:!!s.oof,sup:s.sup||0};

// ---------- lecture pour le panneau (composants Vue de components/ia/allemande) ----------
const unite=id=>S.find(q=>q.id===id);
const unites=ids=>(ids||[]).map(unite).filter(Boolean);
const lieu=s=>s.loc==='map'?'hex '+s.hex:s.loc==='res'?'case des réserves':s.loc==='cal'?'calendrier du '+s.day:s.loc;
/** Textes d'une ligne d'unité : numéro de sélection, nom, emplacement et potentiel. */
const ligne=s=>({num:two(sel(s)),nom:short(s),detail:`${lieu(s)} · pot. ${str(s)}${brk(s)?' [ ]':''}`});
/** Commandes d'une carte allemande, avec leur état pendant l'impulsion en cours. */
const commandes=n=>{const gi=PH.gi,me=!!gi&&gi.cmd===n;return CARD[n].as.cmd.map((c,i)=>({txt:cmdTxt(c,n),pourquoi:me&&gi.skip[i]||'',
  etat:!me?'':gi.skip[i]?'skip':i!==gi.i?'':gi.st==='cmd'?'cur':gi.st==='act'||gi.st==='done'?'done':''}))};
/** Pions en surbrillance sur la carte. */
const actifs=()=>{if(PH.cbt)return [...PH.cbt.att,...PH.cbt.def];const gi=PH.gi;if(!gi)return [];if(gi.st==='act')return gi.A.u;return gi.st==='cmd'&&gi.r&&gi.r.U||[]};
const etat=()=>`pioche ${K.G.deck.length} · déf. ${K.G.dis.length} · à venir ${K.G.future.length}`;
const focus=id=>{const s=unite(id);if(!s||!onMap(s))return;table.centrerSur(id)};
const SETUP=Object.fromEntries(DATA.setup.map(c=>[c.n,c]));
const surCarte=()=>actU().filter(onMap);
/** Cartes de la main qui portent Airpower (5.1). */
const cartesAirpower=()=>K.A.hand.filter(n=>(CARD[n].sc||[]).concat(CARD[n].ev||[]).some(x=>x&&x.nm==='Airpower'&&inD(x.d,PH.day))||/Airpower/.test(JSON.stringify(CARD[n].tac||[])));

// étape 1 : barrages alliés adjacents aux unités actives
const barrages=()=>{const M=surCarte();return S.filter(q=>onMap(q)&&P_(q).img==='Roadblock.png'&&M.some(s=>nb(s.hex).includes(q.hex)||s.hex===q.hex))};
// étape 2 : objectifs
const objectifsArmee=()=>{const A=A_();return A.ar.map(a=>{const q=objP(a);return {a,q,nom:ANAME[a],txt:objTxt(a),st:PH.ost[a]||0,proche:objNear(a),fait:A.obj[a],pose:onMap(q)}})};
const objectifsCorps=()=>A_().co.map(c=>{const q=cobP(c),st=PH.cob[c];return {c,st,hex:q.hex,reste:st==='on'&&S.some(s=>onMap(s)&&isA(s)&&hd(s.hex,q.hex)<=3)}});
// étape 3 : mouvement, méthodes dans l'ordre
const aBouge=s=>!!(s.moved||A_().stay[s.id]);
const noteMouvement=s=>{const o=objFor(s);return `${typ(s)==='I'?'infanterie':typ(s)==='M'?'mécanisée':'blindée'}${o?` · obj. ${o.k==='c'?'de corps '+o.q.hex:o.q.hex+' '+DIRFR[dirOf(o.q)]}`:''}${s.moved?' · a bougé':A_().stay[s.id]?' · reste':''}`};
const mouvement=()=>{const d=PH.day,M=surCarte();
  const CO=M.filter(s=>PH.cob[P_(s).fm.co]==='on'),UNS=M.filter(s=>unsup(s)&&!CO.includes(s)),N=M.filter(s=>!CO.includes(s)&&!UNS.includes(s)),INF=N.filter(infOK);
  const m=(k,o,t,arr,x='')=>({k,o,t,x,u:arr.filter(s=>!aBouge(s)).sort(o==='▼'?desc:asc)}),L=[];
  if(CO.length)L.push(m('Corps','▲','Objectif de corps : vers l’unité alliée la plus proche à 3 hex de l’objectif, adjacente si possible (9.23)',CO));
  L.push(m('1','▲▼','Spéciaux : a ▲ sortir de la carte · b ▲ adjacent à la Meuse'+(PH.meuse?' (déjà fait)':'')+' · c ▼ hex PV allié vide',N),
    m('2','▲','Plus près de l’objectif et adjacent à un hex PV allié',N),
    m('3','▼','Provoquer un encerclement (unités non entre crochets)',N.filter(s=>!brk(s))));
  if(d>=19)L.push(m('4','▼','Ouvrir une ligne de ravitaillement',N));
  if(PH.a7)L.push({k:'a7',note:'7e Armée au 3e objectif : méthodes 1 à 9 seulement, toutes ses unités comptent comme infanterie (9.15).'});
  L.push(m('5','▲','Infanterie : adjacente à un hex PV allié',INF,d>=23?'infanterie mécanisée comprise':'infanterie non mécanisée'),
    m('6','▼','Infanterie : entrer dans un bourg vide',INF),
    m('7','▼','Infanterie : adjacente à une unité ou un bourg allié sans infanterie allemande',INF),
    m('8','▼','Infanterie : rejoindre un bourg tenu par des blindés allemands',INF));
  if(d>=18&&!noDet)L.push(m('9','▼','Infanterie : relever un détachement',INF));
  L.push(m('10–13','▲','Une unité à la fois : 10 suivre les flèches (mouvement prolongé dès le 17) · 11 plus près de l’objectif (3:1) · 12 infiltration · 13 adjacente à une unité alliée',N));
  if(UNS.length)L.push(m('Non rav.','','Méthode 1 seulement, puis vers le ravitaillement le plus proche après les autres (9.25)',UNS));
  return {methodes:L,unites:M.sort(asc),reste:M.filter(s=>!aBouge(s)).length}};
const division=s=>P_(s).fm.dv||P_(s).fm.co;
// étape 4 : réserves sur les détachements (15.4)
const releve=()=>({R:actU().filter(s=>s.loc==='res'&&!brk(s)&&(PH.day>=21||typ(s)==='I')&&!aSec(s)).sort(desc),
  detachements:S.filter(q=>onMap(q)&&P_(q).img==='German_Detachment.png'&&!nb(q.hex).some(h=>at(h,s=>isG(s)&&!brk(s)).length)&&!at(q.hex,isG).length)});
// étape 5 : test d'attaque de l'unité de tête (9.5)
const reservesPlacables=()=>actU().filter(s=>s.loc==='res'&&!aSec(s)).sort(asc);
const attaque=()=>{const A=A_(),s=leads()[0];if(!s)return null;
  const cibles=advH(s.hex).filter(x=>!A.chk[x]).map(th=>({th,c:atkCalc(s,th)})).sort((a,b)=>b.c.ratio-a.c.ratio);
  const {th,c}=cibles.find(x=>x.th===A.tgt)||cibles[0];
  return {s,cibles,th,c,decision:decide(c),res:A.res&&A.res.th===th?A.res:null}};
// étape 6 : retour en réserve (9.6)
const retours=()=>{const A=A_();return surCarte().filter(s=>!s.moved&&!A.att[s.id]&&!A.dep[s.id]&&advH(s.hex).length).sort(asc)
  .map(s=>({s,pas:at(s.hex,isG).filter(q=>q!==s).reduce((t,q)=>t+steps(q),0)}))};
// étape 7 : positions améliorées (9.7) ; étape 8 : dispersion (12.9)
const hexActifs=()=>[...new Set(surCarte().map(s=>s.hex))];
const hexAmeliorables=()=>{const A=A_();return hexActifs().filter(h=>{const st=at(h,isG).filter(s=>A.u.includes(s.id));
  return st.length&&st.every(s=>!s.moved&&!A.att[s.id]&&!A.dep[s.id])&&!TOWNH.has(h)&&!hasMk(h,'Improved_Position_German.png')&&!st.every(s=>dispG(s)||unsupOOS(s))})};
const hexDisperses=()=>hexActifs().filter(h=>hasMk(h,'Dispursed_German.png'));
/** Marqueurs de la réserve : le premier pion disponible de chaque sorte. */
const reserveMarqueurs=()=>DATA.pool.map(x=>({...x,q:S.find(s=>s.loc==='pool'&&P_(s).pool===x.img)}));

// ---------- défense allemande (12.22) ----------
/** Réserves qui peuvent être le défenseur non détecté : même division, puis même corps, puis numéro croissant. */
const reserveDefense=(n,D)=>{const a=CARD[n].act,m=D.find(s=>matches(a,P_(s).fm));if(!m)return [];const f=P_(m).fm;
  const ok=a.t==='all'?s=>armyOf(s)===armyOf(m):s=>matches(a,P_(s).fm),pr=s=>P_(s).fm.dv===f.dv?0:P_(s).fm.co===f.co?1:2;
  return S.filter(s=>s.loc==='res'&&isG(s)&&!aSec(s)&&ok(s)).sort((x,y)=>pr(x)-pr(y)||asc(x,y))};
const defDraw=th=>{const D=at(th,isG);if(!D.length){ui.dlog=`Aucune unité allemande en ${th}.`;return}
  if(D.some(s=>P_(s).fm.un==='VDH'||/VDH/.test(P_(s).name))){PH.cb=null;ui.dlog='Von der Heydte : pas de carte allemande (12.37).';return}
  const r=drawT();if(!r){ui.dlog='Plus aucune carte allemande.';return}const n=r.n,a=CARD[n].act,d=PH.day,{T,big}=gtac(n,d);
  const m=D.find(s=>matches(a,P_(s).fm)),st=D.reduce((t,s)=>t+steps(s),0),R=m&&st<4?reserveDefense(n,D).slice(0,1):[];
  PH.cb={n,mode:'def',T,big,re:r.re,ret:r.ret,match:m&&st<4?short(m):null,R:R.map(s=>s.id),th};
  log(`Défense allemande en ${th} : carte ${n} (${lbl(n)}) · ${T.join(' + ')||'aucune tactique'}${R.length?` · défenseur non détecté possible : ${short(R[0])}`:''}.`)};

const corpsObj=()=>{const A=A_();for(const c of A.co){const q=cobP(c);
  if(!PH.cob[c]){const hx0={LXVII:'0506',LXVI:'1106',LXXX:'2505'}[c];Object.assign(q,{loc:'map',hex:hx0,dx:0,dy:0,moved:false,o:topO()});PH.cob[c]='on';log(`Objectif du ${c} Corps placé en ${hx0} (9.13).`)}
  else if(PH.cob[c]==='on'&&!S.some(s=>onMap(s)&&isA(s)&&hd(s.hex,q.hex)<=3)){pullMk(q);PH.cob[c]='gone';log(`Objectif du ${c} Corps retiré définitivement : plus aucune unité alliée à 3 hex (9.13).`)}}};
// réserve OKW (9.8) : directement dans la case des réserves allemande, ses 4 cartes dans la pioche
const okwrel=()=>{PH.okw=PH.day;K.okwIn=PH.day;let k=0;S.forEach(s=>{if(s.loc==='okw'){s.loc='res';k++}});const G=K.G;G.deck.push(...G.okw);const c=G.okw.length;G.okw=[];shuffle(G.deck);
  log(`Réserve OKW libérée (9.8) : ${k} unités dans la case des réserves, ${c} cartes OKW dans la pioche.`);note2(`Réserve OKW libérée : ${k} unités en réserve allemande, ${c} cartes OKW mélangées dans la pioche (9.8).`)};

// ---------- actions du panneau ----------
/** Change une option du test d'attaque en cours : le dé déjà lancé sur cette cible ne vaut plus. */
const optionsCible=()=>{const A=A_(),{th}=attaque();A.tgt=th;A.opt=A.opt||{};A.opt[th]=A.opt[th]||{};if(A.res&&A.res.th===th)A.res=null;return A.opt[th]};
const actions={
  // l'IA joue seule
  /** Une étape : commande, action d'une unité. */
  continuer(){if(!peutContinuer())return;memoriser();pas1();montrer()},
  /** Toutes les étapes, jusqu'à la fin de l'impulsion ou à une décision du joueur. */
  toutJouer(){if(!peutContinuer())return;memoriser();for(let i=0;i<400&&peutContinuer();i++)pas1();montrer()},
  /** Revient avant la dernière étape de l'IA ou le dernier choix de combat. */
  annulerEtape(){const x=instantanes.pop();if(!x)return;const [s,k,ph,c]=JSON.parse(x);remplacer(S,s);remplacer(K,k);remplacer(PH,ph);remplacer(table.C,c);undo.length=0;ui.iaAnnulables=instantanes.length},
  // combats : décisions du joueur
  /** @param {{carte:number|null,nms:string[]}[]} tactiques */
  defendre(tactiques){memoriser();ia.defendre(tactiques);montrer()},
  perdrePas(id){memoriser();ia.perdre(id)},
  reculer(hex){memoriser();ia.reculer(hex)},
  disperserAttaquants(){memoriser();ia.disperserAttaquants()},
  declarerAttaque(x){memoriser();ia.declarerAttaque(x);montrer()},
  tirerEnPlus(k){memoriser();ia.tirerEnPlus(k)},
  finirCombat(){ia.fermerCombat()},
  /** Une unité alliée activée touche un détachement : il est retiré (15.3). */
  retirerDetachement(h){memoriser();ia.retirerMk('German_Detachment.png',h);log(`Détachement allemand retiré en ${h} (15.3).`)},
  /** État d'un pion, changé à la main : dispersé, sans carburant, ravitaillement. */
  etatPion(id,k,v){const s=unite(id);s[k]=v;log(`${short(s)} : ${k==='disp'?(v?'dispersée':'n’est plus dispersée'):k==='oof'?(v?'sans carburant':'a du carburant'):ETATS_RAV[v]}.`)},
  // cartes de commandement et de soutien
  soutienApplique(){const gi=PH.gi;K.G.dis.push(gi.sup);log(`Soutien ${gi.sup} : ${gi.se.nm} appliqué, carte défaussée.`);gi.sup=null;evalCmd()},
  soutienImpossible(){log(`Soutien ${PH.gi.sup} : événement impossible, la carte reste en soutien.`);evalCmd()},
  passerCommande(){const gi=PH.gi;gi.skip[gi.i]='impossible';gi.i++;gi.r=null;evalCmd()},
  evenementApplique(){const gi=PH.gi;endCmd(`${cmdTxt(CARD[gi.cmd].as.cmd[gi.i])} : appliqué.`)},
  activationGaspillee(){endCmd('activation gaspillée (aucune unité).')},
  /** @param {string[]} ids unités cochées, qui regagnent un pas */
  remplacements(ids){remplacer_(ids)},
  // activation, étape par étape
  activer(){startAct(PH.gi.r)},
  etape(i){A_().stage=i},
  etapeSuivante(){const A=A_();if(A.stage<7){A.stage++;return}finActivation()},
  retirerBarrages(){const RB=barrages();RB.forEach(pullMk);log(`${RB.length} barrage(s) allié(s) retiré(s).`)},
  deplacerObjectif(a){rollObj(a);A_().obj[a]='vérifié'},
  objectifEnPlace(a){A_().obj[a]='reste en place';log(`Objectif de la ${ANAME[a]} : reste en place.`)},
  objectifAtteint(a){atteint3(a);A_().obj[a]='3e objectif atteint'},
  reste(id){const A=A_();A.stay[id]=!A.stay[id]},
  releverDetachement(id){const q=unite(id),s=releve().R[0];if(!s)return;
    Object.assign(s,{loc:'map',hex:q.hex,dx:0,dy:0,moved:false,o:topO()});A_().dep[s.id]=1;pullMk(q);log(`${short(s)} remplace le détachement en ${q.hex} (15.4).`)},
  retourEnReserve(id){const s=unite(id);s.loc='res';log(`${short(s)} retourne dans la case des réserves (9.6).`)},
  placerPositions(){let k=0;for(const h of hexAmeliorables())if(putMk('Improved_Position_German.png',h))k++;log(`${k} position(s) améliorée(s) allemande(s) placée(s) (9.7).`)},
  retirerDispersion(){let k=0;const hs=new Set(hexActifs());for(const q of S)if(onMap(q)&&P_(q).img==='Dispursed_German.png'&&hs.has(q.hex)){pullMk(q);k++}log(`${k} marqueur(s) Dispersé retiré(s) (12.9).`)},
  // test d'attaque
  cibler(th){A_().tgt=th},
  option(k,oui){optionsCible()[k]=oui},
  engagerReserve(id,oui){const o=optionsCible();(o.res=o.res||{})[id]=oui},
  lancerTest(th){const c=atkCalc(leads()[0],th),r=d10(),[go,t]=marg(c,r);A_().res={th,go,txt:`Dé ${r}${c.dm?` − ${c.dm} = ${r-c.dm}`:''} : ${t}`};dice(r,`Test d’attaque sur ${th} (${fmtR(c.ratio)})`,go?'attaque':'annulée')},
  attaquer(th){const A=A_(),gi=PH.gi,c=atkCalc(leads()[0],th);for(const q of [...c.G,...c.R])A.att[q.id]=1;A.chk[th]=1;A.tgt=null;A.res=null;
    let msg=`Attaque sur ${th} à ${fmtR(c.ratio)} avec ${[...c.G,...c.AC,...c.R].map(q=>two(sel(q))).join(', ')}${c.R.length?' (placez les réserves adjacentes, 12.21)':''}.`;
    if(c.ratio>=9)msg+=' Attaque écrasante possible (9:1 ou plus) : si elle tire 7 jetons ou plus, pas de carte de tactique ni de bonus du soutien (12.36).';
    const r=drawT();if(r){const {T,big}=gtac(r.n,PH.day);const sup=gi.sup!=null?gtac(gi.sup,PH.day).T.filter(t=>!T.includes(t)&&t!=='Press the Attack'):[];
      PH.cb={n:r.n,mode:'att',T,big,re:r.re,ret:r.ret,bonus:sup.length?{n:gi.sup,t:sup.join(' + ')}:null};msg+=` Tactique : carte ${r.n} (${T.join(' + ')||'aucune'}).`}
    log(msg);ui.dlog=msg},
  annulerAttaque(th){const A=A_();A.chk[th]=1;A.tgt=null;A.res=null;log(`Test d’attaque sur ${th} : annulé.`)},
  bonusApplique(){const gi=PH.gi;if(!gi||gi.sup==null)return;K.G.dis.push(gi.sup);log(`Soutien ${gi.sup} utilisé en tactique bonus, défaussé (12.31).`);gi.sup=null;if(PH.cb)PH.cb.bonus=null},
  /** @param {string} hex hex allemand attaqué, tel que saisi */
  defense(hex){const th=String(hex||'').trim().padStart(4,'0');if(!/^\d{4}$/.test(th)){ui.dlog='Indiquez l’hex attaqué (4 chiffres).';return}defDraw(th)},
  // ravitaillement et outils
  airpower(n){const P=K.A;P.hand.splice(P.hand.indexOf(n),1);(CARD[n].prim?P.disP:P.disS).push(n);const lost=K.G.deck.splice(Math.max(0,K.G.deck.length-2),2);K.G.dis.push(...lost);
    PH.interd=true;log(`Interdiction aérienne : carte ${n} jouée ; cartes allemandes ${lost.join(' et ')} défaussées, la première impulsion allemande est sautée (5.1).`)},
  depot(d,oui){PH.depot=(PH.depot||[]).filter(x=>x!==d);if(oui)PH.depot.push(d);log(`Dépôt de carburant ${oui?'placé':'retiré'} le ${d} (13.52).`)},
  meuseAtteinte(oui){PH.meuse=oui},
  lancerDe(){const r=d10();dice(r,'Dé',String(r))},
};
return {init,prep,lim,setup,enter,next,newDay,bar,played,verdict:verd,jourCalendrier,okwrel,dep,replier,hd,nb,ctrOf,activeSet,atkCalc,rollObj,startG,drawT,
  peutContinuer,combatEnCours,attendEvenement,optionsA:ia.optionsA,attaquables:ia.attaquables,detachementsVoisins:ia.detachementsVoisins,tactiquesA,etatDe,ia,
  actifs,etat,centrer:focus,actions,ETAPES:ST,SETUP,sansDetachements:noDet,
  unite,unites,ligne,short,two,sel,str,asc,dr,lbl,cmdTxt,commandes,tactiques:gtac,rapport:fmtR,division,actives:actU,surCarte,
  cartesAirpower,barrages,objectifsArmee,objectifsCorps,mouvement,noteMouvement,aBouge,releve,attaque,reservesPlacables,retours,hexAmeliorables,hexDisperses,reserveMarqueurs}}
