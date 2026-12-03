// monitor: Người rảnh chơi bi lắc, bóng bàn; nhân vật nói việc thật; vòng hoạt hình (critLoop)
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
/* ---------- người rảnh rủ nhau ra chơi bi lắc, bóng bàn ---------- */
// PLAY: ván đang chơi {game, ids:[hai người], score, until, next}; lâu lâu tự bắt đầu, hay bấm vào bàn để gọi người ra chơi
let PLAY=null,PLAY_AT=Date.now()+60000,PLAY_TICK=0;
const GAME_NAME={foos:'bi lắc',ping:'bóng bàn'};
function startGame(game){if(PLAY||!setOn('games')||!WIDE||!GAME_POS[game]||!MOTION_OK)return false;
 const now=Date.now(),ids=[...PLACES].filter(([id,p])=>p.zone==='cooler'&&!((HIDE.get(id)||0)>now)).map(([id])=>id);if(ids.length<2)return false;
 const a=pick(ids),b=pick(ids.filter(x=>x!==a));
 PLAY={game,ids:[a,b],score:[0,0],until:now+(S.demo?20000:30000)+Math.random()*12000,next:now+WALK_MS+2500};
 news(a+' và '+b+' ra chơi '+GAME_NAME[game]);keepScroll(build);return true}
function playTick(){const now=Date.now();
 if(!PLAY){if(setOn('games')&&WIDE&&MOTION_OK&&now>PLAY_AT){PLAY_AT=now+(S&&S.demo?40000:90000)+Math.random()*90000;const gs=Object.keys(GAME_POS);if(gs.length)startGame(pick(gs))}return}
 if(now>PLAY.until){const w=PLAY.score[0]>=PLAY.score[1]?0:1;react(PLAY.ids[w],'Thắng rồi! 🏆',3000);react(PLAY.ids[1-w],'Ván sau nhé!',2600,400);
  news(PLAY.ids[w]+' thắng '+GAME_NAME[PLAY.game]+' '+Math.max(...PLAY.score)+'-'+Math.min(...PLAY.score));PLAY=null;keepScroll(build);return}
 if(now>PLAY.next){PLAY.next=now+2500+Math.random()*2500;const w=Math.random()<.5?0:1;PLAY.score[w]++;
  react(PLAY.ids[w],pick(['Vàooo!','Ăn rồi!','Hay!','Đỡ nè!']),1800);react(PLAY.ids[1-w],pick(['Ối!','Tiếc quá','Lần sau!']),1800,300);keepScroll(build)}}
// Người ngồi phòng chờ làm gì, cố định theo ID; có việc chờ hay vừa bị đánh thức thì không ngủ
function actOf(a,st){let act=['cup','book','phone','nap'][hashN(a.id)%4];if(act==='nap'&&(st.kind!=='idle'||(WOKE.get(a.id)||0)>Date.now()))act='phone';return act}
/* ---------- nhân vật nói việc thật ---------- */
// Cứ 8–15 giây, một người đang ngồi bàn nói việc mình đang làm (mã và tên việc, hay dòng trạng thái của Master);
// thỉnh thoảng người ở phòng chờ nói chuyện phiếm
const IDLE_SAY=['Cà phê ngon ghê ☕','Chờ việc thôi…','Có ai cần giúp không?','Nghỉ tí đã','Hôm nay ổn áp ghê','Zzz…'];
function jobText(a){const m=(a.sub||a.job||'').match(/(F-\d+)\s+([TB]-\d+)/);
 if(m){const f=S.features.find(x=>x.id===m[1]),it=f&&f.items.find(i=>i.id===m[2]);return m[2]+(it&&it.title?': '+it.title:'')}
 return a.now&&!a.nowWait?a.now:''}
let CHAT_AT=Date.now()+4000;
function chatter(){if(!S||!PLACES.size)return;
 const now=Date.now(),talking=new Set(REACT.filter(r=>r.until>now).map(r=>r.id));
 const busy=S.agents.filter(a=>(PLACES.get(a.id)||{}).zone==='desk'&&!talking.has(a.id)&&jobText(a));
 const idle=[...PLACES.keys()].filter(id=>PLACES.get(id).zone==='cooler'&&!talking.has(id));
 if(busy.length&&(Math.random()<.75||!idle.length)){const a=pick(busy);react(a.id,cut(jobText(a),32),4500)}
 else if(idle.length)react(pick(idle),pick(IDLE_SAY),3500)}
let lastT=0;
function critLoop(t){requestAnimationFrame(critLoop);
 if(!G||!CRIT.dog){lastT=t;return}
 const k=lastT?Math.min(3,(t-lastT)/50):1;lastT=t;
 if(MOTION_OK)think(k);else[CRIT.dog,CRIT.cat,CRIT.mouse].forEach(a=>{if(a.sayT>0)a.sayT-=k});
 const nw=Date.now();if(nw>CHAT_AT){CHAT_AT=nw+8000+Math.random()*7000;chatter()}
 if(nw>PLAY_TICK){PLAY_TICK=nw+500;playTick()}
 drawCrit()}

