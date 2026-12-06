(()=>{'use strict';
const KEY='orgmusic.localAccounts.v1', $=id=>document.getElementById(id), audio=$('audio');
let state={accounts:[],activeId:null};
try{state=JSON.parse(localStorage.getItem(KEY)||'null')||state}catch(e){}
if(!Array.isArray(state.accounts))state.accounts=[];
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
 '.feature-close{position:absolute;right:16px;top:16px;width:36px;height:36px;border-radius:50%;background:#ffffff18;font-size:22px}',
 '.feature-kicker{color:#cda5f5;font-size:10px;font-weight:900;letter-spacing:.17em;text-transform:uppercase}.feature-panel h2{margin:9px 42px 8px 0;font-size:clamp(29px,6vw,46px);line-height:1;letter-spacing:-.06em}.feature-muted{color:#bdb4c4;font-size:12px}',
 '.profile-form{display:grid;gap:12px;margin-top:22px}.profile-form label{display:grid;gap:6px;color:#d8d0df;font-size:11px;font-weight:700}.profile-form input{width:100%;padding:12px 14px;border:1px solid #ffffff24;border-radius:10px;background:#ffffff0d;color:#fff}',
 '.feature-primary,.feature-secondary{padding:12px 17px;border-radius:24px;font-weight:850}.feature-primary{background:#a855f7;color:white}.profile-list,.wrap-list{display:grid;gap:8px;margin:16px 0}',
 '.profile-choice{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:12px;background:#ffffff10;text-align:left}.profile-choice small{display:block;color:#bdb4c4}',
 '.profile-warning{margin-top:18px;padding:12px;border-radius:10px;background:#ffffff0b;color:#bdb4c4;font-size:11px;line-height:1.5}',
 '.wrap-hero{padding:22px;border-radius:17px;background:radial-gradient(circle at 85% 15%,#c084fc88,transparent 40%),linear-gradient(125deg,#53236e,#21162d 70%);margin:20px 0}.wrap-hero strong{display:block;font-size:clamp(38px,9vw,70px);letter-spacing:-.08em;line-height:1}',
 '.wrap-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.wrap-stat{padding:15px;border:1px solid #ffffff16;border-radius:13px;background:#ffffff0b}.wrap-stat small{display:block;color:#bdb4c4;font-size:10px;text-transform:uppercase;letter-spacing:.1em}.wrap-stat strong{display:block;margin-top:5px;font-size:clamp(22px,5vw,34px);letter-spacing:-.05em}',
 '.wrap-row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;background:#ffffff0c}.wrap-rank{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;background:#a855f733;color:#e6c8ff;font-weight:900}.wrap-row span:nth-child(2){flex:1;min-width:0}.wrap-row strong,.wrap-row small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wrap-row small{color:#bdb4c4;font-size:10px}.wrap-empty{padding:18px;border:1px dashed #ffffff2a;border-radius:12px;color:#bdb4c4;font-size:12px}',
 '#wrapped-nav{display:none}@media(max-width:800px){.account-button span{max-width:88px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.feature-panel{padding:22px}}'
 ].join('');
 document.head.appendChild(s);
}
function getOverlay(id){
 let el=$(id);if(el)return el;
 el=document.createElement('div');el.id=id;el.className='feature-overlay';
 el.innerHTML='<section class="feature-panel" role="dialog" aria-modal="true"><button class="feature-close" aria-label="Close">×</button><div class="feature-content"></div></section>';
 document.body.appendChild(el);
 el.querySelector('.feature-close').onclick=()=>el.classList.remove('open');
 el.onclick=e=>{if(e.target===el)el.classList.remove('open')};
 return el;
}
function refreshUI(){
 const a=active(),nav=$('wrapped-nav'),december=new Date().getMonth()===11;
 $('account-label').textContent=a?'@'+a.username:'Set up profile';
 nav.style.display=december?'flex':'none';nav.hidden=!december;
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
 const topArtists=Object.entries(artists).sort((x,y)=>y[1]-x[1]).slice(0,5),topTracks=tracks.slice(0,5),minutes=Math.floor(d.minutes||0),days=Object.keys(d.days||{}).length;
 const persona=minutes>10000?'The Soundtrack Devotee':minutes>3000?'The Daily Listener':minutes>500?'The Music Explorer':'The Fresh Start';
 const el=getOverlay('wrapped-overlay'),box=el.querySelector('.feature-content');
 const trackRows=topTracks.length?topTracks.map((t,i)=>'<div class="wrap-row"><span class="wrap-rank">'+(i+1)+'</span><span><strong>'+esc(t.title)+'</strong><small>'+esc(t.artist)+' · '+t.plays+' plays</small></span></div>').join(''):'<div class="wrap-empty">Your top tracks will appear here as you listen.</div>';
 const artistRows=topArtists.length?topArtists.map((t,i)=>'<div class="wrap-row"><span class="wrap-rank">'+(i+1)+'</span><span><strong>'+esc(t[0])+'</strong><small>'+Math.floor(t[1]/60).toLocaleString()+' minutes listened</small></span></div>').join(''):'<div class="wrap-empty">Your top artists will appear here as you listen.</div>';
 box.innerHTML='<span class="feature-kicker">ORG MUSIC · YOUR YEAR IN SOUND</span><h2>'+year+' Wrapped</h2><p class="feature-muted">A look back at listening recorded in this browser, '+esc(a.display)+'.</p>'+
 '<div class="wrap-hero"><span class="feature-kicker">YOUR LISTENING PERSONA</span><strong>'+persona+'</strong><span class="feature-muted">Every play adds to your story.</span></div>'+
 '<div class="wrap-grid"><div class="wrap-stat"><small>Minutes listened</small><strong>'+minutes.toLocaleString()+'</strong></div><div class="wrap-stat"><small>Tracks played</small><strong>'+(d.plays||0).toLocaleString()+'</strong></div><div class="wrap-stat"><small>Artists explored</small><strong>'+Object.keys(artists).length+'</strong></div><div class="wrap-stat"><small>Active listening days</small><strong>'+days+'</strong></div></div>'+
 '<h3>Top tracks</h3><div class="wrap-list">'+trackRows+'</div><h3>Your top artists</h3><div class="wrap-list">'+artistRows+'</div>'+
 '<div class="profile-warning">Wrapped starts collecting stats after this feature is installed. It only counts playback recorded in this browser for this profile; older listening history cannot be reconstructed.</div><button class="feature-primary" id="wrapped-share">Copy Wrapped summary</button>';
 el.classList.add('open');
 $('wrapped-share').onclick=()=>{const summary='ORG Music '+year+' Wrapped\n'+a.display+' (@'+a.username+')\n'+minutes+' minutes listened · '+(d.plays||0)+' tracks played\nTop artists: '+(topArtists.map(x=>x[0]).join(', ')||'Not yet available')+'\nTop tracks: '+(topTracks.map(x=>x.title).join(', ')||'Not yet available');if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(summary).then(()=>$('wrapped-share').textContent='Copied!').catch(()=>alert(summary));else alert(summary)};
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
$('account-button').onclick=showAccounts;$('wrapped-nav').onclick=showWrapped;
audio.addEventListener('play',recordPlay);audio.addEventListener('timeupdate',recordTime);
audio.addEventListener('pause',()=>{lastTime=audio.currentTime});audio.addEventListener('seeking',()=>{lastTime=audio.currentTime});
if(!active()){if(state.accounts.length)state.activeId=state.accounts[0].id;else{const a={id:uid(),display:'Local Listener',username:'listener',createdAt:new Date().toISOString()};state.accounts.push(a);state.activeId=a.id;snapshotMusic(a.id)}save()}
if(!localStorage.getItem(profileDataKey(state.activeId)))snapshotMusic(state.activeId);
refreshUI();
})();