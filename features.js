(()=>{'use strict';
const KEY='orgmusic.localAccounts.v1', $=id=>document.getElementById(id), audio=$('audio');
let state={accounts:[],activeId:null};
try{state=JSON.parse(localStorage.getItem(KEY)||'null')||state}catch(e){}
if(!Array.isArray(state.accounts))state.accounts=[];
state.accounts.forEach(a=>{if(a.username==='listener'&&a.display==='Local Listener')a.display='Profile'});
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){alert('This browser could not save your profile.')}};
const uid=()=> 'local-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
const active=()=>state.accounts.find(a=>a.id===state.activeId)||null;
const statsKey=id=>'orgmusic.wrapped.v1.'+id;
const profileDataKey=id=>'orgmusic.profiledata.v1.'+id;
const musicKeys=()=>Object.keys(localStorage).filter(k=>k.startsWith('orgos.'));
function snapshotMusic(id){
 const data={};musicKeys().forEach(k=>{data[k]=localStorage.getItem(k)});
 try{localStorage.setItem(profileDataKey(id),JSON.stringify(data))}catch(e){}
}
function restoreMusic(id){
 musicKeys().forEach(k=>localStorage.removeItem(k));
 try{const data=JSON.parse(localStorage.getItem(profileDataKey(id))||'{}');Object.keys(data).forEach(k=>localStorage.setItem(k,data[k]))}catch(e){}
}
function switchAccount(id){
 if(id===state.activeId)return;
 if(state.activeId)snapshotMusic(state.activeId);
 state.activeId=id;save();restoreMusic(id);location.reload();
}
const getStats=(id,year)=>{try{return JSON.parse(localStorage.getItem(statsKey(id))||'{}')[String(year)]||{tracks:{},minutes:0,plays:0,days:{}}}catch(e){return{tracks:{},minutes:0,plays:0,days:{}}}};
const putStats=(id,year,data)=>{try{const all=JSON.parse(localStorage.getItem(statsKey(id))||'{}');all[String(year)]=data;localStorage.setItem(statsKey(id),JSON.stringify(all))}catch(e){}};
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function initStyle(){
 const s=document.createElement('style');
 s.textContent=[
 '.account-button{display:flex;align-items:center;gap:7px;padding:9px 13px!important;border:1px solid var(--line);border-radius:24px;background:var(--surface2)!important;color:var(--ink)!important;font-size:12px;font-weight:750}',
 '.feature-overlay{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;padding:16px;background:#050406d9;backdrop-filter:blur(12px)}',
 '.feature-overlay.open{display:flex}.feature-panel{position:relative;width:min(720px,100%);max-height:88vh;overflow:auto;padding:clamp(20px,4vw,36px);border:1px solid #ffffff20;border-radius:22px;background:linear-gradient(145deg,#21162c,#111313 62%);color:#fff;box-shadow:0 25px 90px #000a}',
 '.feature-close{position:absolute;z-index:10;right:16px;top:16px;display:grid;place-items:center;width:40px;height:40px;border:1px solid #ffffff25;border-radius:50%;background:#30233b;color:#fff;font-size:24px;line-height:1;cursor:pointer;box-shadow:0 4px 18px #0006}',
 '.feature-kicker{color:#cda5f5;font-size:10px;font-weight:900;letter-spacing:.17em;text-transform:uppercase}.feature-panel h2{margin:9px 42px 8px 0;font-size:clamp(29px,6vw,46px);line-height:1;letter-spacing:-.06em}.feature-muted{color:#bdb4c4;font-size:12px}',
 '.profile-form{display:grid;gap:12px;margin-top:22px}.profile-form label{display:grid;gap:6px;color:#d8d0df;font-size:11px;font-weight:700}.profile-form input{width:100%;padding:12px 14px;border:1px solid #ffffff24;border-radius:10px;background:#ffffff0d;color:#fff}',
 '.feature-primary,.feature-secondary{padding:12px 17px;border-radius:24px;font-weight:850}.feature-primary{background:#a855f7;color:white}.profile-list,.wrap-list{display:grid;gap:8px;margin:16px 0}',
 '.profile-choice{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:12px;background:#ffffff10;text-align:left}.profile-choice small{display:block;color:#bdb4c4}',
 '.profile-warning{margin-top:18px;padding:12px;border-radius:10px;background:#ffffff0b;color:#bdb4c4;font-size:11px;line-height:1.5}',
 '.wrap-hero{padding:22px;border-radius:17px;background:radial-gradient(circle at 85% 15%,#c084fc88,transparent 40%),linear-gradient(125deg,#53236e,#21162d 70%);margin:20px 0}.wrap-hero strong{display:block;font-size:clamp(38px,9vw,70px);letter-spacing:-.08em;line-height:1}',
 '.wrap-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.wrap-stat{padding:15px;border:1px solid #ffffff16;border-radius:13px;background:#ffffff0b}.wrap-stat small{display:block;color:#bdb4c4;font-size:10px;text-transform:uppercase;letter-spacing:.1em}.wrap-stat strong{display:block;margin-top:5px;font-size:clamp(22px,5vw,34px);letter-spacing:-.05em}',
 '.wrap-row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;background:#ffffff0c}.wrap-rank{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;background:#a855f733;color:#e6c8ff;font-weight:900}.wrap-row span:nth-child(2){flex:1;min-width:0}.wrap-row strong,.wrap-row small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wrap-row small{color:#bdb4c4;font-size:10px}.wrap-empty{padding:18px;border:1px dashed #ffffff2a;border-radius:12px;color:#bdb4c4;font-size:12px}',
 '@media(max-width:800px){.account-button span{max-width:88px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.feature-panel{padding:22px}}',
 ".wrapped-story{width:min(680px,100%);margin:auto}",
 ".wrapped-story .story-progress{display:flex;gap:5px;margin:0 0 16px}",
 ".story-progress span{height:4px;flex:1;border-radius:8px;background:#ffffff24;overflow:hidden}",
 ".story-progress span.done{background:#ffffffa8}.story-progress span.current{background:#ffffff}",
 ".story-progress i{display:block;height:100%;width:0;background:#fff;transition:width .35s}.story-progress span.done i{width:100%}",
 ".story-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}",
  ".story-stage{cursor:pointer;touch-action:pan-y}",
 ".story-slide{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;min-height:min(65vh,590px);overflow:hidden;padding:clamp(24px,5vw,48px);border-radius:22px;background:radial-gradient(circle at 80% 20%,#e7b8ff66,transparent 36%),linear-gradient(145deg,#7b35a2,#321c50 58%,#171221);animation:storyIn .5s cubic-bezier(.2,.8,.2,1) both}",
 ".story-slide:before,.story-slide:after{content:'';position:absolute;z-index:-1;border:1px solid #ffffff24;border-radius:50%;width:340px;height:340px;right:-120px;bottom:-160px;animation:storyFloat 9s ease-in-out infinite}",
 ".story-slide:after{width:230px;height:230px;right:-60px;bottom:-100px;animation-delay:-3s}",
 ".story-minutes{background:radial-gradient(circle at 80% 25%,#ffce8d88,transparent 36%),linear-gradient(145deg,#a94d79,#49244f 60%,#171221)}",
 ".story-track{background:radial-gradient(circle at 75% 25%,#ffcf8a77,transparent 36%),linear-gradient(145deg,#c05b43,#55244c 65%,#171221)}",
 ".story-artist{background:radial-gradient(circle at 75% 25%,#91e8ff66,transparent 36%),linear-gradient(145deg,#315f9b,#34205c 65%,#171221)}",
 ".story-days{background:radial-gradient(circle at 75% 25%,#a4ffbd66,transparent 36%),linear-gradient(145deg,#287b69,#1f3c56 65%,#171221)}",
 ".story-final{background:radial-gradient(circle at 75% 25%,#f3b5ff88,transparent 36%),linear-gradient(145deg,#7d38a8,#39205e 65%,#171221)}",
 ".story-copy{position:relative;z-index:2;max-width:530px;animation:storyText .55s .08s both}",
 ".story-eyebrow{display:block;font-size:11px;font-weight:900;letter-spacing:.17em;text-transform:uppercase;color:#ffffffb8}",
 ".story-copy h2{margin:16px 0 8px;font-size:clamp(42px,9vw,86px);line-height:.94;letter-spacing:-.075em;overflow-wrap:anywhere}",
 ".story-unit{display:block;font-size:clamp(17px,3vw,25px);letter-spacing:-.03em}",
 ".story-copy p{max-width:390px;margin:15px 0 0;color:#ffffffc9;font-size:14px;line-height:1.6}",
 ".story-visual{position:relative;display:grid;place-items:center;min-height:180px;margin-top:20px;animation:storyFloat 5s ease-in-out infinite}",
 ".story-record{display:grid;place-items:center;width:clamp(150px,34vw,230px);aspect-ratio:1;border-radius:50%;background:repeating-radial-gradient(circle,#17131d 0 3px,#302638 4px 6px);box-shadow:0 20px 55px #0008;animation:recordSpin 13s linear infinite}",
 ".story-record-inner{display:grid;place-items:center;width:35%;aspect-ratio:1;border-radius:50%;background:linear-gradient(135deg,#f2c4ff,#a855f7 60%,#54216e);color:#fff;font-size:clamp(28px,6vw,48px);box-shadow:inset 0 0 0 5px #ffffff30}",
 ".story-orbit{position:relative;display:grid;place-items:center;width:190px;height:150px;border:2px solid #ffffff66;border-radius:50%;transform:rotate(-18deg);animation:orbitTurn 8s linear infinite}",
 ".story-orbit span{display:grid;place-items:center;width:100px;height:100px;border-radius:50%;background:#ffffff24;font-size:48px;transform:rotate(18deg);backdrop-filter:blur(8px)}",
 ".story-orbit i,.story-orbit b{position:absolute;width:18px;height:18px;border-radius:50%;background:#ffd58d;top:8px;left:25px}.story-orbit b{background:#b9f5ff;top:auto;left:auto;right:22px;bottom:8px}",
 ".story-calendar{display:flex;flex-direction:column;align-items:center;justify-content:center;width:150px;height:160px;border:1px solid #ffffff80;border-radius:22px;background:#ffffff20;box-shadow:0 20px 55px #0004;backdrop-filter:blur(10px);font-size:22px}",
 ".story-calendar strong{font-size:64px;line-height:1;letter-spacing:-.08em}.story-calendar small{font-size:10px;letter-spacing:.2em}",
 ".story-clock{position:relative;display:grid;place-items:center;width:160px;height:160px;border:2px solid #ffffff88;border-radius:50%;font-size:76px;box-shadow:0 0 0 18px #ffffff12,0 0 0 38px #ffffff09;animation:clockPulse 2.8s ease-in-out infinite}",
 ".story-clock span{position:absolute;right:-15px;bottom:0;font-size:42px;transform:rotate(18deg)}",
 ".story-wave{display:flex;align-items:center;justify-content:center;gap:8px;height:130px}.story-wave i{display:block;width:9px;height:45%;border-radius:9px;background:#ffffffc9;animation:waveDance .8s ease-in-out infinite alternate}.story-wave i:nth-child(2n){height:85%;animation-delay:-.3s}.story-wave i:nth-child(3n){height:60%;animation-delay:-.55s}",
 ".story-sparkles{font-size:clamp(28px,6vw,54px);line-height:1.8;text-align:center;letter-spacing:.12em;text-shadow:0 0 30px #ffffff88;animation:sparkle 2s ease-in-out infinite}",
 ".story-watermark{position:absolute;right:20px;bottom:16px;color:#ffffff70;font-size:9px;font-weight:900;letter-spacing:.2em}",
 ".story-controls{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px}",
 ".story-controls button{padding:11px 18px;border-radius:24px;background:#ffffff18;font-weight:850}.story-controls .story-next{background:#a855f7;color:#fff}.story-controls button:disabled{opacity:.35;cursor:not-allowed}",
 "#story-count{color:#c9bfd0;font-size:11px;font-variant-numeric:tabular-nums}",
 ".story-hint{margin:8px 0 0;text-align:center;color:#a99eaf;font-size:10px}",
 "@keyframes storyIn{from{opacity:0;transform:translateY(12px) scale(.985)}to{opacity:1;transform:none}}",
 "@keyframes storyText{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}",
 "@keyframes storyFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}",
 "@keyframes recordSpin{to{transform:rotate(360deg)}}@keyframes orbitTurn{to{transform:rotate(342deg)}}",
 "@keyframes clockPulse{50%{transform:scale(1.05);box-shadow:0 0 0 25px #ffffff12,0 0 0 48px #ffffff08}}",
 "@keyframes waveDance{to{transform:scaleY(.35)}}@keyframes sparkle{50%{transform:scale(1.07);opacity:.75}}",
 "@media(max-width:520px){.wrapped-story .story-slide{min-height:64vh;padding:24px}.story-visual{min-height:140px}.story-copy h2{font-size:clamp(38px,11vw,64px)}.story-controls button{padding:10px 14px}}",
 "@media(prefers-reduced-motion:reduce){.story-slide,.story-copy,.story-visual,.story-record,.story-orbit,.story-clock,.story-wave i,.story-sparkles{animation:none!important;transition:none!important}}",
  "#wrapped-overlay{align-items:flex-start;overflow-y:auto;overscroll-behavior:contain;padding:max(8px,env(safe-area-inset-top)) 8px max(8px,env(safe-area-inset-bottom))}",
  "#wrapped-overlay .feature-panel{width:min(720px,100%);max-height:calc(100dvh - max(16px,env(safe-area-inset-top) + env(safe-area-inset-bottom)));overflow-y:auto;overscroll-behavior:contain;padding:clamp(12px,3vw,28px)}",
  "#wrapped-overlay .wrapped-story{width:100%;min-width:0}",
  "#wrapped-data-actions[hidden]{display:none!important}",
  "#wrapped-overlay .story-slide{min-height:clamp(280px,calc(100dvh - 270px),590px);padding:clamp(16px,4vw,42px)}",
  "#wrapped-overlay .story-copy h2{font-size:clamp(30px,7.5vw,76px);overflow-wrap:anywhere;word-break:normal}",
  "#wrapped-overlay .story-copy p{font-size:clamp(12px,2vw,14px)}",
  "#wrapped-overlay .story-visual{min-height:clamp(76px,18vh,180px);margin-top:clamp(8px,2vh,20px)}",
  "#wrapped-overlay .story-controls{position:sticky;bottom:0;padding:8px 0 max(4px,env(safe-area-inset-bottom));background:linear-gradient(transparent,#111313 35%)}",
  "#wrapped-overlay .story-controls button{min-width:76px;min-height:42px}",
  "@media(max-width:520px){#wrapped-overlay{padding:env(safe-area-inset-top) 6px env(safe-area-inset-bottom)}#wrapped-overlay .feature-panel{border-radius:16px;padding:12px;max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom))}.wrapped-story .story-progress{gap:3px;margin-bottom:10px}.story-top{margin-bottom:8px}.story-top .feature-kicker{font-size:9px}.story-slide{border-radius:16px}.story-copy h2{font-size:clamp(28px,9vw,48px)}.story-copy p{margin-top:9px;line-height:1.4}.story-visual{min-height:90px;margin-top:8px}.story-clock{width:112px;height:112px;font-size:54px}.story-calendar{width:110px;height:118px}.story-calendar strong{font-size:48px}.story-orbit{width:145px;height:112px}.story-orbit span{width:76px;height:76px;font-size:36px}.story-record{width:clamp(110px,32vw,170px)}.story-wave{height:85px}.story-controls{gap:8px;margin-top:8px}.story-controls button{padding:9px 12px;font-size:12px}.story-hint{margin:5px 0 0}}",
  "@media(max-height:620px){#wrapped-overlay .story-slide{min-height:260px;padding:16px}.story-visual{min-height:65px;margin-top:6px}.story-clock{width:96px;height:96px;font-size:44px}.story-calendar{height:100px}.story-calendar strong{font-size:42px}.story-copy h2{font-size:clamp(27px,6vh,48px)}.story-copy p{margin-top:7px;line-height:1.35}.story-hint{display:none}}",
 ].join('');
 document.head.appendChild(s);
}
function getOverlay(id){
 let el=$(id);
 if(!el){
  el=document.createElement('div');el.id=id;el.className='feature-overlay';
  el.innerHTML='<section class="feature-panel" role="dialog" aria-modal="true"><button type="button" class="feature-close" aria-label="Close dialog">×</button><div class="feature-content"></div></section>';
  document.body.appendChild(el);
 }
 const close=el.querySelector('.feature-close');
 if(close){
  close.type='button';
  close.onclick=e=>{e.preventDefault();e.stopPropagation();if(el.id==='wrapped-overlay'&&audio.dataset.wrappedTrack){audio.pause();audio.dataset.wrappedTrack='';}el.classList.remove('open')};
 }
 el.onclick=e=>{if(e.target===el)el.classList.remove('open')};
 return el;
}
function refreshUI(){
 const a=active(),nav=$('wrapped-nav');
 $('account-label').textContent='Profile';
 // Keep Wrapped reachable even if the device date or cached styles are out of sync.
 nav.hidden=false;
 nav.style.setProperty('display','flex','important');
}
function showAccounts(){
 const el=getOverlay('account-overlay'),box=el.querySelector('.feature-content'),a=active();
 let form='';
 if(!a)form='<form class="profile-form" id="profile-create"><label>Display name<input name="display" maxlength="32" required placeholder="Your display name"></label><label>Username<input name="username" maxlength="20" pattern="[A-Za-z0-9_]+" required placeholder="your_username"></label><button class="feature-primary">Create local profile</button></form>';
 else form='<div class="profile-form"><button class="feature-primary" id="switch-profile">＋ Add another profile</button></div>';
 box.innerHTML='<span class="feature-kicker">ORG MUSIC · LOCAL ACCOUNTS</span><h2>'+(a?'Your profile':'Create your profile')+'</h2><p class="feature-muted">'+(a?'Active on this browser: @'+esc(a.username):'Create a profile saved in this browser.')+'</p>'+form+
 '<div class="profile-list">'+state.accounts.map(x=>'<button class="profile-choice" data-profile="'+x.id+'"><span><strong>'+esc(x.display)+'</strong><small>@'+esc(x.username)+(x.id===state.activeId?' · Current profile':'')+'</small></span><span>'+(x.id===state.activeId?'✓':'›')+'</span></button>').join('')+'</div>'+
 '<div class="profile-warning">These are browser-only profiles, not online accounts. There is no password or cloud sync. Anyone with access to this browser profile may be able to switch profiles or inspect saved data. Clearing site data can erase profiles and Wrapped history.</div>';
 el.classList.add('open');
 const f=$('profile-create');
 if(f)f.onsubmit=e=>{e.preventDefault();const d=new FormData(f),display=String(d.get('display')).trim(),username=String(d.get('username')).trim();if(state.accounts.some(x=>x.username.toLowerCase()===username.toLowerCase())){alert('That username is already used in this browser.');return}const x={id:uid(),display,username,createdAt:new Date().toISOString()};if(state.activeId)snapshotMusic(state.activeId);musicKeys().forEach(k=>localStorage.removeItem(k));state.accounts.push(x);state.activeId=x.id;save();snapshotMusic(x.id);el.classList.remove('open');location.reload()};
 const sw=$('switch-profile');
 if(sw)sw.onclick=()=>{const display=prompt('Display name for the new profile:');if(!display||!display.trim())return;const username=prompt('Username (letters, numbers, underscores):');if(!username||!/^[A-Za-z0-9_]{1,20}$/.test(username.trim())){alert('Use 1–20 letters, numbers, or underscores.');return}if(state.accounts.some(x=>x.username.toLowerCase()===username.trim().toLowerCase())){alert('That username is already used in this browser.');return}const x={id:uid(),display:display.trim().slice(0,32),username:username.trim(),createdAt:new Date().toISOString()};if(state.activeId)snapshotMusic(state.activeId);musicKeys().forEach(k=>localStorage.removeItem(k));state.accounts.push(x);state.activeId=x.id;save();snapshotMusic(x.id);el.classList.remove('open');location.reload()};
 el.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>{el.classList.remove('open');switchAccount(b.dataset.profile)});
}
function showWrapped(){
 const a=active();if(!a){showAccounts();return}
 const year=new Date().getFullYear(),d=getStats(a.id,year),tracks=Object.values(d.tracks||{}).sort((x,y)=>y.plays-x.plays||y.seconds-x.seconds),artists={};
 tracks.forEach(t=>{artists[t.artist||'Unknown artist']=(artists[t.artist||'Unknown artist']||0)+t.seconds});
 const topArtists=Object.entries(artists).sort((x,y)=>y[1]-x[1]),topTracks=tracks.slice(0,5),minutes=Math.floor(d.minutes||0),days=Object.keys(d.days||{}).length,plays=d.plays||0;
 const persona=minutes>10000?'The Soundtrack Devotee':minutes>3000?'The Daily Listener':minutes>500?'The Music Explorer':'The Fresh Start';
 const bestTrack=topTracks[0],bestArtist=topArtists[0];
 const el=getOverlay('wrapped-overlay'),box=el.querySelector('.feature-content');
 const stories=[
  {kicker:'ORG MUSIC PRESENTS',eyebrow:year+' · YOUR YEAR IN SOUND',title:'Your year had a soundtrack.',copy:'Every play, every repeat, every discovery. This was your year in music.',visual:'intro'},
  {kicker:'THE BIG PICTURE',eyebrow:'TIME WELL SPENT',title:minutes.toLocaleString(),unit:'minutes listened',copy:'That is '+(minutes?Math.floor(minutes/60).toLocaleString()+' hours of music':'the beginning of your listening story')+'.',visual:'minutes'},
  ...Array.from({length:3},(_,i)=>{const song=topTracks[i];return{kicker:'YOUR TOP 3 SONGS',eyebrow:'#'+(i+1)+' MOST-PLAYED SONG',title:song?song.title:'Song '+(i+1)+' is waiting',unit:song?song.artist:'Keep listening to unlock this spot',copy:song?song.plays+' plays recorded this year.':'There is not enough listening data for this spot yet.',visual:'track',song:song||null}}),
  ...Array.from({length:3},(_,i)=>{const artist=topArtists[i];return{kicker:'YOUR TOP 3 ARTISTS',eyebrow:'#'+(i+1)+' MOST-LISTENED ARTIST',title:artist?artist[0]:'Artist '+(i+1)+' is waiting',unit:artist?Math.floor(artist[1]/60).toLocaleString()+' minutes together':'Keep listening to unlock this spot',copy:artist?'Your listening time put them at number '+(i+1)+' this year.':'There is not enough listening data for this spot yet.',visual:'artist'}}),
  {kicker:'THE DAILY SOUNDTRACK',eyebrow:'YOU SHOWED UP',title:days.toLocaleString(),unit:'active listening days',copy:plays.toLocaleString()+' total plays across your year.',visual:'days'},
  {kicker:'THAT’S YOUR SOUND',eyebrow:'YOUR LISTENING PERSONA',title:persona,unit:'ORG MUSIC '+year+' WRAPPED',copy:'Thanks for making ORG Music part of your year, '+a.display+'.',visual:'final'}
 ];
 let index=0;
 const artFor=(kind)=>kind==='track'&&bestTrack?'<div class="story-record"><div class="story-record-inner">♫</div></div>':kind==='artist'?'<div class="story-orbit"><span>♫</span><i></i><b></b></div>':kind==='days'?'<div class="story-calendar">✦<strong>'+days+'</strong><small>DAYS</small></div>':kind==='minutes'?'<div class="story-clock">♪<span>♫</span></div>':kind==='final'?'<div class="story-sparkles">✦　♫　✧<br>✧　✦　♪</div>':'<div class="story-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
 box.innerHTML='<div class="wrapped-story" aria-live="polite"><div class="story-progress">'+stories.map((s,i)=>'<span class="'+(i===0?'done':'')+'"><i></i></span>').join('')+'</div><div class="story-top"><span class="feature-kicker">ORG MUSIC · '+year+' WRAPPED</span></div><div class="story-stage" id="story-stage"></div><div class="story-controls"><button class="story-back" id="story-back" aria-label="Previous story">←</button><span id="story-count">1 / '+stories.length+'</span><button class="story-next" id="story-next">Next →</button></div><div id="wrapped-data-actions" class="story-controls" hidden><button type="button" id="wrapped-import">Import JSON</button><button type="button" class="story-next" id="wrapped-export">Export JSON</button><input id="wrapped-json-file" type="file" accept="application/json,.json" hidden></div><p class="story-hint">Tap next to move through your year</p></div>';
 const stage=$('story-stage');
 function renderStory(){
  const s=stories[index],progress=box.querySelectorAll('.story-progress span');
  progress.forEach((p,i)=>{p.classList.toggle('done',i<=index);p.classList.toggle('current',i===index)});
  if(s.song&&typeof window.orgMusicFindTrack==='function'){
   const match=window.orgMusicFindTrack(s.song.title,s.song.artist);
   if(match&&match.url){
    if(audio.dataset.wrappedTrack!==match.id){
     audio.dataset.wrappedTrack=match.id;
     window.orgMusicPlayTrack(match.id);
    }else if(audio.paused){
     audio.play().catch(()=>{});
    }
   }else{audio.pause();audio.dataset.wrappedTrack='';}
  }else if(audio.dataset.wrappedTrack){audio.pause();audio.dataset.wrappedTrack='';}
  stage.innerHTML='<div class="story-slide story-'+s.visual+'"><div class="story-copy"><span class="story-eyebrow">'+s.eyebrow+'</span><h2>'+esc(s.title)+'</h2>'+(s.unit?'<strong class="story-unit">'+esc(s.unit)+'</strong>':'')+'<p>'+esc(s.copy)+'</p></div><div class="story-visual">'+artFor(s.visual)+'</div><span class="story-watermark">ORG MUSIC</span></div>';
  $('story-count').textContent=(index+1)+' / '+stories.length;
  $('story-back').disabled=index===0;
  $('story-next').textContent=index===stories.length-1?'Replay ↻':'Next →';
  $('story-next').setAttribute('aria-label',index===stories.length-1?'Replay Wrapped':'Next story');
  const dataActions=$('wrapped-data-actions');dataActions.hidden=index!==stories.length-1;
  if(index===stories.length-1){
   const exportButton=$('wrapped-export'),importButton=$('wrapped-import'),fileInput=$('wrapped-json-file');
   exportButton.onclick=async()=>{
    const payload={app:'ORG Music',type:'wrapped-export',version:1,year,exportedAt:new Date().toISOString(),stats:getStats(a.id,year)};
    const file=new File([JSON.stringify(payload,null,2)],'org-music-wrapped-'+year+'.json',{type:'application/json'});
    try{
     if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'ORG Music Wrapped '+year});return;}
    }catch(err){if(err&&err.name==='AbortError')return;}
    const url=URL.createObjectURL(file),link=document.createElement('a');
    link.href=url;link.download=file.name;link.target='_blank';link.rel='noopener';document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
   };
   importButton.onclick=()=>{fileInput.value='';fileInput.click();};
   fileInput.onchange=()=>{
    const file=fileInput.files&&fileInput.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=()=>{
     try{
      const payload=JSON.parse(String(reader.result||''));
      if(!payload||payload.app!=='ORG Music'||payload.type!=='wrapped-export'||payload.version!==1||Number(payload.year)!==year||!payload.stats||typeof payload.stats!=='object'||!payload.stats.tracks||typeof payload.stats.tracks!=='object'||Array.isArray(payload.stats.tracks))throw new Error('Choose an ORG Music Wrapped JSON export for '+year+'.');
      const imported=payload.stats;
      if(!Number.isFinite(Number(imported.minutes))||!Number.isFinite(Number(imported.plays))||!imported.days||typeof imported.days!=='object'||Array.isArray(imported.days))throw new Error('The Wrapped data is incomplete or invalid.');
      for(const track of Object.values(imported.tracks)){
       if(!track||typeof track.title!=='string'||typeof track.artist!=='string'||!Number.isFinite(Number(track.plays))||!Number.isFinite(Number(track.seconds)))throw new Error('A track entry in this JSON is invalid.');
      }
      putStats(a.id,year,{tracks:imported.tracks,minutes:Math.max(0,Number(imported.minutes)),plays:Math.max(0,Number(imported.plays)),days:imported.days});
      alert('Wrapped data imported successfully!');showWrapped();
     }catch(err){alert(err.message||'Could not import that JSON file.');}
     finally{fileInput.value='';}
    };
    reader.onerror=()=>{alert('Could not read that JSON file.');fileInput.value='';};
    reader.readAsText(file);
   };
  }
 }
 function next(){index=index===stories.length-1?0:index+1;renderStory()}
 function previous(){if(index>0){index--;renderStory()}}
 $('story-next').onclick=next;$('story-back').onclick=previous;
 stage.onclick=next;
  renderStory();el.classList.add('open');
}
let lastTime=0,lastKey='',lastCountedAt=0;
function info(){return{title:$('dock-title').textContent||'Unknown track',artist:$('dock-subtitle').textContent||'Unknown artist'}}
function recordPlay(){
 const a=active();if(!a)return;const t=info(),key=t.title+'|'+t.artist;
 if(audio.currentTime<1&&(key!==lastKey||Date.now()-lastCountedAt>3000)){
  const year=new Date().getFullYear(),d=getStats(a.id,year);d.tracks[key]=d.tracks[key]||{title:t.title,artist:t.artist,plays:0,seconds:0};d.tracks[key].plays++;d.plays=(d.plays||0)+1;d.days=d.days||{};d.days[new Date().toISOString().slice(0,10)]=true;putStats(a.id,year,d);lastCountedAt=Date.now();
 }
 lastKey=key;lastTime=audio.currentTime;
}
function recordTime(){
 const a=active();if(!a||audio.paused||!Number.isFinite(audio.currentTime))return;
 const current=audio.currentTime,delta=current-lastTime;lastTime=current;if(delta<=0||delta>5)return;
 const t=info(),year=new Date().getFullYear(),d=getStats(a.id,year),key=t.title+'|'+t.artist;
 d.tracks[key]=d.tracks[key]||{title:t.title,artist:t.artist,plays:0,seconds:0};d.tracks[key].seconds+=delta;d.minutes=(d.minutes||0)+delta/60;d.days=d.days||{};d.days[new Date().toISOString().slice(0,10)]=true;putStats(a.id,year,d);
}
initStyle();
// Bind both entry points directly and keep the sidebar shortcut as a fallback.
const accountButton=$('account-button'),wrappedButton=$('wrapped-button'),wrappedNav=$('wrapped-nav');
if(accountButton)accountButton.addEventListener('click',showAccounts);
if(wrappedButton)wrappedButton.addEventListener('click',showWrapped);
if(wrappedNav){wrappedNav.hidden=false;wrappedNav.style.setProperty('display','flex','important');wrappedNav.addEventListener('click',showWrapped);}
audio.addEventListener('play',recordPlay);audio.addEventListener('timeupdate',recordTime);
audio.addEventListener('pause',()=>{lastTime=audio.currentTime});audio.addEventListener('seeking',()=>{lastTime=audio.currentTime});
if(!active()){if(state.accounts.length)state.activeId=state.accounts[0].id;else{const a={id:uid(),display:'Profile',username:'listener',createdAt:new Date().toISOString()};state.accounts.push(a);state.activeId=a.id;snapshotMusic(a.id)}save()}
if(!localStorage.getItem(profileDataKey(state.activeId)))snapshotMusic(state.activeId);
refreshUI();
})();