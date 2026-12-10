/* committee streams: the Assembly's own broadcaster (Jet-Stream / Wowza HLS, the same feed as videonet.co.rs), played in a
   plain <video> (Safari natively, elsewhere with hls.js from jsDelivr). hlsPlayer() answers like YouTube's player
   (getCurrentTime, getPlayerState, mute, seekTo…), so 76-player.js drives both with the same controls.
   The stream address is per viewer and short-lived: the broadcaster's API gives it (JSONP, so no CORS question). */
const JET="https://rrr.sz.xlcdn.com/?account=frametv&type=live&service=wowza&protocol=https&output=playlist.m3u8&format=jsonp&file=";
let jetN=0;
function jetUrl(file){return new Promise((ok,no)=>{const cb="__jet"+(++jetN),s=document.createElement("script");let done=false;
 const end=()=>{done=true;delete window[cb];s.remove()};
 window[cb]=j=>{end();j&&j.data&&!/VDO-X-404/.test(j.data)?ok(j.data):no(new Error("offline"))};
 s.onerror=()=>{if(!done){end();no(new Error("net"))}};setTimeout(()=>{if(!done){end();no(new Error("timeout"))}},10000);
 s.src=JET+encodeURIComponent(file)+"&callback="+cb;document.head.appendChild(s)})}
let hlsLib=null;
const hlsLoad=()=>hlsLib||(hlsLib=new Promise((ok,no)=>{if(window.Hls){ok(window.Hls);return}const s=document.createElement("script");
 s.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.light.min.js";s.onload=()=>ok(window.Hls);s.onerror=()=>{hlsLib=null;no(new Error("hls.js"))};document.head.appendChild(s)}));
const hlsNative=v=>!!v.canPlayType("application/vnd.apple.mpegurl")&&!/Android/i.test(navigator.userAgent);
/* attach a stream to a <video>; small = a muted preview (lowest quality that fits the tile, short buffer) */
async function hlsAttach(v,file,small){const url=await jetUrl(file);
 if(hlsNative(v)){v.src=url;return{destroy(){v.removeAttribute("src");v.load()}}}
 const H=await hlsLoad();if(!H||!H.isSupported()){v.src=url;return{destroy(){v.removeAttribute("src");v.load()}}}
 const h=new H(small?{capLevelToPlayerSize:true,startLevel:0,maxBufferLength:6,liveSyncDurationCount:2}:{liveSyncDurationCount:3,maxBufferLength:30});
 let tries=0;h.on(H.Events.ERROR,(e,d)=>{if(!d.fatal)return;if(d.type===H.ErrorTypes.NETWORK_ERROR&&tries++<5){setTimeout(()=>h.startLoad(),2000*tries)}else if(d.type===H.ErrorTypes.MEDIA_ERROR)h.recoverMediaError()});
 h.loadSource(url);h.attachMedia(v);return h}
/* a player with the YouTube player's answers; states: -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering */
function hlsPlayer(id,file,ev){const el=document.getElementById(id),v=document.createElement("video");
 v.playsInline=true;v.muted=true;v.autoplay=true;v.setAttribute("playsinline","");v.className="hlsv";el.appendChild(v);
 let h=null,st=-1,rate=1,dead=false;const set=s=>{if(s!==st){st=s;ev&&ev.onStateChange&&ev.onStateChange({data:s})}};
 v.addEventListener("playing",()=>set(1));v.addEventListener("pause",()=>set(2));v.addEventListener("waiting",()=>{if(st===1)set(3)});v.addEventListener("ended",()=>set(0));
 hlsAttach(v,file,false).then(x=>{if(dead){x.destroy();return}h=x;ev&&ev.onReady&&ev.onReady()}).catch(()=>set(0));
 const end=()=>{const s=v.seekable;return s&&s.length?s.end(s.length-1):v.duration||0};
 return{getCurrentTime:()=>v.currentTime,getDuration:()=>end(),getPlayerState:()=>st,playVideo:()=>{v.play().catch(()=>{})},pauseVideo:()=>v.pause(),
  seekTo:t=>{const e=end();v.currentTime=Math.max(0,Math.min(t,e?e-.5:t))},mute:()=>{v.muted=true},unMute:()=>{v.muted=false},isMuted:()=>v.muted,
  setVolume:x=>{v.volume=Math.max(0,Math.min(1,x/100))},getVideoData:()=>({isLive:true,video_id:"jet:"+file}),
  setPlaybackRate:r=>{rate=r;v.playbackRate=r},getAvailablePlaybackRates:()=>[1,1.25,1.5,2],
  destroy:()=>{dead=true;try{h&&h.destroy()}catch(e){}v.remove()}}}
/* the broadcaster's archive recordings (plain mp4 on arhiva.videonet.co.rs), with the same answers as YouTube's player:
   Arhiva falls back to them when YouTube no longer has a day's video. video_id = the file's address. */
function mp4Player(id,url,start,ev){const el=document.getElementById(id),v=document.createElement("video");
 v.playsInline=true;v.setAttribute("playsinline","");v.preload="auto";v.className="mp4v";el.appendChild(v);
 let st=-1,want=start||0;const set=s=>{if(s!==st){st=s;ev&&ev.onStateChange&&ev.onStateChange({data:s})}};
 v.addEventListener("playing",()=>set(1));v.addEventListener("pause",()=>set(2));v.addEventListener("waiting",()=>{if(st===1)set(3)});v.addEventListener("ended",()=>set(0));
 v.addEventListener("loadedmetadata",()=>{if(want){try{v.currentTime=want}catch(e){}want=0}ev&&ev.onMeta&&ev.onMeta(v.duration||0)});
 const load=(u,t)=>{want=t||0;v.src=u;v.load();v.play().catch(()=>{})};
 let ready=false;v.addEventListener("loadedmetadata",()=>{if(!ready){ready=true;ev&&ev.onReady&&ev.onReady({target:P})}},{once:true});
 const P={getCurrentTime:()=>v.currentTime,getDuration:()=>v.duration||0,getPlayerState:()=>st,playVideo:()=>{v.play().catch(()=>{})},pauseVideo:()=>v.pause(),
  seekTo:t=>{if(v.readyState<1)want=t;else v.currentTime=Math.max(0,t)},mute:()=>{v.muted=true},unMute:()=>{v.muted=false},isMuted:()=>v.muted,
  setVolume:x=>{v.volume=Math.max(0,Math.min(1,x/100))},getVideoData:()=>({video_id:v.getAttribute("src")||url}),
  loadVideoById:o=>load(o.videoId,o.startSeconds),setPlaybackRate:r=>{v.playbackRate=r},getAvailablePlaybackRates:()=>[1,1.25,1.5,2],
  destroy:()=>{v.pause();v.removeAttribute("src");v.load();v.remove()},mp4:true};
 load(url,start);return P}
