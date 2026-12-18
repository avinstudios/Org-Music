/* ORG Music — Spotify and YouTube playlist importer.
   Imports playlist metadata and track references only; audio stays with its provider. */
(function(){
 'use strict';
 const KEY_SPOTIFY='orgmusic.spotify.clientId';
 const KEY_YOUTUBE='orgmusic.youtube.apiKey';
 const REDIRECT=location.origin+location.pathname;
 const $=id=>document.getElementById(id);
 const b64url=bytes=>btoa(String.fromCharCode.apply(null,new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const randomString=length=>{
  const bytes=new Uint8Array(length);crypto.getRandomValues(bytes);
  return Array.from(bytes,b=>('0'+b.toString(16)).slice(-2)).join('');
 };
 const hash=async value=>b64url(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
 const setStatus=message=>{const status=$('status');if(status)status.textContent=message;};
 const askConfig=(key,label)=>{
  let value=localStorage.getItem(key)||'';
  if(!value)value=prompt('Enter your '+label+'. You can add it later in the import setup.');
  if(value&&value.trim()){localStorage.setItem(key,value.trim());return value.trim();}
  return '';
 };
 const parseSpotifyId=input=>{
  const url=new URL(input);
  if(url.hostname!=='open.spotify.com')throw new Error('Paste a Spotify playlist URL from open.spotify.com.');
  const match=url.pathname.match(/\/playlist\/([A-Za-z0-9]+)/);
  if(!match)throw new Error('That Spotify link does not contain a playlist ID.');
  return match[1];
 };
 const parseYouTubeId=input=>{
  const url=new URL(input);
  if(!['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(url.hostname))throw new Error('Paste a YouTube playlist URL.');
  const id=url.searchParams.get('list');
  if(!id)throw new Error('That YouTube link does not contain a playlist ID.');
  return id;
 };
 async function spotifyImport(id,token){
  let url='https://api.spotify.com/v1/playlists/'+encodeURIComponent(id)+'/items?limit=100';
  let meta=null,tracks=[];
  while(url){
   const response=await fetch(url,{headers:{Authorization:'Bearer '+token}});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error?.message||'Spotify could not return this playlist. Check access and app permissions.');
   if(!meta){
    const details=await fetch('https://api.spotify.com/v1/playlists/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+token}});
    const info=await details.json();
    if(details.ok)meta=info;
   }
   (data.items||[]).forEach(item=>{
    const t=item.track||item.item;
    if(!t||!t.id)return;
    tracks.push({
     id:'spotify-'+t.id,title:t.name||'Unknown track',
     artist:(t.artists||[]).map(a=>a.name).join(', ')||'Unknown artist',
     album:t.album?.name||'',artwork:t.album?.images?.[0]?.url||'',
     provider:'Spotify',providerUrl:t.external_urls?.spotify||('https://open.spotify.com/track/'+t.id)
    });
   });
   url=data.next;
  }
  return {name:meta?.name||'Spotify playlist',provider:'Spotify',providerUrl:meta?.external_urls?.spotify||('https://open.spotify.com/playlist/'+id),artwork:meta?.images?.[0]?.url||'',tracks};
 }
 async function youtubeImport(id,key){
  const base='https://www.googleapis.com/youtube/v3/';
  const query=new URLSearchParams({part:'snippet',id,key});
  const details=await fetch(base+'playlists?'+query.toString());
  const detailData=await details.json();
  if(!details.ok)throw new Error(detailData.error?.message||'YouTube could not read this playlist.');
  const meta=detailData.items?.[0]?.snippet;
  if(!meta)throw new Error('YouTube playlist was not found or is not public.');
  let pageToken='',tracks=[];
  do{
   const params=new URLSearchParams({part:'snippet,contentDetails',playlistId:id,maxResults:'50',key});
   if(pageToken)params.set('pageToken',pageToken);
   const response=await fetch(base+'playlistItems?'+params.toString());
   const data=await response.json();
   if(!response.ok)throw new Error(data.error?.message||'YouTube could not load playlist tracks.');
   (data.items||[]).forEach(item=>{
    const s=item.snippet||{},videoId=s.resourceId?.videoId;
    if(!videoId)return;
    tracks.push({
     id:'youtube-'+videoId,title:s.title||'Unavailable video',
     artist:s.videoOwnerChannelTitle||s.channelTitle||'YouTube',
     album:'',artwork:s.thumbnails?.medium?.url||s.thumbnails?.default?.url||'',
     provider:'YouTube',providerUrl:'https://www.youtube.com/watch?v='+encodeURIComponent(videoId)
    });
   });
   pageToken=data.nextPageToken||'';
  }while(pageToken);
  return {name:meta.title||'YouTube playlist',provider:'YouTube',providerUrl:'https://www.youtube.com/playlist?list='+encodeURIComponent(id),artwork:meta.thumbnails?.medium?.url||meta.thumbnails?.default?.url||'',tracks};
 }
 async function fetchSpotifyToken(code,verifier,clientId){
  const body=new URLSearchParams({client_id:clientId,grant_type:'authorization_code',code,redirect_uri:REDIRECT,code_verifier:verifier});
  const response=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error_description||data.error||'Spotify sign-in failed.');
  return data.access_token;
 }
 async function beginSpotify(){
  const clientId=askConfig(KEY_SPOTIFY,'Spotify Client ID');
  if(!clientId){setStatus('Spotify import needs a Client ID.');return;}
  const playlistUrl=prompt('Paste the Spotify playlist URL to import:');
  if(!playlistUrl)return;
  const playlistId=parseSpotifyId(playlistUrl.trim());
  const verifier=randomString(32)+randomString(32);
  const challenge=await hash(verifier);
  const state=randomString(24);
  sessionStorage.setItem('orgmusic.spotify.pending',JSON.stringify({verifier,state,playlistId,playlistUrl:playlistUrl.trim()}));
  const params=new URLSearchParams({
   response_type:'code',client_id:clientId,scope:'playlist-read-private playlist-read-collaborative',
   redirect_uri:REDIRECT,state,code_challenge_method:'S256',code_challenge:challenge
  });
  location.href='https://accounts.spotify.com/authorize?'+params.toString();
 }
 async function finishSpotify(){
  const params=new URLSearchParams(location.search),code=params.get('code');
  if(!code)return;
  const pendingText=sessionStorage.getItem('orgmusic.spotify.pending');
  if(!pendingText)return;
  sessionStorage.removeItem('orgmusic.spotify.pending');
  try{
   const pending=JSON.parse(pendingText);
   if(params.get('state')!==pending.state)throw new Error('Spotify sign-in state did not match. Please try again.');
   const clientId=localStorage.getItem(KEY_SPOTIFY);
   const token=await fetchSpotifyToken(code,pending.verifier,clientId);
   const imported=await spotifyImport(pending.playlistId,token);
   imported.sourceUrl=pending.playlistUrl;
   window.dispatchEvent(new CustomEvent('orgmusic:playlist-imported',{detail:imported}));
   setStatus('Imported '+imported.tracks.length+' tracks from Spotify.');
  }catch(error){setStatus('Spotify import failed: '+error.message);}
  history.replaceState({},document.title,REDIRECT);
 }
 async function beginYouTube(){
  const key=askConfig(KEY_YOUTUBE,'YouTube Data API key');
  if(!key){setStatus('YouTube import needs an API key.');return;}
  const playlistUrl=prompt('Paste the YouTube playlist URL to import:');
  if(!playlistUrl)return;
  const id=parseYouTubeId(playlistUrl.trim());
  setStatus('Importing YouTube playlist…');
  const imported=await youtubeImport(id,key);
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