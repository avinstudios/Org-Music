/* ORG Music — Spotify and YouTube playlist importer.
   Imports playlist metadata and track references only; audio stays with its provider. */
(function(){
 'use strict';
 let sharedConfig=null;
 const REDIRECT=location.origin+location.pathname;
 const GOOGLE_CLIENT_ID='1056484953666-lqcdnh52a3n2s62ib4cnf869vkrf728v.apps.googleusercontent.com';
 const $=id=>document.getElementById(id);

 async function readJson(response){
  try{return await response.json();}
  catch(_){throw new Error('The import service returned an unreadable response. Check the Vercel deployment and API routes.');}
 }
 async function getSharedConfig(){
  if(sharedConfig)return sharedConfig;
  const response=await fetch('/api/import-config',{headers:{Accept:'application/json'},cache:'no-store'});
  const data=await readJson(response);
  if(!response.ok)throw new Error(data.error||'Spotify import is not configured. Check the SPOTIFY_CLIENT_ID environment variable in Vercel.');
  if(!data.spotifyClientId)throw new Error('Spotify import is not configured. Check the SPOTIFY_CLIENT_ID environment variable in Vercel.');
  sharedConfig=data;
  return data;
 }

 const b64url=bytes=>btoa(String.fromCharCode.apply(null,new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const randomString=length=>{
  const bytes=new Uint8Array(length);crypto.getRandomValues(bytes);
  return Array.from(bytes,b=>('0'+b.toString(16)).slice(-2)).join('');
 };
 const hash=async value=>b64url(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
 const setStatus=message=>{const status=$('status');if(status)status.textContent=message;};

 function customDialog({title,description='',placeholder='',choices=null,confirmText='Continue'}){
  return new Promise(resolve=>{
   const overlay=document.createElement('div');
   overlay.style.cssText='position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:18px;background:#000b;backdrop-filter:blur(8px);font:14px system-ui,sans-serif;color:#f6f8f6;';
   const panel=document.createElement('section');
   panel.style.cssText='width:min(420px,100%);padding:22px;border-radius:18px;border:1px solid #414941;background:#171b18;box-shadow:0 22px 70px #000a;';
   const heading=document.createElement('h2');heading.textContent=title;heading.style.cssText='font-size:21px;margin:0 0 7px;';
   const copy=document.createElement('p');copy.textContent=description;copy.style.cssText='color:#a7b0a9;font-size:12px;margin:0 0 17px;';
   panel.append(heading,copy);
   let input=null;
   if(placeholder){input=document.createElement('input');input.type='url';input.placeholder=placeholder;input.autocomplete='url';input.style.cssText='width:100%;padding:12px;border-radius:10px;border:1px solid #414941;background:#252c27;color:#fff;outline-color:#a855f7;';panel.appendChild(input);}
   const actions=document.createElement('div');actions.style.cssText='display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap;margin-top:18px;';
   const finish=value=>{overlay.remove();resolve(value);};
   const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.style.cssText='padding:10px 15px;border-radius:22px;background:#303830;color:#fff;border:0;';cancel.onclick=()=>finish(null);actions.appendChild(cancel);
   if(choices){
    choices.forEach(choice=>{const button=document.createElement('button');button.textContent=choice.label;button.style.cssText='padding:10px 15px;border-radius:22px;background:#a855f7;color:#fff;border:0;font-weight:700;';button.onclick=()=>finish(choice.value);actions.insertBefore(button,cancel);});
   }else{
    const submit=document.createElement('button');submit.textContent=confirmText;submit.style.cssText='padding:10px 15px;border-radius:22px;background:#a855f7;color:#fff;border:0;font-weight:700;';submit.onclick=()=>finish(input?.value.trim()||null);actions.insertBefore(submit,cancel);
    input?.addEventListener('keydown',event=>{if(event.key==='Enter')submit.click();});
   }
   panel.appendChild(actions);overlay.appendChild(panel);overlay.addEventListener('click',event=>{if(event.target===overlay)finish(null);});
   document.body.appendChild(overlay);if(input)input.focus();
  });
 }


 const parseSpotifyId=input=>{
  let url;
  try{url=new URL(input);}catch(_){throw new Error('Paste a valid Spotify playlist URL.');}
  if(url.hostname!=='open.spotify.com')throw new Error('Paste a Spotify playlist URL from open.spotify.com.');
  const match=url.pathname.match(/\/playlist\/([A-Za-z0-9]+)/);
  if(!match)throw new Error('That Spotify link does not contain a playlist ID.');
  return match[1];
 };
 const parseYouTubeId=input=>{
  let url;
  try{url=new URL(input);}catch(_){throw new Error('Paste a valid YouTube playlist URL.');}
  if(!['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(url.hostname))throw new Error('Paste a YouTube playlist URL.');
  const id=url.searchParams.get('list');
  if(!id)throw new Error('That YouTube link does not contain a playlist ID.');
  return id;
 };

 async function spotifyRequest(url,token){
  const response=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'}});
  const data=await readJson(response);
  if(!response.ok){
   const detail=data.error?.message||data.error_description||data.message;
   if(response.status===401)throw new Error('Spotify authorization expired or was rejected. Please import again and approve access.');
   if(response.status===403)throw new Error('Spotify denied playlist access. Check the playlist visibility and your app access tier.');
   if(response.status===404)throw new Error('Spotify could not find that playlist or does not make it available to this account.');
   if(response.status===429)throw new Error('Spotify is temporarily rate-limiting imports. Wait a moment and try again.');
   throw new Error(detail||'Spotify could not return this playlist.');
  }
  return data;
 }

 async function spotifyImport(id,token){
  let url='https://api.spotify.com/v1/playlists/'+encodeURIComponent(id)+'/items?limit=100';
  const metaPromise=spotifyRequest('https://api.spotify.com/v1/playlists/'+encodeURIComponent(id),token).catch(()=>null);
  const tracks=[];
  const maxTracks=500;
  while(url&&tracks.length<maxTracks){
   const data=await spotifyRequest(url,token);
   (data.items||[]).forEach(entry=>{
    if(tracks.length>=maxTracks)return;
    // December 2026 playlist responses use "item"; retain "track" compatibility.
    const t=entry?.item||entry?.track;
    if(!t||!t.id)return; // Skip unavailable items and local files without a Spotify ID.
    const isEpisode=t.type==='episode';
    const artists=isEpisode?[]:(t.artists||[]).map(a=>a.name).filter(Boolean);
    const artwork=isEpisode
     ?(t.images?.[0]?.url||t.show?.images?.[0]?.url||'')
     :(t.album?.images?.[0]?.url||'');
    const providerUrl=t.external_urls?.spotify||
     ('https://open.spotify.com/'+(isEpisode?'episode/':'track/')+encodeURIComponent(t.id));
    tracks.push({
     id:'spotify-'+t.id,
     title:t.name||'Unknown item',
     artist:isEpisode?(t.show?.name||t.publisher||'Podcast'):(artists.join(', ')||'Unknown artist'),
     album:isEpisode?(t.show?.name||''):(t.album?.name||''),
     artwork,provider:'Spotify',providerUrl
    });
   });
   url=data.next||null;
  }
  const meta=await metaPromise;
  return {
   name:meta?.name||'Spotify playlist',
   provider:'Spotify',
   providerUrl:meta?.external_urls?.spotify||('https://open.spotify.com/playlist/'+id),
   artwork:meta?.images?.[0]?.url||'',
   tracks,
   truncated:!!url
  };
 }

 async function youtubeImport(id){
  const response=await fetch('/api/youtube-playlist',{
   method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({playlistId:id}),cache:'no-store'
  });
  const data=await readJson(response);
  if(!response.ok)throw new Error(data.error||'YouTube could not load this playlist. Check the YOUTUBE_API_KEY environment variable in Vercel.');
  return data;
 }

 async function fetchSpotifyToken(code,verifier,clientId){
  const body=new URLSearchParams({
   client_id:clientId,grant_type:'authorization_code',code,
   redirect_uri:REDIRECT,code_verifier:verifier
  });
  const response=await fetch('https://accounts.spotify.com/api/token',{
   method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body
  });
  const data=await readJson(response);
  if(!response.ok)throw new Error(data.error_description||data.error||'Spotify sign-in failed.');
  return data.access_token;
 }

 async function beginSpotify(){
  const config=await getSharedConfig();
  const playlistUrl=await customDialog({title:'Import Spotify playlist',description:'Paste a Spotify playlist link to import it into ORG Music.',placeholder:'https://open.spotify.com/playlist/…'});
  if(!playlistUrl)return;
  const playlistId=parseSpotifyId(playlistUrl.trim());
  const verifier=randomString(32)+randomString(32);
  const challenge=await hash(verifier);
  const state=randomString(24);
  sessionStorage.setItem('orgmusic.spotify.pending',JSON.stringify({
   verifier,state,playlistId,playlistUrl:playlistUrl.trim()
  }));
  const params=new URLSearchParams({
   response_type:'code',client_id:config.spotifyClientId,
   scope:'playlist-read-private playlist-read-collaborative',
   redirect_uri:REDIRECT,state,code_challenge_method:'S256',code_challenge:challenge
  });
  location.href='https://accounts.spotify.com/authorize?'+params.toString();
 }

 async function finishSpotify(){
  const params=new URLSearchParams(location.search);
  const code=params.get('code');
  const oauthError=params.get('error');
  if(!code&&!oauthError)return;
  const pendingText=sessionStorage.getItem('orgmusic.spotify.pending');
  if(!pendingText)return;
  sessionStorage.removeItem('orgmusic.spotify.pending');
  try{
   const pending=JSON.parse(pendingText);
   if(params.get('state')!==pending.state)throw new Error('Spotify sign-in state did not match. Please try again.');
   if(oauthError)throw new Error(oauthError==='access_denied'?'Spotify access was cancelled. No playlist was imported.':'Spotify authorization failed: '+oauthError);
   const config=await getSharedConfig();
   const token=await fetchSpotifyToken(code,pending.verifier,config.spotifyClientId);
   const imported=await spotifyImport(pending.playlistId,token);
   imported.sourceUrl=pending.playlistUrl;
   window.dispatchEvent(new CustomEvent('orgmusic:playlist-imported',{detail:imported}));
   setStatus('Imported '+imported.tracks.length+' tracks from Spotify.'+(imported.truncated?' (First 500 items imported.)':''));
  }catch(error){setStatus('Spotify import failed: '+error.message);}
  history.replaceState({},document.title,REDIRECT);
 }

 async function beginYouTube(){
  const playlistUrl=await customDialog({title:'Import YouTube playlist',description:'Paste a public YouTube playlist link.',placeholder:'https://www.youtube.com/playlist?list=…'});
  if(!playlistUrl)return;
  const id=parseYouTubeId(playlistUrl.trim());
  setStatus('Importing YouTube playlist…');
  const imported=await youtubeImport(id);
  imported.sourceUrl=playlistUrl.trim();
  window.dispatchEvent(new CustomEvent('orgmusic:playlist-imported',{detail:imported}));
  setStatus('Imported '+imported.tracks.length+' tracks from YouTube.');
 }


 let googleTokenClient=null;
 let googleAccessToken=null;
 let googlePlaylists=[];
 function loadGoogleIdentity(){
  return new Promise((resolve,reject)=>{
   if(window.google?.accounts?.oauth2){resolve();return;}
   const existing=document.querySelector('script[data-org-google-identity]');
   if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',()=>reject(new Error('Google sign-in could not load.')), {once:true});return;}
   const script=document.createElement('script');
   script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;
   script.dataset.orgGoogleIdentity='1';
   script.onload=resolve;script.onerror=()=>reject(new Error('Google sign-in could not load.'));
   document.head.appendChild(script);
  });
 }
 async function youtubeApi(path,params,token){
  const url=new URL('https://www.googleapis.com/youtube/v3/'+path);
  Object.entries(params).forEach(([key,value])=>url.searchParams.set(key,String(value)));
  const response=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'}});
  const data=await readJson(response);
  if(!response.ok)throw new Error(data.error?.message||'YouTube could not access this account.');
  return data;
 }
 function googleAuthorize(){
  return new Promise((resolve,reject)=>{
   try{
    googleTokenClient=google.accounts.oauth2.initTokenClient({
     client_id:GOOGLE_CLIENT_ID,
     scope:'https://www.googleapis.com/auth/youtube.readonly',
     callback:result=>{
      if(result?.error){reject(new Error(result.error_description||result.error));return;}
      if(!result?.access_token){reject(new Error('Google did not return an access token.'));return;}
      googleAccessToken=result.access_token;resolve(result.access_token);
     },
     error_callback:error=>reject(new Error(error?.message||'Google sign-in was closed or blocked.'))
    });
    googleTokenClient.requestAccessToken({prompt:'consent'});
   }catch(error){reject(error);}
  });
 }
 async function getAccountPlaylists(token){
  const all=[];let pageToken='';
  do{
   const params={part:'snippet,contentDetails',mine:'true',maxResults:'50'};
   if(pageToken)params.pageToken=pageToken;
   const data=await youtubeApi('playlists',params,token);
   all.push(...(data.items||[]));
   pageToken=data.nextPageToken||'';
  }while(pageToken&&all.length<500);
  return all;
 }
 function showYoutubePlaylistPicker(items){
  return new Promise(resolve=>{
   const old=document.getElementById('org-youtube-picker');if(old)old.remove();
   const overlay=document.createElement('div');overlay.id='org-youtube-picker';
   overlay.style.cssText='position:fixed;inset:0;z-index:9999;background:#000b;backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:16px;font:14px system-ui,sans-serif;color:#f7f7f7;';
   const panel=document.createElement('section');
   panel.style.cssText='width:min(540px,100%);max-height:85vh;overflow:auto;background:#171b18;border:1px solid #414941;border-radius:18px;padding:20px;box-shadow:0 20px 70px #0009;';
   panel.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h2 style="margin:0;font-size:21px">Import from YouTube</h2><button type="button" data-close aria-label="Close" style="font-size:25px;background:#303830;color:white;border:0;border-radius:50%;width:36px;height:36px">×</button></div><p style="color:#b7c0b8;font-size:12px;margin:7px 0 14px">Choose the playlists you want to bring into ORG Music.</p><div data-list style="display:grid;gap:7px"></div><div style="display:flex;gap:8px;justify-content:space-between;align-items:center;margin-top:15px;flex-wrap:wrap"><button type="button" data-all style="background:#303830;color:white;border:0;border-radius:20px;padding:10px 14px">Select all</button><button type="button" data-import style="background:#a855f7;color:white;border:0;border-radius:20px;padding:11px 18px;font-weight:800">Import selected</button></div>';
   const list=panel.querySelector('[data-list]');
   if(!items.length)list.innerHTML='<p style="color:#b7c0b8">No playlists were found on this YouTube account.</p>';
   items.forEach((item,index)=>{
    const label=document.createElement('label');
    label.style.cssText='display:flex;align-items:center;gap:11px;padding:11px;background:#252c27;border-radius:10px;cursor:pointer;';
    const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.value=String(index);checkbox.style.cssText='width:18px;height:18px;accent-color:#a855f7';
    const title=document.createElement('span');title.style.cssText='min-width:0;flex:1';
    const strong=document.createElement('strong');strong.textContent=item.snippet?.title||'Untitled playlist';strong.style.cssText='display:block;overflow-wrap:anywhere';
    const small=document.createElement('small');small.textContent=(item.contentDetails?.itemCount??0)+' videos';small.style.cssText='display:block;color:#b7c0b8;font-size:11px';
    title.append(strong,small);label.append(checkbox,title);list.appendChild(label);
   });
   let settled=false;
   const finish=value=>{if(settled)return;settled=true;overlay.remove();resolve(value);};
   panel.querySelector('[data-close]').onclick=()=>finish([]);
   panel.querySelector('[data-all]').onclick=()=>{const boxes=[...list.querySelectorAll('input')];const select=boxes.some(box=>!box.checked);boxes.forEach(box=>box.checked=select);panel.querySelector('[data-all]').textContent=select?'Clear selection':'Select all';};
   panel.querySelector('[data-import]').onclick=()=>finish([...list.querySelectorAll('input:checked')].map(box=>items[Number(box.value)]));
   overlay.addEventListener('click',event=>{if(event.target===overlay)finish([]);});
   overlay.appendChild(panel);document.body.appendChild(overlay);
  });
 }
 async function importYoutubeAccount(){
  setStatus('Connecting to Google…');
  await loadGoogleIdentity();
  const token=await googleAuthorize();
  setStatus('Loading your YouTube playlists…');
  const items=await getAccountPlaylists(token);
  const selected=await showYoutubePlaylistPicker(items);
  if(!selected.length){setStatus('No YouTube playlists selected.');return;}
  let importedCount=0;
  for(let i=0;i<selected.length;i++){
   const playlist=selected[i],tracks=[];let pageToken='';
   setStatus('Importing '+(playlist.snippet?.title||'playlist')+' ('+(i+1)+' of '+selected.length+')…');
   do{
    const params={part:'snippet,contentDetails',playlistId:playlist.id,maxResults:'50'};
    if(pageToken)params.pageToken=pageToken;
    const page=await youtubeApi('playlistItems',params,token);
    for(const item of page.items||[]){
     const s=item.snippet||{},videoId=s.resourceId?.videoId;
     if(!videoId)continue;
     tracks.push({id:'youtube-'+videoId,title:s.title||'Unavailable video',artist:s.videoOwnerChannelTitle||s.channelTitle||'YouTube',album:'',artwork:s.thumbnails?.medium?.url||s.thumbnails?.default?.url||'',provider:'YouTube',providerUrl:'https://www.youtube.com/watch?v='+encodeURIComponent(videoId)});
    }
    pageToken=page.nextPageToken||'';
   }while(pageToken&&tracks.length<500);
   const id=playlist.id;
   window.dispatchEvent(new CustomEvent('orgmusic:playlist-imported',{detail:{
    name:playlist.snippet?.title||'YouTube playlist',provider:'YouTube',
    providerUrl:'https://www.youtube.com/playlist?list='+encodeURIComponent(id),
    artwork:playlist.snippet?.thumbnails?.medium?.url||playlist.snippet?.thumbnails?.default?.url||'',
    tracks,truncated:!!pageToken
   }}));
   importedCount++;
  }
  googleAccessToken=null;
  setStatus('Imported '+importedCount+' YouTube playlist'+(importedCount===1?'':'s')+' into ORG Music.');
 }

 async function importPlaylist(){
  const choice=await customDialog({title:'Import music',description:'Choose where you want to import playlists from.',choices:[{label:'Spotify',value:'spotify'},{label:'YouTube link',value:'youtube'},{label:'YouTube account',value:'account'}]});
  if(!choice)return;
  try{
   if(choice.trim().toLowerCase()==='spotify')await beginSpotify();
   else if(choice.trim().toLowerCase()==='youtube')await beginYouTube();
   else if(['account','youtube account','3'].includes(choice.trim().toLowerCase()))await importYoutubeAccount();
   
  }catch(error){setStatus('Playlist import failed: '+error.message);}
 }

 document.addEventListener('DOMContentLoaded',()=>{
  const button=$('import-playlist');
  if(button)button.onclick=importPlaylist;
 });
 finishSpotify();
})();