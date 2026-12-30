/* One drawing per act. These are navigation marks, not maps of the night sky.
   The four stars are the four shots. Paths are traced in reading order. */
window.titleArt=(()=>{
 const patterns=[
   [[9,25],[34,10],[57,19],[82,6]],
   [[9,9],[33,23],[53,7],[82,18]],
   [[9,20],[29,6],[49,26],[82,13]],
   [[9,22],[28,10],[53,12],[82,25]],
   [[9,16],[32,25],[60,7],[82,15]],
   [[9,24],[31,7],[48,20],[82,11]],
   [[9,21],[33,9],[56,24],[82,7]]
 ];
 const roman=['I','II','III','IV','V','VI','VII'];
 const split={1:1,2:3,3:2,4:1,5:2,7:3,8:2,10:2,12:2,14:1,15:2,17:2,18:1,19:2,20:2,21:1,22:2,23:2,24:1,25:1,27:2,28:2};
 function chart(index,lit){
   const points=patterns[index];
   return '<svg class="chart" viewBox="0 0 92 32" fill="none" aria-hidden="true">'+
     '<path class="thread" pathLength="1" stroke="currentColor" stroke-width=".85" d="M'+points.join(' L')+'"/>'+
     points.map(([x,y],k)=>k===lit?
     '<g transform="translate('+x+' '+y+')"><circle r="8.5" stroke="currentColor" stroke-width=".65" opacity=".56"/><path class="beacon" fill="currentColor" d="M0 -12 Q.6 -.6 10 0 Q.6 .6 0 12 Q-.6 .6 -10 0 Q-.6 -.6 0 -12"/></g>':
     '<circle cx="'+x+'" cy="'+y+'" r="'+(k<lit?2.35:1.8)+'" fill="currentColor" opacity="'+(k<lit?1:.65)+'"/>').join('')+'</svg>';
 }
 function legend(i){
   const a=Math.floor((i-1)/4);
   return chart(a,(i-1)%4)+'<span>Act '+roman[a]+'</span><b></b>'+acts[a];
 }
 function set(i,card,heading,legendNode){
   legendNode.innerHTML=legend(i);
   const act=Math.floor((i-1)/4);
   const mode=i===23?'shadow':['expand','ignite','drift','assemble','tide','rise','resolve'][act];
   card.setAttribute('data-move',mode);
   const words=heading.textContent.split(' ');
   const cut=split[i];
   card.setAttribute('data-shot',i);
   card.setAttribute('data-lines',cut?2:1);
   card.setAttribute('data-width',Math.max(words.slice(0,cut).join(' ').length,cut?words.slice(cut).join(' ').length:0)>9?'wide':'standard');
   heading.innerHTML=words.map((word,k)=>{
     const order=k/(words.length-1||1);
     const delay=(order*.30).toFixed(3);
     return (k===cut?'<br>':'')+'<span class="word" style="--lag:'+delay+';--side:'+(k%2?1:-1)+'">'+word+'</span>';
   }).join(' ');
 }
 // All the motion inside a shot is a pure function of film position. There
 // are no delayed callbacks to fire out of order after seeks or reversals.
 let settled=false;
 function pose(card,q,i,rest,reduced){
   const edge=n=>n+.5+(n>=17&&n<=20?.09:0);
   const u=(q-edge(i-1))/(edge(i)-edge(i-1));
   const sat=x=>Math.max(0,Math.min(1,x));
   const ease=x=>1-Math.pow(1-sat(x),3);
   const begin=(i-1)%4===0;
   const age=reduced ? .5 : u+(.5-u)*(i===28&&q>28.25?0:rest);
   const entry=age/(begin ? .225 : i===23 ? .13 : .18);
   const exit=1-ease((1-age)/(i===28?.19:.125));
   const props={
     trace:ease(entry*1.4), rise:sat((entry-.09)*1.29), gone:exit,
     text:ease((entry-.47)*1.68), link:ease((entry-.62)*1.49),
     title:ease((entry-.25)*1.62), light:Math.sin(Math.PI*sat(entry))
   };
   // Avoid invalidating the entire set of inherited properties on a hold.
   const hold=entry>=1.3&&exit===0;
   if(!hold||!settled){
     for(const [key,value] of Object.entries(props))card.style.setProperty('--'+key,value.toFixed(4));
   }
   settled=hold;
   return props.link>.6&&exit<.4;
 }
 return {chart,legend,set,pose,roman};
})();
