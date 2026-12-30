(()=>{
'use strict';
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q));
$('finalStars').innerHTML=titleArt.chart(6,3);
const stage=cinematography($('movie')),duration=scenes.length-.15,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const fmt=n=>String(n).padStart(2,'0'),time=p=>fmt(Math.floor(p*12/60))+':'+fmt(Math.floor(p*12)%60);
const media=matchMedia('(prefers-reduced-motion: reduce)');
const smooth=(a,b,t)=>{const f=clamp((t-a)/(b-a));return f*f*(3-2*f)};
const captionOffset=n=>n>17.3 && n<21.6 ? .09 : 0;
const at=n=>clamp(Math.round(n-captionOffset(n)),0,scenes.length-1),maxScroll=()=>document.documentElement.scrollHeight-innerHeight;
const menu=$('menu'),detail=$('detail'),scrub=$('scrub');
let paused=false;
let reduced=media.matches,play=false,enabled=false,captions=true,held=false;
let p=clamp(scrollY/maxScroll())*duration,target=p,jump=null,scene=-1,t=0,last=0,drawTime=-1,changed=0,pending=-1,slow=0;
let mx=0,my=0,tx=0,ty=0,touched=0,dragging=false,dirty=true,ended=false,position=-1;
// Native vertical scrolling and an inertial orbit share a single playhead.
const view={mass:1,yaw:0,pitch:0,zoom:1,focus:0};
let az=0,el=0,lens=1,inspect=false,finger=null,spin=0,grab=false,restorePlay=false;
const surface=$('movie');
function massChange(){view.mass=Number($('mass').value)/100;$('massText').textContent=$('mass').value+'%';dirty=true}
$('mass').oninput=massChange;
function reset(){$('mass').value=100;massChange();az=el=spin=0;lens=1;dirty=true}
function orbitMode(on,resume=true){
 if(on===inspect)return;
 if(on){restorePlay=play;scrollMode();if(at(p)===27)p=27;target=p;sync()}
 else {reset();finger=null}
 inspect=on;dirty=true;
 document.body.classList.toggle('inspecting',on);
 $('orbitUI').hidden=!on;
 $('orbitTitle').textContent=at(p)?scenes[at(p)][1]:'The black hole';
 $('massControl').hidden=!on||at(p)!==27;
 $('guidance').textContent=at(p)===27?'Drag to shift the alignment':stage.hardware?'Drag to orbit':'Drag to explore';
 if(on)$('exitView').focus({preventScroll:true});
 else if(resume){$('inspect').focus({preventScroll:true});if(restorePlay)playback(true)}
}
$('inspect').onclick=()=>orbitMode(true);
$('exitView').onclick=()=>orbitMode(false);
$('more').onclick=()=>{lens=clamp(lens*1.25,.63,2.6);dirty=true};
$('less').onclick=()=>{lens=clamp(lens/1.25,.63,2.6);dirty=true};
$('recenter').onclick=reset;
surface.onpointerdown=e=>{
 if(e.button!==0||finger)return;
 finger={x:e.clientX,y:e.clientY,id:e.pointerId};spin=0;grab=false;
 surface.setPointerCapture(e.pointerId)
};
surface.onpointermove=e=>{
 if(!finger||finger.id!==e.pointerId)return;
 const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
 if(!grab&&Math.abs(dx)+Math.abs(dy)<4)return;
 if(!inspect&&e.pointerType==='touch'&&!grab&&Math.abs(dy)>Math.abs(dx))return;
 if(!grab){scrollMode();document.body.classList.add('grabbing')}
 grab=true;finger.x=e.clientX;finger.y=e.clientY;
 const unit=4.45/Math.min(innerWidth,innerHeight);
 spin=clamp(-dx*unit,-.09,.09);az-=dx*unit;
 el=clamp(el+dy*unit,-1.22,1.22);dirty=true
};
surface.onlostpointercapture=surface.onpointerup=surface.onpointercancel=e=>{
 if(finger?.id!==e.pointerId)return;
 finger=null;grab=false;document.body.classList.remove('grabbing')
};
surface.ondblclick=reset;
function orbitStep(dt){
 const k=reduced?1:1-Math.exp(-dt/97);
 const before=view.yaw,was=view.yaw!==az||view.pitch!==el||view.focus!==+inspect||view.zoom!==lens;
 if(!finger&&!reduced&&Math.abs(spin)>.0002){az+=spin*dt/17;spin*=Math.exp(-dt/168)}
 const go=(a,b)=>Math.abs(a-b)<.0005?b:a+(b-a)*k;
 view.focus=go(view.focus,+inspect);view.zoom=go(view.zoom,lens);
 view.yaw=go(view.yaw,az);view.pitch=go(view.pitch,el);
 window.music?.orbit?.(Math.min(1,Math.abs(before-view.yaw)*215/Math.max(dt,1)));
 if(was||view.focus!==+inspect||view.zoom!==lens||view.yaw!==az||view.pitch!==el)dirty=true;
}
const links=[];
const credit={
 galaxy:'M81 • NASA, ESA and The Hubble Heritage Team (STScI/AURA)',
 nova:'Crab Nebula • NASA, ESA, CSA, STScI, Tea Temim (Princeton University). Processing by Joseph DePasquale (STScI).',
 nebula:'Cosmic Cliffs • NASA, ESA, CSA, STScI',
 sun:'Solar Dynamics Observatory • NASA/GSFC/SDO',moon:'Lunar Reconnaissance Orbiter • NASA/GSFC/Arizona State University',
 earth:'Europe at night • NASA, Expedition 70, ISS Crew Earth Observations and the Earth Science and Remote Sensing Unit, Johnson Space Center',
 maps:'Earth maps • NASA Earth Observatory, Blue Marble and Black Marble',blue:'Blue Marble • NASA, Suomi NPP',
 giants:'Artistic reconstruction of a Jurassic floodplain • AI illustration',
 survivor:'An imagined early mammal • AI illustration',
 tracks:'An imagined trail inspired by Laetoli • AI illustration'
};
function wake(){touched=performance.now();document.body.classList.remove('quiet')}
function say(text){$('toast').textContent=text;clearTimeout(say.timer);say.timer=setTimeout(()=>$('toast').textContent='',2900)}
const mixer=$('mixer'),musicLevel=$('musicLevel');
window.dub='en';
let subs='off',preferred='en';
let narration=true,instrumental=true,level=86,muted=false,loading=false,audioRequest=0;
function soundUI(){
 $('audio').setAttribute('data-active',enabled&&!held);
 $('soundText').textContent=muted||(!narration&&!instrumental)?'Muted':window.dub==='hi'?'हिन्दी':'Sound';
 $('narration').setAttribute('aria-checked',narration);
 $('instrumental').setAttribute('aria-checked',instrumental);
 $('levelValue').textContent=level+'%';
 musicLevel.disabled=!instrumental;
 musicLevel.style.setProperty('--vol',level+'%');
 $('mixHelp').textContent=narration&&instrumental?'Music softens automatically while the narrator speaks.':narration?'Only the narrator will be heard.':instrumental?'Music and sound effects only.':'Both tracks are off.';
 $('mixAction').textContent=muted?'Unmute':!play&&p<.22?'Play film':enabled?'Mute all':'Enable sound';
 $('mixAction').disabled=!(instrumental||narration)&&!(p<.22&&!play);
}
function panel(open,focus=false){
 mixer.hidden=!open;$('audio').setAttribute('aria-expanded',open);wake();soundUI();
 if(open)$('narration').focus({preventScroll:true});else if(focus)$('audio').focus({preventScroll:true});
}
function transportMode(){return dragging||jump?'seek':play?'film':'manual'}
function setSound(on){
 enabled=!!(on&&!muted&&(narration||instrumental));
 soundUI();
 if(!window.music)return;
 music.update(p,at(p),transportMode());
 music.mix?.(instrumental,narration,level/100);
 const id=++audioRequest;
 loading=enabled&&play&&(!window.originsBank||window.cinemaAudio?.high)&&p<.22;
 $('watch').hidden=play;
 if(loading)say(window.cinemaAudio?.high?'Preparing lossless audio…':'Loading sound…');
 music.enable(enabled).then(ok=>{
   if(id!==audioRequest)return;
   if(loading){last=performance.now();loading=false;say('')}
   if(enabled&&!ok){enabled=false;soundUI();say('Sound is unavailable. Try again.')}
 })
}
function changeMix(){
 muted=false;soundUI();
 music.mix?.(instrumental,narration,level/100);
 if(play||enabled||p>.22)setSound(true);
}
function toggleMute(){
 if(!narration&&!instrumental){narration=instrumental=true;muted=false}
 else muted=enabled&&!muted;
 setSound(!muted);
}
$('audio').onclick=()=>panel(mixer.hidden);
$('mixClose').onclick=()=>panel(false,true);
$('narration').onclick=()=>{narration=!narration;changeMix()};
$('instrumental').onclick=()=>{instrumental=!instrumental;changeMix()};
musicLevel.oninput=()=>{level=+musicLevel.value;soundUI();music.mix?.(instrumental,narration,level/100)};
$('mixAction').onclick=()=>{
 if(!play&&p<.22&&!muted){panel(false);playback(true)}
 else toggleMute()
};
addEventListener('voiceerror',()=>{narration=false;changeMix();say('Narration unavailable')});
addEventListener('pointerdown',e=>{if(!mixer.hidden&&!e.target.closest('#mixer,#audio'))panel(false)});
addEventListener('focusin',e=>{if(!mixer.hidden&&!e.target.closest('#mixer,#audio'))panel(false)});
soundUI();
function hold(value){held=value;soundUI();window.music?.hold(held);wake()}
function playback(on){
 const resuming=paused;
 paused=!on&&!ended;
 if(inspect)orbitMode(false,false);if(on)reset();play=on;dirty=true;last=performance.now();wake();
 document.body.classList.toggle('screening',on);
 $('transport').classList.toggle('playing',on);
 $('transport').setAttribute('aria-label',on?'Pause':'Play');
 $('watch').hidden=on;
 if(on){
   if(p>=duration-.02){p=target=0;sync()}
   jump=null;ended=false;
   if(!enabled&&!muted||!window.originsBank&&enabled)setSound(true);
   window.music?.update(p,at(p),'film');hold(false);if(!resuming)window.music?.cue('play');
 }else {
   loading=false;jump=null;target=p;
   if(paused){hold(true);sync()}
 }
 soundUI();
}
function sync(){window.scrollTo(0,Math.round(maxScroll()*p/duration))}
function seek(q,snap=false){
 if(inspect)orbitMode(false,false);reset();
 hold(paused);jump=null;ended=false;wake();q=clamp(q,0,duration);changed=performance.now();
 if(snap||reduced||Math.abs(q-p)>3.6){
   p=target=q;sync();dirty=true;
 }else jump={from:p,to:q,start:performance.now(),ms:Math.min(2350,780+Math.abs(q-p)*425)};
}
function scrollMode(){
 if(menu.open||detail.open)return;
 if(play)playback(false);
 else if(jump){jump=null;target=p;sync()}
 if(held&&!paused)hold(false);wake();
}
function movement(){document.body.classList.toggle('reduce',reduced);$('motion').textContent=reduced?'Enable motion':'Reduce motion';dirty=true}
media.addEventListener('change',()=>{reduced=media.matches;movement()});
movement();$('motion').onclick=()=>{reduced=!reduced;movement()};

$('watch').onclick=()=>playback(true);
$('again').onclick=()=>{seek(0,true);playback(true)};
$('transport').onclick=()=>playback(!play);
$('brand').onclick=()=>{playback(false);paused=false;seek(0,true);if(enabled)setSound(false)};
$('prev').onclick=()=>seek(at(p)-1);
$('next').onclick=()=>seek(at(p)+1);
$('scroll').onclick=()=>seek(1);
$('story').onclick=()=>{
 captions=!captions;dirty=true;
 $('story').setAttribute('aria-pressed',captions);
 $('story').title=captions?'Hide story text':'Show story text';
 $('story').setAttribute('aria-label',$('story').title)
};
const spoken=$('spoken'),lineNode=$('spokenLine');
function readAlong(){
 const track=window.dub==='hi'?window.hindiBank:window.voiceBank;
 let text='';
 if(subs!=='off'&&!inspect&&track){
   const follow=!paused&&enabled&&narration&&!dragging&&!jump&&window.music?.voiceTime;
   const live=follow ? window.music.voiceTime() : null;
   // In manual exploration, clear the last cue once the narrator finishes.
   const stamp=live??(follow&&!play&&!held ? -1 : p*12);
   let i=track.length-1;
   while(i>=0&&track[i][0]>stamp)i--;
   if(i>=0){
     const age=stamp-track[i][0];
     const rows=track[i][6]||window.subtitles[i];
     const cue=rows.find(([a,b])=>age>=a&&age<b);
     if(cue)text=cue[subs==='hi'?3:2];
   }
 }
 if(lineNode.textContent!==text)lineNode.textContent=text;
 if(spoken.hidden!==!text)spoken.hidden=!text;
}
function subtitleLanguage(lang){
 subs=lang;
 if(lang!=='off')preferred=lang;
 for(const [id,value] of [['noText','off'],['enText','en'],['hiText','hi']])$(id).setAttribute('aria-pressed',lang===value);
 $('sub').setAttribute('aria-pressed',lang!=='off');
 $('sub').title=lang==='off'?'Show subtitles':lang==='hi'?'Hide Hindi subtitles':'Hide English subtitles';
 $('sub').setAttribute('aria-label',$('sub').title);
 $('screen').classList.toggle('subtitled',lang!=='off');
 lineNode.lang=lang==='hi'?'hi':'en';
 readAlong();dirty=true;wake();
}
function audioLanguage(lang){
 window.dub=lang;
 $('enAudio').setAttribute('aria-pressed',lang==='en');
 $('hiAudio').setAttribute('aria-pressed',lang==='hi');
 if(!narration)narration=true;
 if(!muted)changeMix();else soundUI();
 readAlong();
}
$('enAudio').onclick=()=>audioLanguage('en');
$('hiAudio').onclick=()=>audioLanguage('hi');
$('noText').onclick=()=>subtitleLanguage('off');
$('enText').onclick=()=>subtitleLanguage('en');
$('hiText').onclick=()=>subtitleLanguage('hi');
$('sub').onclick=()=>subtitleLanguage(subs==='off'?preferred:'off');
const full=$('full');
full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{say('Full screen unavailable in this window')}};
document.addEventListener('fullscreenchange',()=>{full.title=document.fullscreenElement?'Exit full screen':'Full screen';full.setAttribute('aria-label',full.title)});
const entries=acts.map((name,a)=>{
 const section=document.createElement('section');
 section.innerHTML='<h3><small>'+titleArt.roman[a]+'</small>'+name+'</h3>';
 for(let j=0;j<4;j++){
   const n=1+a*4+j,b=document.createElement('button');
   b.innerHTML='<span>'+fmt(n)+'</span>'+scenes[n][1];
   b.onclick=()=>{heldBeforeDialog=paused;menu.close();seek(play&&window.voiceBank ? ((window.dub==='hi'?window.hindiBank:window.voiceBank)[n][0]-.2)/12 : n,true)};
   section.append(b);links[n]=b;
   const tick=document.createElement('i');tick.style.left=(n-.5+captionOffset(n-.5))/duration*100+'%';if(j===0)tick.className='act';$('marks').append(tick)
 }
 return section;
});
$('acts').append(...entries);
let heldBeforeDialog=false;
function modal(el,keepCue=false){if(!menu.open&&!detail.open)heldBeforeDialog=held;if(!keepCue)hold(true);jump=null;el.showModal();el.scrollTop=0}
$('chapters').onclick=()=>{modal(menu);if(scene>0&&innerWidth<700)links[scene].scrollIntoView({block:'center'})};
all('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d)d.close()};
 d.onclose=()=>{if(!menu.open&&!detail.open){last=performance.now();hold(paused||heldBeforeDialog);dirty=true}}
});
function notes(id){
 const [age,title,,note,source,pic]=scenes[id];
 const [name,url]=reading[source];
 const tab=pic,spoken=(window.dub==='hi'?window.hindiBank:window.voiceBank)?.[id]?.[2];
 $('noteBody').innerHTML='<div class="legend">'+titleArt.legend(id)+'</div><h2 id="noteTitle">'+title+'</h2><div class="dateline">'+age+'</div>'+
 (tab?'<img src="'+stage.images[tab].src+'" alt="'+title+'">':'')+
 '<h3>Field notes &nbsp; / &nbsp; '+fmt(id)+'</h3><p>'+note+'</p>'+(id===27?'<p>Dark energy is a separate mystery. Measurements of distant supernovae showed that the expansion of the universe is accelerating. Dark energy is the name given to whatever drives that acceleration.</p><a href="'+reading.energy[1]+'" target="_blank" rel="noopener">NASA · Dark energy</a>':'')+
 (spoken?'<h3>Narration</h3><blockquote lang="'+window.dub+'">“'+spoken+'”</blockquote>':'')+
 '<h3>Sources</h3><small>'+(tab?credit[pic]:'Artistic reconstruction. Time, distance and size are compressed.')+'</small>'+
 '<a href="'+url+'" target="_blank" rel="noopener">'+name+'</a>';
 modal(detail)
}
$('notes').onclick=()=>{if(scene>0)notes(scene)};
all('.creditsLink').forEach(b=>b.onclick=()=>{
 const wasHeld=heldBeforeDialog;
 if(menu.open)menu.close();
 $('noteBody').innerHTML='<div class="legend">'+titleArt.chart(6,3)+' Origins &nbsp; / &nbsp; Production</div><h2 id="noteTitle">Credits</h2>'+
 '<p>An independent visual history of the universe. The scenes are arranged for storytelling. Time runs at different speeds and some processes overlap.</p>'+
 '<h3>Image &amp; animation</h3><p>The opening is a stylized view of a black hole, a visual prologue to the story of light. The nebula backdrop, ancient ocean, reef, forest, dinosaurs, mammal, footprints and observer are AI-generated illustrations. Early cosmic structure, stellar fusion, planet formation, cellular life, the impact and gravitational lensing are animated interpretations.</p><h3>Music &amp; voice</h3><p>The original score combines recorded strings, brass and percussion from Versilian Studios’ Community Edition with synthesized choir, keys and bass. The English and Hindi narrations are AI-generated with Kokoro and mixed separately from the music.</p>'+
 '<h3>Observations</h3>'+Object.values(credit).map(x=>'<small>'+x+'</small>').join('')+
 '<h3>Further reading</h3>'+Object.values(reading).map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+label+'</a>').join('')+
 '<h3>Technology &amp; type</h3><p>The 3D scenes use Three.js. Devices without WebGL 2 use a lighter software renderer.</p><p>Set in Cinzel, Bodoni Moda, Manrope, Noto Sans Devanagari and IBM Plex Mono.</p>';
 modal(detail);heldBeforeDialog=wasHeld
});
scrub.oninput=()=>seek(+scrub.value/12,true);
scrub.onpointerdown=()=>{dragging=true;hold(paused)};
scrub.onlostpointercapture=scrub.onpointerup=scrub.onpointercancel=()=>{dragging=false;$('peek').textContent=''};
scrub.onpointermove=e=>{
 const box=scrub.getBoundingClientRect(),f=clamp((e.clientX-box.x)/box.width),n=f*duration;
 $('peek').textContent=time(n)+'   '+scenes[at(n)][1];$('peek').style.left=clamp(f*box.width,min(box.width*.45,139),max(box.width*.55,box.width-139))+'px'
};
scrub.onpointerleave=()=>$('peek').textContent='';
function display(q){
 // Let one shot establish itself before the next caption takes over.
 const i=at(q),arrival=smooth(.04,.49,q),finish=smooth(28.48,28.82,q);
 if(i!==scene){
   if(scene!==-1&&!inspect)reset();
   if(links[scene])links[scene].removeAttribute('aria-current');
   if(links[i])links[i].setAttribute('aria-current','true');
   scene=i;
   if(i){
     const [age,title,line]=scenes[i];$('when').textContent=age;$('scene').textContent=title;$('sentence').textContent=line;
     $('announce').textContent=age+' · '+title+'. '+line;
     titleArt.set(i,$('card'),$('scene'),$('legend'));
   }
 }
 $('inspect').hidden=play||inspect||q>28.54||q>.18&&q<.66;
 $('inspect').querySelector('span').textContent=i===27?'Explore lens':stage.hardware&&(q>.67&&q<20.82||q>27.72)?'Explore 3D':'Explore scene';
 $('inspect').title='Move the camera';$('inspect').setAttribute('aria-label',$('inspect').querySelector('span').textContent||'Explore scene');
 $('intro').hidden=q>.54;$('intro').style.opacity=1-arrival;
 $('intro').style.setProperty('--depart',arrival);
 $('scroll').hidden=play||q>.18;
 $('intro').inert=play||q>.3;
 $('clock').textContent=time(p);$('transport').title=play?'Pause':'Play';
 $('prev').disabled=!i;$('next').disabled=q>=duration;
 $('screen').style.setProperty('--played',p/duration*100+'%');
 if(!dragging)scrub.value=p*12;
 scrub.setAttribute('aria-valuetext',time(p)+' · '+scenes[i][1]);
 $('outro').hidden=finish<.01;
 $('outro').inert=finish<.5;
 $('outro').style.opacity=finish;

 $('card').hidden=!captions||!i||q>=28.5;
 const rest=play||jump?0:smooth(100,470,performance.now()-changed);
 if(i&&captions){
   const ready=titleArt.pose($('card'),q,i,rest,reduced);
   $('card').inert=!ready||q>28.45;
 }
 $('outro').style.setProperty('--reveal',finish);
 $('screen').style.setProperty('--scene',(captions?1:.04)*arrival*(1-finish));
}
const {min,max,abs}=Math;
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden||detail.open||menu.open||loading&&play){last=now;return}
 // Honor elapsed film time even when a complicated frame takes longer to draw.
 const elapsed=Math.max(0,now-last),dt=Math.min(100,elapsed);
 if(dt<14&&!dirty)return;
 last=now;
 if(jump){
   const u=(now-jump.start)/jump.ms;
   p=target=jump.from+(jump.to-jump.from)*smooth(0,1,u);
   if(u>=1)jump=null;
   sync()
 }else if(play&&!dragging){
   p=target=clamp(p+elapsed/12000,0,duration);sync();
   if(p>=duration){ended=true;playback(false);window.music?.cue('end')}
 }else if(!dragging){
   const y=inspect?p:clamp(scrollY/maxScroll())*duration;
   if(abs(target-y)>Math.max(.00075,.51*duration/maxScroll())){target=y;changed=now;ended=false}
   if(reduced||abs(target-p)<.0005)p=target;else p+=(target-p)*(1-Math.exp(-dt/88));
 }
 if(play&&mixer.hidden&&now-touched>2900&&p>.6)document.body.classList.add('quiet');
 const q=reduced?(p>28.5?duration:at(p)):p;
 orbitStep(dt);
 if(dirty||position!==p||now-changed<520){
  display(q);position=p
 }
 window.music?.update(p,at(p),transportMode());
 if(subs!=='off')readAlong();
 if(!dirty&&!inspect&&!finger&&(reduced||held)&&drawTime===q&&pending===stage.loaded)return;
 drawTime=q;pending=stage.loaded;dirty=false;
 if(!reduced&&(!held||inspect)){t+=dt*.001;mx+=(tx-mx)*.075;my+=(ty-my)*.075}
 stage.draw(q,reduced?0:t,reduced?0:mx,reduced?0:my,view);
 if(dt>39&&++slow===32)stage.lower()
}
addEventListener('wheel',e=>{
 if(!mixer.hidden&&e.target.closest?.('#mixer'))return;
 if(inspect){e.preventDefault();lens=clamp(lens*Math.exp(-e.deltaY*.0016),.63,2.6);dirty=true}
 else scrollMode()
},{passive:false});
addEventListener('touchmove',e=>{if(!inspect&&!e.target.closest('button,a,input,dialog,#mixer'))scrollMode();wake()},{passive:true});
addEventListener('pointerdown',wake);
addEventListener('pointermove',e=>{wake();tx=e.clientX*2/innerWidth-1;ty=e.clientY*2/innerHeight-1});
addEventListener('resize',()=>{stage.resize();sync();dirty=true});
addEventListener('keydown',e=>{
 if(!mixer.hidden&&e.key==='Escape'){e.preventDefault();panel(false,true);return}
 if(e.target===$('mass')&&e.key!=='Escape'||e.target===musicLevel||menu.open||detail.open||e.ctrlKey||e.metaKey||e.altKey||e.target===scrub)return;
 wake();
 if(inspect){
   const keys={ArrowRight:()=>az+=.24,ArrowLeft:()=>az-=.24,ArrowUp:()=>el=clamp(el+.19,-1.22,1.22),ArrowDown:()=>el=clamp(el-.19,-1.22,1.22),'+':()=>$('more').click(),'=':()=>$('more').click(),'-':()=>$('less').click(),r:reset,Escape:()=>orbitMode(false)};
   if(keys[e.key]){e.preventDefault();keys[e.key]();dirty=true}
   return
 }
 if(e.key===' '&&e.target.tagName!=='BUTTON'){playback(!play);e.preventDefault();return}
 const actions={ArrowRight:()=>seek(at(p)+1),ArrowLeft:()=>seek(at(p)-1),PageDown:()=>seek(at(p)+1),PageUp:()=>seek(at(p)-1),Home:()=>seek(0,true),End:()=>seek(duration,true),m:toggleMute,c:()=>$('sub').click(),t:()=>$('story').click(),f:()=>full.click()};
 if(actions[e.key]){e.preventDefault();actions[e.key]()}
 else if(e.key==='ArrowUp'||e.key==='ArrowDown')scrollMode();
});
document.addEventListener('visibilitychange',()=>{last=performance.now();dirty=true});
requestAnimationFrame(frame);
})();
