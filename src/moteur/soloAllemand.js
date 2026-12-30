// ======== SOLO ALLEMAND : le système allié des règles German Solo ========
import { creerIaAlliee, ETATS_RAV } from './iaAlliee.js'
import { remplacer } from './table.js'
import { d10 } from '../lib/hasard.js'

/** Crée le moteur du solo allemand : la table dirige l'Allié (règles German Solo). */
export function creerSoloAllemand(table){
const {S,K,PH,DATA,CARD,IMGS,byId,lvOf,imgOf,pname,SC,SCN,SOLO,ASOLO,center,shuffle,pickRand,fuelOut,impSide,matches,actOf,PHN,note2,highlight,verdict,ui,undo,handLim}=table;
// le rendu de la carte, des cartes et des phases est réactif (Vue) : ces appels n'ont plus rien à faire
const layout=()=>{},renderCards=()=>{},renderPhase=()=>{},renderChits=()=>{},renderPlayed=()=>{},renderCal=()=>{};
const AC=Object.fromEntries(DATA.acards.map(c=>[c.n,c]));
const CO_ORD={III:3,V:5,VII:7,VIII:8,XII:12,XVIII:18,XXX:30};
const inD=(r,d)=>!r||(d>=r[0]&&d<=r[1]);
const dr=r=>r?(r[0]===r[1]?` (le ${r[0]})`:` (${r[0]}–${r[1]})`):'';
const P_=s=>byId[s.id];
const selOf=s=>{const p=P_(s);return p.sel?p.sel[Math.min(lvOf(s),p.sel.length-1)]:null};
const stepsOf=s=>{const p=P_(s);return p.stn?p.stn[Math.min(lvOf(s),p.stn.length-1)]:1};
const isRed=s=>{const p=P_(s);return !!p.st&&lvOf(s)>0};
const isA=s=>{const p=P_(s);return !p.mk&&p.fm&&p.fm.sd==='A'};
const isG=s=>{const p=P_(s);return !p.mk&&p.fm&&p.fm.sd==='G'};
const onMap=s=>s.loc==='map';
const inForm=(f,fm)=>{if(!fm||fm.sd!=='A')return false;if(f.t==='all')return true;
  if(f.t==='corps'||f.t==='army')return f.co.includes(fm.co);
  if(f.t==='div')return f.dv.some(([co,dv])=>fm.co===co&&fm.dv===dv);return false};
const bySel=(a,b)=>((selOf(a)??99)-(selOf(b)??99))||((CO_ORD[P_(a).fm.co]||99)-(CO_ORD[P_(b).fm.co]||99));
const short=s=>pname(s).replace(/^(US|Britannique|Allemand) – /,'');
const two=n=>n==null?'—':String(n).padStart(2,'0');
// distance en hex (coordonnées doublées, rangées horizontales)
const dc=h=>{const r=+h.slice(0,2),c=+h.slice(2);return [2*(7-c)-(r%2?0:1),r]};
const hd=(a,b)=>{const [x1,y1]=dc(a),[x2,y2]=dc(b),dx=Math.abs(x1-x2),dy=Math.abs(y1-y2);return dy+Math.max(0,(dx-dy)/2)};
const level=()=>PH.day===16&&PH.first?10:DATA.cal[PH.day].cl;
const isG_imp=()=>PH.ph===3&&PH.imp>0&&impSide(PH.imp)==='G';
const isA_imp=()=>PH.ph===3&&PH.imp>0&&impSide(PH.imp)==='A';
const gLeft=()=>K.G.hand.length+K.G.deck.length;
const log=m=>{(PH.alog=PH.alog||[]).unshift(`${PH.day} déc. · ${m}`);PH.alog.length=Math.min(PH.alog.length,40)};
const EVFR={'Engineers':'Engineers (génie)','Artillery Barrage':'Artillery Barrage (barrage d’artillerie)','Raise the Alarm':'Raise the Alarm (donner l’alerte)',
  'Airpower':'Airpower (aviation)','Recover':'Recover (récupération)','Tank Battalion':'Tank Battalion (bataillon de chars)','Withdrawal':'Withdrawal (repli)',
  'German Plans Intercepted':'German Plans Intercepted (plans allemands interceptés)','Allies Alert':'Allies Alert (Alliés en alerte)',
  'Patton on the Move':'Patton on the Move (Patton en marche)','Break in the Clouds':'Break in the Clouds (éclaircie)','Ground Freeze':'Ground Freeze (sol gelé)'};
const ev=n=>EVFR[n]||n;
const tacs=(n,d)=>(CARD[n].tac||[]).filter(t=>inD(t.d,d)).map(t=>t.nm);

// ---------- paquets ----------
const init=()=>{const D={side:'G',hide:false,min:false,played:[],okwIn:false},st=SCN.start;
  const G=DATA.cards.filter(c=>c.side==='G'),A=DATA.cards.filter(c=>c.side==='A');
  D.G={deck:G.filter(c=>c.prim&&c.date!=='OR'&&c.date<=st).map(c=>c.n),avail:G.filter(c=>!c.prim&&c.date!=='OR'&&c.date<=st).map(c=>c.n),
       future:G.filter(c=>c.date!=='OR'&&c.date>st).map(c=>c.n),okw:G.filter(c=>c.date==='OR').map(c=>c.n),hand:[],disP:[],disS:[]};
  D.A={deck:A.filter(c=>c.date<=st).map(c=>c.n),future:A.filter(c=>c.date>st).map(c=>c.n),dis:[],hand:[],disP:[],disS:[],avail:[],okw:[]};
  D.X={deck:DATA.acards.filter(c=>!c.off).map(c=>c.n),off:DATA.acards.filter(c=>c.off).map(c=>c.n),dis:[],gone:[]};
  return D};
const prep=(D,d,opt={})=>{const P=D.G,c=DATA.cal[d];
  for(const n of [...P.hand,...P.deck])(CARD[n].prim?P.disP:P.disS).push(n);P.hand=[];P.deck=[];
  for(const q of D.played)(CARD[q.n].prim?P.disP:P.disS).push(q.n);D.played=[];
  const enter=P.future.filter(n=>CARD[n].date===d);P.future=P.future.filter(n=>CARD[n].date!==d);
  if(D.okwIn===d){enter.push(...P.okw);P.okw=[]}
  for(const n of enter)(CARD[n].prim?P.deck:P.avail).push(n);
  const drawn=pickRand(P.avail,opt.G??c.g);P.avail.push(...P.disS);P.disS=[];P.deck.push(...P.disP,...drawn);P.disP=[];shuffle(P.deck);
  const A=D.A,ae=A.future.filter(n=>CARD[n].date===d);A.future=A.future.filter(n=>CARD[n].date!==d);
  A.deck.push(...ae,...A.dis);A.dis=[];shuffle(A.deck);
  const X=D.X,xa=opt.noX?[]:pickRand(X.off,c.ax);X.deck.push(...xa,...X.dis);X.dis=[];shuffle(X.deck);
  return `Allemand : ${P.deck.length} cartes en pioche${enter.length?` (${enter.length} nouvelle(s))`:''} · commandement allié : ${A.deck.length} cartes${ae.length?` (+${ae.length})`:''} · cartes Action : ${X.deck.length}${xa.length?` (+${xa.length} offensives)`:''}`};
const lim=()=>PH&&PH.day===16&&PH.first?9:6;
const drawA=()=>{const A=K.A;if(!A.deck.length){A.deck=shuffle(A.dis);A.dis=[];log('Paquet de commandement allié épuisé : défausse remélangée (8.1).')}
  const n=A.deck.pop();if(n!=null)A.dis.push(n);return n};
const drawX=()=>{const X=K.X;for(let g=0;g<40;g++){if(!X.deck.length){if(!X.dis.length)return null;X.deck=shuffle(X.dis);X.dis=[];log('Paquet Action épuisé : défausse remélangée (10.65).')}
  const n=X.deck.pop(),c=AC[n];if(c.rem&&PH.day>=c.rem){X.gone.push(n);log(`Carte Action ${two(n)} retirée du jeu (retrait le ${c.rem}, 10.66) ; une autre est tirée.`);continue}return n}return null};

// ---------- unités d'une formation ----------
const formUnits=(f,where)=>S.filter(s=>isA(s)&&s.loc===where&&inForm(f,P_(s).fm));
const armyUnits=f=>{const gs=S.filter(s=>onMap(s)&&isG(s));if(!gs.length)return {u:[],g:null};
  let best=null;for(const g of gs){const d=Math.min(...f.city.map(c=>hd(g.hex,c))),col=+g.hex.slice(2);
    if(!best||d<best.d||(d===best.d&&col>best.col))best={d,col,g}}
  return {u:S.filter(s=>onMap(s)&&isA(s)&&hd(s.hex,best.g.hex)<=5),g:best.g,d:best.d}};
const xxxOK=()=>PH.xxx||PH.day>=26;
const resSort=arr=>arr.sort((a,b)=>(P_(b).strat-P_(a).strat)||bySel(a,b));

const dice=(kind,lbl,res)=>{(PH.dice=PH.dice||[]).unshift({kind,lbl,res});PH.dice.length=Math.min(PH.dice.length,6);log(`${lbl} → ${res}`)};
const ia=creerIaAlliee(table,{log,dice,drawA,drawX,AC,tacs,inForm,short});

// ---------- impulsion alliée : évaluation des commandes ----------
const cmdTxt=c=>({sp:`Événement spécial : ${ev(c.nm)}${dr(c.d)}`,dep:'Déployer les réserves de la formation (9.1)',exp:'Accélérer les réserves du corps (9.5)',
  rp:`Affecter ${c.n} points de remplacement au corps${dr(c.d)} (17.2)`,act:'Activer les unités de la formation (10.0)',ev:`Événement : ${ev(c.nm)}${dr(c.d)}`})[c.k];
const check=(n,c)=>{const d=PH.day,f=CARD[n].sf;
  if(c.k==='sp'||c.k==='ev')return inD(c.d,d)?{ok:1}:{ok:0,why:'pas aujourd’hui'};
  if(c.k==='dep'){let R=resSort(formUnits(f,'res'));
    if(d===16&&(n===1||n===2))R=resSort([...R,...S.filter(s=>s.loc==='res'&&isA(s)&&P_(s).fm.co==='VIII'&&P_(s).fm.dv==='9A'&&/CC[BR]/.test(P_(s).name))]);
    if(R.length)return {ok:1,R:R.map(s=>s.id)};
    return d>=18?{ok:'ask',R:[]}:{ok:0,why:'aucune unité de la formation en réserve'}}
  if(c.k==='exp'){const N=S.filter(s=>isA(s)&&s.loc==='cal'&&s.day===d+1&&inForm(f,P_(s).fm));return N.length?{ok:1,R:N.map(s=>s.id)}:{ok:0,why:`aucune unité du corps sur le calendrier du ${d+1}`}}
  if(c.k==='rp'){if(!inD(c.d,d))return {ok:0,why:'à partir du 20'};const red=formUnits(f,'map').filter(isRed);
    return red.length>=2?{ok:1,R:red.sort((a,b)=>bySel(b,a)).slice(0,c.n).map(s=>s.id)}:{ok:0,why:`${red.length} unité(s) réduite(s) sur la carte, il en faut 2`}}
  if(c.k==='act'){let U,g=null;
    if(f.t==='army'||f.t==='all'){const r=armyUnits(f);U=r.u;g=r.g;if(!g)return {ok:0,why:'aucune unité allemande sur la carte'}}
    else U=formUnits(f,'map');
    const xx=f.t==='corps'?f.co.includes('XXX'):f.t==='div'?f.dv.some(x=>x[0]==='XXX'):false;
    if(xx&&!xxxOK())return {ok:0,why:'XXX Corps pas encore libéré (10.72, 11.82)'};
    if(f.t==='corps'&&U.length<=1)return {ok:0,why:`${U.length} unité du corps sur la carte (10.71)`};
    if(!U.length)return {ok:0,why:'aucune unité concernée sur la carte'};
    return {ok:'ask',U:U.map(s=>s.id),g:g&&g.id}}
  return {ok:0,why:'?'}};
const evalNext=()=>{const ai=PH.ai,cmds=CARD[ai.n].sc;
  while(ai.i<cmds.length){const r=check(ai.n,cmds[ai.i]);
    if(r.ok){ai.r=r;ai.st='cmd';return}ai.skip[ai.i]=r.why;ai.i++}
  ai.st='done';ai.none=1;ai.res='Aucune commande de la carte ne s’applique : l’impulsion alliée se termine (8.0).';log(`Carte ${ai.n} : aucune commande applicable.`)};
const startAI=(second=false)=>{const n=drawA();if(n==null){PH.ai={st:'done',res:'Paquet allié vide.'};return}
  PH.ai={n,i:0,st:'eval',skip:{},second,r:null};log(`Carte de commandement alliée ${n} tirée (${CARD[n].sf.lbl}).`);evalNext();
  PH.log=`Carte alliée ${n} · ${CARD[n].sf.lbl} : ${PH.ai.st==='done'?PH.ai.res:cmdTxt(CARD[n].sc[PH.ai.i])+'. Suivez le panneau IA.'}`};
const finish=msg=>{const ai=PH.ai;ai.st='done';ai.res=msg;log(msg);
  if(PH.day>=22&&!ai.second&&CARD[ai.n].sf.t==='none')ai.more=1};
const skipCmd=why=>{const ai=PH.ai;ai.skip[ai.i]=why||'ne s’applique pas';ai.i++;ai.r=null;evalNext()};

// ---------- activation : cartes Action ----------
const startAct=(U,g)=>{const ai=PH.ai,cs=[];for(let i=0;i<3;i++){const x=drawX();if(x!=null)cs.push(x)}cs.sort((a,b)=>a-b);
  ai.st='act';ai.A={u:U,g,stage:1,cs,ci:0,did:{},no:{},disp:{},beh:{}};log(`Activation : ${U.length} unité(s) ; cartes Action ${cs.map(two).join(', ')}.`)};
const actCands=()=>{const A=PH.ai.A,c=AC[A.cs[A.ci]];if(!c)return [];const lo=Math.min(c.a,c.b),hi=Math.max(c.a,c.b),desc=c.a>c.b;
  return A.u.map(id=>S.find(q=>q.id===id)).filter(s=>s&&onMap(s)&&!A.did[s.id]&&!A.disp[s.id]&&selOf(s)>=lo&&selOf(s)<=hi).sort((a,b)=>desc?bySel(b,a):bySel(a,b))};
const endAct=()=>{const A=PH.ai.A;K.X.dis.push(...A.cs);finish(`Activation terminée : ${Object.keys(A.did).length} unité(s) ont agi.`)};
const focus=id=>{const s=S.find(q=>q.id===id);if(!s||!onMap(s))return;table.centrerSur(id)};

// ---------- carte de combat (13.2, 13.3) ----------
const combatDraw=mode=>{const n=drawA();if(n==null)return;const c=CARD[n],f=c.sf,d=PH.day,big=f.t==='army'||f.t==='all';
  const T_=big?['Artillery','Airpower']:tacs(n,d);
  PH.cb={n,mode,T:T_,big,R:mode==='def'?resSort(S.filter(s=>s.loc==='res'&&isA(s)&&inForm(f,P_(s).fm))).map(s=>s.id):[]};
  log(`Combat : carte alliée ${n} (${f.lbl}) · tactique ${T_.length?T_.join(' + '):'aucune'}${big&&mode==='att'?' · +2 jetons':''}.`)};
// ---------- interdiction aérienne (8.0, phase III dès le 21) ----------
const interdiction=()=>{if(PH.intChk===PH.day)return;PH.intChk=PH.day;const n=drawA();if(n==null)return;const c=CARD[n],f=c.sf;
  const air=(c.sc||[]).some(x=>x.k==='ev'&&x.nm==='Airpower'&&inD(x.d,PH.day)),hit=air||f.t==='army'||f.t==='all';
  PH.int={n,hit};if(hit){PH.interd=true;PH.pend={k:'disc',why:'interd'}}
  log(`Interdiction aérienne : carte alliée ${n} — ${hit?'interdiction réussie, défaussez votre carte de plus forte valeur et la première impulsion allemande est sautée':'aucun effet'}.`)};
const maxCV=()=>Math.max(...K.G.hand.map(n=>CARD[n].cv));

// ---------- phases ----------
const enter=()=>{const d=PH.day,c=DATA.cal[d];
  if(PH.ph===0){let n=0;S.forEach(s=>{if(s.loc==='cal'&&s.day===d){s.loc='res';s.arr=d;n++}});layout();
    const late=d>=18?S.filter(s=>s.loc==='res'&&s.day&&s.day<=d-2&&isG(s)).length:0;
    note2(`${n} renfort(s) du ${d} passent dans les cases de réserve.`+(late?` ${late} réserve(s) allemande(s) retardée(s) peuvent être déployées sans carte (7.3).`:'')+(PH.okw===d?' La réserve OKW arrive aujourd’hui (7.4).':''));return true}
  if(PH.ph===1){let msg='';if(!PH.prepDay||PH.prepDay<d)msg=prep(K,d);else msg=`Allemand : ${K.G.deck.length+K.G.hand.length} cartes · commandement allié : ${K.A.deck.length} · cartes Action : ${K.X.deck.length}`;
    PH.prepDay=d;const P=K.G;while(P.hand.length<lim()&&P.deck.length)P.hand.push(P.deck.pop());renderCards();renderPlayed();
    note2(`Paquets du ${d} préparés. ${msg}. Main initiale tirée (${P.hand.length} cartes).`);return true}
  if(PH.ph===2||PH.ph===3){const P=K.G;if(!P.hand.length&&P.deck.length&&!(SC==='5'&&d===22)){while(P.hand.length<lim()&&P.deck.length)P.hand.push(P.deck.pop());renderCards();log(`Main initiale tirée (${P.hand.length} cartes).`)}}
  if(PH.ph===3&&d>=21&&PH.intChk!==d){interdiction();if(PH.pend){PH.ph=2;note2(`Interdiction aérienne alliée (carte ${PH.int.n}) : défaussez une carte de valeur ${maxCV()} dans le panneau IA, puis passez à la phase de commandement.`);return true}}
  if(PH.ph===2){if(d<17){note2('Pas de phase de ravitaillement le 16 décembre : toutes les unités sont ravitaillées.');return true}
    ia.phaseRavitaillement();if(d>=21)interdiction();
    const nf=d>=20?K.G.hand.filter(n=>fuelOut(n,d).length):[];
    note2(`Phase de ravitaillement (14.2) : ravitaillement ${d>=19?'des deux camps':'des unités alliées'}, marqueurs Low Supply / Out of Supply / Isolated, barrages hors communication retirés.`
      +(d>=21?(PH.int?(PH.int.hit?` Interdiction aérienne alliée (carte ${PH.int.n}) : défaussez une carte de valeur ${maxCV()} (panneau IA).`:` Interdiction aérienne : carte ${PH.int.n}, sans effet.`):' Tirez votre main pour résoudre l’interdiction aérienne.'):'')
      +(d>=20?(nf.length?` Carburant (14.5) : carte(s) ${nf.join(', ')} sans carburant en main.`:' Aucune carte sans carburant en main.'):''));return true}
  if(PH.ph===3){PH.imp=1;startImp();return true}
  if(PH.ph===4){ia.synchro();ia.finDeJour();PH.cbt=null;PH.trace=[];oublier();table.viderTasse();renderChits();const r=verdict();PH.over=r.end?r.txt:null;
    note2(`Fin du ${d} : jetons remis dans la tasse, marqueurs Dispersed et Out of Fuel retirés. ${PH.vp} PV allemands. `+(r.end?`${r.txt}. ${r.rule||''}`:'Pas de décision ce jour, la partie continue.'));return true}
  return false};
const startImp=()=>{const sd=impSide(PH.imp);PH.cb=null;ia.nouvelleImpulsion();oublier();S.forEach(q=>q.moved=false);undo.length=0;layout();highlight(null);
  if(sd==='G'){PH.cv=0;PH.np=0;PH.ai=null;K.hide=false;renderCards();
    const sp=PH.day===16&&PH.first?' Règle 4.11 : main de 9 cartes, au moins 10 points de CV à jouer ; vos unités activées ne se déplacent pas (sauf Reinforce Battle), elles attaquent et avancent ; aucune carte en événement ni en déploiement de réserves ; pas de carte alliée pour les unités attaquées.':'';
    note2(`Impulsion ${PH.imp} (allemande) : jouez une carte (double-clic), exécutez sa commande, puis jouez-en d’autres tant que la CV totale reste sous le niveau allié (${level()}).${sp}`)}
  else{PH.ai={st:'draw'};note2(`Impulsion ${PH.imp} (alliée)${PH.last?' — dernière de la journée':''} : tirez la carte de commandement alliée dans le panneau IA.`)}};
const next=()=>{if(combatEnCours()){note2('Terminez d’abord le combat en cours dans le panneau IA.');return}
  if(PH.pend){note2('Défaussez d’abord la carte demandée dans le panneau IA alliée.');return}
  if(impSide(PH.imp)==='G'){const P=K.G;
    if(!PH.np&&P.hand.length){note2('Vous devez jouer au moins une carte pendant votre impulsion (4.IV).');return}
    if(PH.day===16&&PH.first&&PH.cv<10&&P.hand.length){note2(`Première impulsion du 16 : jouez au moins 10 points de CV (vous en êtes à ${PH.cv}).`);return}
    const L0=level(),pl=K.played.map(q=>q.n);for(const q of K.played)(CARD[q.n].prim?P.disP:P.disS).push(q.n);K.played=[];highlight(null);renderPlayed();
    PH.first=false;let k=0;const got=[];while(P.hand.length<6&&P.deck.length){const n=P.deck.pop();P.hand.push(n);got.push(n);k++}
    const nf=PH.day>=20?got.filter(n=>fuelOut(n,PH.day).length):[];
    log(`Impulsion allemande ${PH.imp} terminée (CV ${PH.cv}/${L0})${pl.length?` ; carte(s) ${pl.join(', ')} défaussée(s)`:''} ; ${k} carte(s) tirée(s).`);
    if(!gLeft())PH.last=true;renderCards();
    if(nf.length)ui.dlog=`Pénurie de carburant (14.5) : carte(s) ${nf.join(', ')} — défaussez-la(les) sans repiocher, ou utilisez un dépôt / Fuel Priority.`;
    PH.imp++;startImp();return}
  // fin d'une impulsion alliée
  if(PH.ai&&PH.ai.st!=='done'&&PH.ai.st!=='draw'&&!PH.ai.force){PH.ai.force=1;note2('L’impulsion alliée n’est pas terminée dans le panneau IA. Cliquez à nouveau pour la clore quand même.');return}
  log(`Impulsion alliée ${PH.imp} terminée.`);
  if(PH.last||!gLeft()){PH.last=false;PH.ai=null;PH.ph=4;enter();return}
  PH.imp++;startImp()};
const newDay=()=>{PH.cv=0;PH.np=0;PH.ai=null;PH.last=false;PH.first=false;PH.int=null;PH.cb=null;PH.cbt=null};
// textes de la barre de phase : bouton « suivant » et intitulé de l'impulsion
const bar=()=>{const o={};if(PH.pend){o.next='Défausse en attente';return o}
  if(PH.ph===3&&PH.imp){o.next=impSide(PH.imp)==='G'?'Fin de l’impulsion allemande':'Fin de l’impulsion alliée'}
  else if(PH.ph===2)o.next='Phase de commandement';
  if(PH.ph===3&&PH.imp)o.phase=`${PH.day} déc. 1944 · IV. Commandement · impulsion ${PH.imp} (${impSide(PH.imp)==='G'?'allemande':'alliée'})`+(impSide(PH.imp)==='G'?` · CV ${PH.cv||0}/${level()}`:'');
  return o};
const played=n=>{if(!isG_imp())return;Object.assign(PH,{cibles:[],recul:[],ontAttaque:[]}); // nouvelle activation : attaques de nouveau permises (13.1)
  PH.cv=(PH.cv||0)+(CARD[n].cv||0);PH.np=(PH.np||0)+1;
  const L=level();ui.dlog+=` CV ${CARD[n].cv} · total ${PH.cv}/${L}`+(PH.cv>=L?' : niveau allié atteint, terminez cette commande puis « Fin de l’impulsion allemande ».':'.');renderPhase()};

// ---------- victoire (19.x, perspective allemande) ----------
const verd=()=>{const d=PH.day,v=PH.vp,c=DATA.cal[d],sc=SC;
  const cal_=()=>c.vp?(v<c.vp[0]?`Défaite ${c.vp[1]} allemande`:(d===29?v>=c.vp[2]:v>c.vp[2])?`Victoire ${c.vp[3]} allemande`:null):null;
  if(sc==='1')return {end:true,txt:v>=8?'Victoire tactique allemande':'Défaite tactique allemande',rule:'8 PV ou plus : victoire tactique ; la partie est aussi gagnée dès qu’une unité allemande entre dans un hex adjacent à la Meuse (19.1).'};
  if(sc==='2'){if(d<18)return {end:false};return {end:true,txt:v>=26?'Victoire opérationnelle allemande':v>=18?'Victoire tactique allemande':v>=11?'Défaite tactique allemande':'Défaite opérationnelle allemande',rule:'≥ 26 victoire op. · 18–25 victoire tact. · 11–17 défaite tact. · ≤ 10 défaite op. (19.2).'}}
  if(sc==='3'){if(d===20){const r=cal_();return r?{end:true,txt:r,rule:'Seuils du calendrier du 20 (19.3).'}:{end:false}}if(d<21)return {end:false};
    const t=v>=50?'Victoire stratégique allemande':v>=43?'Victoire opérationnelle allemande':v>=36?'Victoire tactique allemande':v>=33?'Match nul':v>=26?'Défaite tactique allemande':v>=21?'Défaite opérationnelle allemande':'Défaite stratégique allemande';
    return {end:true,txt:t,rule:'Table du 21 décembre (19.3).'}}
  if(sc==='4'){if(d<20)return {end:false};const r=cal_();if(r)return {end:true,txt:r,rule:'Seuils du calendrier (19.4).'};return d>=29?{end:true,txt:'Défaite tactique allemande',rule:'Calendrier du 29.'}:{end:false}}
  if(sc==='5'){if(v>=35)return {end:true,txt:'Victoire opérationnelle allemande',rule:'35 PV ou plus (19.5).'};
    if(d>=24&&v<=15)return {end:true,txt:'Défaite opérationnelle allemande',rule:'15 PV ou moins à partir du 24 (19.5).'};
    if(d>=28)return {end:true,txt:v>=25?'Victoire tactique allemande':v>=21?'Match nul':'Défaite tactique allemande',rule:'≥ 25 victoire tact. · 21–24 nul · ≤ 20 défaite tact. (19.5).'};return {end:false}}
  return {end:false}};
/** Résumé du jour pour le calendrier (affiché par JourCalendrier.vue). */
const jourCalendrier=d=>{const c=DATA.cal[d];return {jour:d,
  faits:[{txt:`artillerie fixe allemande : ${c.far}`},{txt:`cartes suppl. allemandes : ${c.g}`},{txt:'niveau de commandement allié : ',fort:d===16?'10 puis 5':c.cl},
    ...(c.ax?[{txt:`+${c.ax} cartes Action offensives`}]:[]),{txt:`main allemande : ${d===16?'9 (1re impulsion) puis 6':6}`}],
  regles:c.k,
  victoire:c.vp?`Fin de journée : moins de ${c.vp[0]} PV = défaite ${c.vp[1]} · ${d===29?'au moins':'plus de'} ${c.vp[2]} PV = victoire ${c.vp[3]} (calendrier solo).`:''}};

// ---------- mise en place ----------
const setup=()=>{Object.assign(PH,{cv:0,np:0,ai:null,alog:[],first:SCN.start===16,xxx:false,last:false,dice:[],pend:null,villes:{},ponts:{},cbt:null});oublier();
  if(SC==='5'){const X=K.X;X.deck.push(...pickRand(X.off,8));prep(K,22,{noX:true});
    const A=K.A;A.deck.splice(A.deck.indexOf(13),1);A.dis.push(13);PH.prepDay=22;
    while(K.G.hand.length<6&&K.G.deck.length)K.G.hand.push(K.G.deck.pop());
    PH.ph=3;PH.imp=1;PH.interd=true;PH.intChk=22;PH.pend={k:'disc',why:'s5'};PH.ai={st:'draw'};
    log('Crisis at the Meuse : l’Allié a déjà obtenu l’interdiction aérienne (carte 13 défaussée). Défaussez votre carte de plus forte valeur ; la première impulsion allemande est sautée.');
    PH.log='Mise en place de Crisis at the Meuse : défaussez une carte de plus forte CV (panneau IA), puis l’Allié joue la première impulsion.'}
  else{prep(K,SCN.start);PH.prepDay=SCN.start;PH.log=`Mise en place de ${SCN.name} (solo allemand). « Phase suivante » ouvre la phase des réserves du ${SCN.start} décembre.`}};

// ---------- l'IA joue son impulsion ----------
/** Un pas regagné tient-il dans la limite d'empilement de 6 pas ? */
const pasPossible=q=>S.reduce((t,x)=>x.loc==='map'&&x.hex===q.hex&&isA(x)?t+stepsOf(x):t,0)-stepsOf(q)+(P_(q).stn?P_(q).stn[lvOf(q)-1]:1)<=6;
/** Commande en cours, jouée par la table ; un événement reste au joueur. */
const jouerCommande=()=>{const ai=PH.ai,c=CARD[ai.n].sc[ai.i],f=CARD[ai.n].sf,R=ai.r.R||[];
  if(c.k==='dep'){const n=ia.deployerReserves(R,f);return n?finish(`Réserves : ${n} unité(s) déployée(s) (9.2).`):skipCmd(R.length?'aucune position valable':'aucune unité hors contact à redéployer')}
  if(c.k==='exp')return accelerer();
  if(c.k==='rp'){const s=ia.synchro(),l=formUnits(f,'map').filter(q=>isRed(q)&&!ia.unite(q).sup&&pasPossible(q)&&s.ravitaille('A',q.hex)).sort((a,b)=>bySel(b,a)).slice(0,c.n);
    return l.length>1?remplacer_(l.map(q=>q.id)):skipCmd(`${l.length} unité(s) réduite(s) ravitaillée(s), il en faut 2`)}
  if(c.k==='act'){const w=ia.critere(ai.r.U);if(!w)return skipCmd('aucun critère d’activation');log(`Activation : ${w} (10.0).`);return startAct(ai.r.U,ai.r.g)}};
const attendEvenement=()=>PH.ai?.st==='cmd'&&/^(sp|ev)$/.test(CARD[PH.ai.n].sc[PH.ai.i].k);
const combatEnCours=()=>!!PH.cbt&&PH.cbt.st!=='fini';
/** L'IA peut-elle continuer seule ? Non pendant un combat à décider, un événement à appliquer, ou une fois l'impulsion finie. */
const peutContinuer=()=>isA_imp()&&!PH.pend&&!combatEnCours()&&!attendEvenement()&&(!PH.ai||PH.ai.st!=='done'||!!PH.ai.more);
const pas1=()=>{const ai=PH.ai;
  if(!ai||ai.st==='draw')startAI();else if(ai.st==='done'){ia.fermerCombat();startAI(true)}
  else if(ai.st==='cmd')jouerCommande();else if(ai.st==='act'&&!ia.pasActivation())endAct()};
// instantanés pour annuler une étape de l'IA (en mémoire seulement)
const instantanes=[];
const memoriser=()=>{instantanes.push(JSON.stringify([S,K,PH,table.C]));if(instantanes.length>40)instantanes.shift();ui.iaAnnulables=instantanes.length;undo.length=0};
const oublier=()=>{instantanes.length=0;ui.iaAnnulables=0};
const montrer=()=>{const l=PH.trace||[],x=l.length&&l[l.length-1].id;if(x&&S.find(q=>q.id===x)?.loc==='map')table.centrerSur(x);else if(PH.cbt)focus(PH.cbt.def.concat(PH.cbt.att).find(i=>S.find(q=>q.id===i)?.loc==='map'))};
const accelerer=()=>{const R=unites(PH.ai.r.R),tard=K.G.deck.length<=2;for(const s of R){s.loc='res';if(!tard)s.arr=PH.day} // 9.51 : sinon déploiement immédiat
  const n=tard?ia.deployerReserves(resSort(R).map(s=>s.id),CARD[PH.ai.n].sf):0;
  finish(`Réserves accélérées : ${R.length} unité(s) dans la case des réserves${tard?`, ${n} déployée(s) aussitôt (9.51)`:''}.`)};
const remplacer_=ids=>{let k=0;for(const s of unites(ids))if(lvOf(s)>0){s.lv=lvOf(s)-1;k++}finish(`Remplacements : ${k} pas regagné(s) (17.2).`)};

// ---------- lecture pour le panneau (composants Vue de components/ia/alliee) ----------
const unite=id=>S.find(q=>q.id===id);
const unites=ids=>(ids||[]).map(unite).filter(Boolean);
const lieu=s=>s.loc==='map'?'hex '+s.hex:s.loc==='res'?'case des réserves':s.loc==='cal'?'calendrier du '+s.day:s.loc;
/** Textes d'une ligne d'unité : numéro de sélection, nom, emplacement. */
const ligne=s=>({num:P_(s).sel?two(selOf(s)):null,nom:short(s),detail:lieu(s)+(P_(s).strat?' · réserve stratégique':'')});
/** Commandes d'une carte alliée, avec leur état pendant l'impulsion en cours. */
const commandes=n=>{const ai=PH.ai,me=!!ai&&ai.n===n;return CARD[n].sc.map((c,i)=>({txt:cmdTxt(c),pourquoi:me&&ai.skip[i]||'',
  etat:!me?'':ai.skip[i]?'skip':i!==ai.i?'':ai.st==='cmd'?'cur':(ai.st==='act'||(ai.st==='done'&&!ai.none))?'done':''}))};
/** Pions en surbrillance sur la carte. */
const actifs=()=>{if(PH.cbt)return [...PH.cbt.att,...PH.cbt.def];const ai=PH.ai;if(!ai)return [];if(ai.st==='act')return ai.A.u;if(ai.st!=='cmd'||!ai.r)return [];
  return [...(ai.r.U||[]),...(CARD[ai.n].sc[ai.i].k==='rp'?ai.r.R||[]:[])]};
/** Résumé de l'impulsion alliée pour la barre de phase (null hors impulsion alliée). */
const description=()=>{const ai=PH.ai;if(!PH.day||!isA_imp()||!ai||!ai.n)return null;let t;
  if(ai.st==='done')t=ai.res;
  else if(ai.st==='act'){const A=ai.A,x=A.cs[A.ci];t=`activation, étape ${A.stage} sur 4${A.stage===2?` · carte Action ${two(x)} (${AC[x]?.ti||'—'})`:''}`}
  else t=cmdTxt(CARD[ai.n].sc[ai.i]);
  return `Carte alliée ${ai.n} · ${CARD[ai.n].sf.lbl} : ${t}.`.replace('..','.')};
const etat=()=>`cmd ${K.A.deck.length} · déf. ${K.A.dis.length} · Action ${K.X.deck.length}/${K.X.dis.length}`;
/** Le XXX Corps se place-t-il aux hexes fixes (9.6) ? */
const xxxAuxHexesFixes=R=>R.length>0&&R.every(s=>P_(s).fm.co==='XXX')&&!S.some(s=>onMap(s)&&isA(s)&&P_(s).fm.co==='XXX');
const estStrategique=s=>!!P_(s).strat;
const estAttaque=c=>/Attaque|Offensive/.test(c.ti);
/** Tactiques allemandes jouables ce jour, une entrée par carte de la main ; une carte d'armée laisse le choix (13.32). */
const JOKER=['Airpower','Artillery','Assault Coordination','Combat Engineers','Fixed Artillery','Infantry Infiltration','Panzer Battalion','Press the Attack','Reinforce Battle'];
const tactiquesG=()=>K.G.hand.map(n=>({n,cv:CARD[n].cv||0,l:/^(army|all)$/.test(CARD[n].act.t)?JOKER:(CARD[n].as?.tac||[]).filter(x=>inD(x.d,PH.day)).map(x=>x.nm)})).filter(x=>x.l.length);
const reserveMarqueurs=()=>DATA.pool.map(x=>({...x,q:S.find(s=>s.loc==='pool'&&P_(s).img===x.img)})).filter(x=>S.some(s=>P_(s).img===x.img));
/** État d'un pion pour ses pastilles et son menu ; null hors unité. */
const etatDe=s=>P_(s).mk||!P_(s).fm?.sd?null:{sd:P_(s).fm.sd,disp:!!s.disp,oof:!!s.oof,sup:s.sup||0};
const defaussables=()=>K.G.hand.filter(n=>CARD[n].cv===maxCV());

// ---------- actions du panneau ----------
const actions={
  libererXXX(oui){PH.xxx=oui;log(`XXX Corps ${oui?'libéré':'non libéré'} (11.82).`)},
  defausser(n){const P=K.G;P.hand.splice(P.hand.indexOf(n),1);(CARD[n].prim?P.disP:P.disS).push(n);log(`Carte ${n} (CV ${CARD[n].cv}) défaussée.`);PH.pend=null;
    note2(PH.ph===3?'Première impulsion allemande sautée : l’Allié commence. Tirez la carte de commandement alliée dans le panneau IA.':'Interdiction résolue. « Phase suivante » ouvre la phase de commandement : la première impulsion allemande est sautée.')},
  tirerInterdiction(){if(!K.G.hand.length){note2('Tirez d’abord votre main (« Compléter sa main »).');return}interdiction();enter()},
  changerCV(k){PH.cv=Math.max(0,(PH.cv||0)+k)},
  // commandes de la carte alliée
  tirerCarte(){startAI()},
  deuxiemeCarte(){startAI(true)},
  passerCommande(pourquoi){skipCmd(pourquoi)},
  evenementApplique(){const ai=PH.ai;finish(`${cmdTxt(CARD[ai.n].sc[ai.i])} : appliqué.`)},
  reservesDeployees(){finish('Réserves déployées : l’impulsion alliée se termine (9.2).')},
  placerXXX(){let k=0;for(const s of unites(PH.ai.r.R)){const m=pname(s).match(/– ([^ ]+) \(/),hx=m&&DATA.xxxh[m[1]];
      if(hx){Object.assign(s,{loc:'map',hex:hx,dx:0,dy:0,moved:false,o:Math.max(...S.map(q=>q.o))+1});k++}}
    finish(`XXX Corps : ${k} unité(s) placée(s) aux hexes fixes (9.61).`)},
  accelererReserves(){accelerer()},
  /** @param {string[]} ids unités cochées, qui regagnent un pas */
  remplacements(ids){remplacer_(ids)},
  // activation et cartes Action
  activer(){const r=PH.ai.r;startAct(r.U,r.g)},
  // l'IA joue seule
  /** Une étape : tirage, commande, action d'une unité. */
  continuer(){if(!peutContinuer())return;memoriser();pas1();montrer()},
  /** Toutes les étapes, jusqu'à la fin de l'impulsion ou à une décision du joueur. */
  toutJouer(){if(!peutContinuer())return;memoriser();for(let i=0;i<400&&peutContinuer();i++)pas1();montrer()},
  /** Revient avant la dernière étape de l'IA ou le dernier choix de combat. */
  annulerEtape(){const x=instantanes.pop();if(!x)return;const [s,k,ph,c]=JSON.parse(x);remplacer(S,s);remplacer(K,k);remplacer(PH,ph);remplacer(table.C,c);undo.length=0;ui.iaAnnulables=instantanes.length},
  // combats
  defendre(x){memoriser();ia.lancerAttaqueAlliee(x);montrer()},
  perdrePas(id){memoriser();ia.allemandPerdPas(id)},
  reculer(hex){memoriser();ia.allemandRecule(hex)},
  disperserAttaquants(){memoriser();ia.allemandDisperse()},
  attaquer(x){memoriser();ia.declarerAttaque(x)},
  tirerEnPlus(k){memoriser();ia.tirerEnPlus(k)},
  finirCombat(){ia.fermerCombat()},
  /** État d'un pion, changé à la main : dispersé, sans carburant, ravitaillement. */
  etatPion(id,k,v){const s=unite(id);s[k]=v;log(`${short(s)} : ${k==='disp'?(v?'dispersée':'n’est plus dispersée'):k==='oof'?(v?'sans carburant':'a du carburant'):ETATS_RAV[v]}.`)},
  // combats et tests aux dés
  /** @param {'att'|'def'} mode attaque ou défense alliée */
  carteCombat(mode){combatDraw(mode)},
  fermerCombat(){PH.cb=null},
  testTenue({hv,pas,riviere,encercles,retraiteCouteuse,dejaRecules}){
    const ch=(+hv||0)+(+pas||0)+(riviere?2:0)-(encercles?3:0)+(retraiteCouteuse?4:0)+(dejaRecules?2:0),r=d10();dice(r,`Test de tenue, chance ${ch}`,r<=ch?'perte d’un pas':'retraite d’un hex')},
  barrage(v){const hv=+v||0,r=d10();dice(r,`Barrage routier, HV ${hv}`,r<=hv?'barrage placé (l’unité s’arrête si une route y mène)':'pas de barrage')},
  reserveBarrage(v){const hv=+v||0,r=d10();dice(r,`Réserve de barrage, HV ${hv}`,r<=hv?'une réserve alliée remplace le barrage (15.4)':'barrage retiré, sans réserve')},
  pont(){const r=d10();dice(r,'Destruction de pont',r<=2?'pont détruit (Blown Bridge)':'pont intact')},
  lancerDe(){const r=d10();dice(r,'Dé',String(r))},
};
return {init,prep,lim,setup,enter,next,newDay,bar,played,verdict:verd,jourCalendrier,hd,armyUnits,check,
  actifs,description,etat,centrer:focus,actions,
  AC,unite,unites,ligne,short,two,cmdTxt,commandes,niveau:level,maxCV,defaussables,xxxOK,xxxAuxHexesFixes,estStrategique,estAttaque,candidatsAction:actCands,
  peutContinuer,combatEnCours,attendEvenement,optionsG:ia.optionsG,attaquables:ia.attaquables,tactiquesG,reserveMarqueurs,etatDe,ia}}
