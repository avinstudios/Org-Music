/* ORG Music — Spotify and YouTube playlist importer.
   Imports playlist metadata and track references only; audio stays with its provider. */
(function(){
 'use strict';
 let sharedConfig=null;
 const REDIRECT=location.origin+location.pathname;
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
  const playlistUrl=prompt('Paste the Spotify playlist URL to import:');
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
  const playlistUrl=prompt('Paste the YouTube playlist URL to import:');
  if(!playlistUrl)return;
  const id=parseYouTubeId(playlistUrl.trim());
  setStatus('Importing YouTube playlist…');
  const imported=await youtubeImport(id);
  imported.sourceUrl=playlistUrl.trim();
  window.dispatchEvent(new CustomEvent('orgmusic:playlist-imported',{detail:imported}));
  setStatus('Imported '+imported.tracks.length+' tracks from YouTube.');
 }

 async function importPlaylist(){
  const choice=prompt('Import a playlist from:\n1. Spotify\n2. YouTube\n\nType Spotify or YouTube.');
  if(!choice)return;
  try{
   if(choice.trim().toLowerCase()==='spotify')await beginSpotify();
   else if(choice.trim().toLowerCase()==='youtube')await beginYouTube();
   else alert('Please enter Spotify or YouTube.');
  }catch(error){setStatus('Playlist import failed: '+error.message);}
 }

 document.addEventListener('DOMContentLoaded',()=>{
  const button=$('import-playlist');
  if(button)button.onclick=importPlaylist;
 });
 finishSpotify();
})();