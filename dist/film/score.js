/* ORIGINS | Original orchestral film score and interactive sound stage.
   The 29 movements overlap on a 12 s grid. Each has its own release,
   allowing the listener to linger or scrub. Source in score-tools/. */
(() => {
  'use strict';
  let dragEnergy=0,scene=0,transport='idle';
  const mix={music:true,voice:true,level:.86};
  let p = 0, wanted = false, held = false, engine, unlocked, waiting;
  function ready() {
    if (window.originsBank?.length === 29) return Promise.resolve();
    if (!waiting) waiting = new Promise((resolve, reject) => {
      const tag = document.getElementById('scoreBank');
      if (!tag || document.readyState === 'complete') return reject(Error('Score missing'));
      tag.addEventListener('load', resolve, {once:true});
      tag.addEventListener('error', reject, {once:true});
    });
    return waiting;
  }
  const play = () => wanted && !held && !document.hidden;
  const ease = x => { x = Math.min(1, Math.max(0,x)); return x*x*(3-2*x); };
  // Film seconds. Pull only the orchestra back so the location remains audible.
  const holds=[
    [1.8,2.22,3.12,3.82,.84],       // breath
    [56.45,57.18,58.22,59.3,.9],    // the light goes out
    [111.86,112.78,114.74,115.84,.65],
    [118.9,119.43,119.82,120,.97],
    [195.32,196.27,200.92,202.65,.89], // shore
    [268.5,269.36,271,272.2,.75],
    [275.03,275.52,275.82,276,.98],
    [304.55,305.38,306.84,307.96,.79]
  ];
  function orchestralSpace(seconds){
    for(const [a,b,c,d,depth] of holds){
      if(seconds>a&&seconds<d)
        return 1-depth*ease((seconds-a)/(b-a))*ease((d-seconds)/(d-c));
    }
    return 1;
  }
  const bar = 12, trim = 1105 / 32000;

  function createEngine(c) {
    const now = () => c.currentTime;
    const connect = (node, target) => { node.connect(target); return node; };
    const gain = (v, target) => {
      const node = connect(c.createGain(), target);
      node.gain.value = v;
      return node;
    };
    const pan = (v, target) => {
      const node = connect(c.createStereoPanner(), target);
      node.pan.value = v;
      return node;
    };
    const glide = (node, value, time) => node.gain.setTargetAtTime(value, now(), time);
    const master = gain(0, c.destination);
    const compressor = connect(c.createDynamicsCompressor(), master);
    compressor.threshold.value = -9;
    compressor.ratio.value = 4;
    compressor.knee.value = 8;
    compressor.attack.value = .005;
    compressor.release.value = .34;
    const backing = gain(0, compressor);
    const orchestra = gain(1, backing);
    const speechBus=gain(1,compressor),quality=window.cinemaAudio;
    quality?.init(c);
    const dialogue=window.createDialogue(c,speechBus);
    // Quieter cues need less attenuation. Keep the dynamic contrast of
    // the music-only mix and let both impacts through in the vocal rests.
    const beds=[.26,.215,.25,.23,.215,.34,.25,.22,.215,.215,.215,.30,.23,.215,.22,
                .215,.27,.33,.29,.25,.22,.215,.215,.215,.32,.26,.31,.215,.215];
    let lastGain=-1;
    function balance(){
      quality?.tick(p,scene,transport,mix);
      const talking=dialogue.tick(p*bar,scene,transport,mix.voice&&wanted);
      const barIndex=Math.floor(p);
      const blend=ease((p-barIndex-.01)/.13);
      const bed=beds[Math.max(0,barIndex-1)]*(1-blend)+beds[barIndex]*blend;
      const hit=Math.abs(p-10)<.12||Math.abs(p-23)<.12;
      const g=mix.music ? mix.level**1.45*(talking ? bed : 1) : 0;
      if(g!==lastGain){
        glide(backing,g,g===0 ? .017 : talking ? .033 : lastGain<=0 ? .08 : hit ? .18 : .85);
        lastGain=g;
      }
    }
    const effects = gain(.73, backing);
    const atmosphere=window.buildAmbience?.(c,effects);
    const echo = connect(c.createDelay(), pan(-.53, gain(.22, effects)));
    echo.delayTime.value = .402;
    const echo2 = connect(c.createDelay(), pan(.43, gain(.13, effects)));
    echo2.delayTime.value = .746;
    const bells = gain(1, effects);
    bells.connect(echo);
    bells.connect(echo2);

    // Decode one clip at a time and retain current and adjacent movements.
    const cache = new Map();
    const cached = i => cache.get(i)?.buffer;
    let decoding = false;
    function load(i) {
      if (cache.has(i)) return cache.get(i).promise;
      const data = atob(window.originsBank[i]);
      const raw = new Uint8Array(data.length);
      for (let j=0; j<raw.length; j++) raw[j] = data.charCodeAt(j);
      const record = {};
      decoding = true;
      record.promise = c.decodeAudioData(raw.buffer).then(buffer => {
        record.buffer = buffer;
        return buffer;
      }).catch(error => {
        cache.delete(i);
        throw error;
      }).finally(() => { decoding = false; });
      cache.set(i, record);
      return record.promise;
    }
    let current, onset = -100, lastP = p, lastAt = 0, following = 0;
    let ticker, revision=0, stopped = false;
    let lastAccent = -10, lastCall = -10;
    function start(i, offset, natural) {
      const t = now();
      const level = gain(0, orchestra);
      const audio = connect(c.createBufferSource(), level);
      const lossless=quality?.get("score",i);
      audio.buffer = lossless || cached(i);
      if (current && !natural) {
        glide(current.level, 0, .118);
        current.source.stop(t + .84);
      }
      level.gain.setTargetAtTime(1, t, natural ? .013 : .101);
      audio.start(t, offset + (lossless?0:trim));
      current = { source: audio, level, scene: i, lossless, start: t - offset };
      onset = t;
    }
    // A playable glass instrument for scene interactions.
    function bell(key, offset, level, position) {
      const t = now() + offset;
      const out = pan(position, bells);
      for (const [ratio, power, seconds] of [[1,1,4.5],[2.004,.25,2.7],[3.97,.09,1.15]]) {
        const envelope = gain(0, out);
        const osc = connect(c.createOscillator(), envelope);
        osc.frequency.value = 440*2**((key-69)/12)*ratio;
        envelope.gain.setValueAtTime(0,t);
        envelope.gain.linearRampToValueAtTime(level*power,t+.023);
        envelope.gain.exponentialRampToValueAtTime(.00001,t+seconds);
        osc.start(t);
        osc.stop(t + seconds + .02);
      }
    }
    function impact(strength) {
      const t = now();
      const g = gain(0, effects);
      const bass = connect(c.createOscillator(), g);
      bass.frequency.setValueAtTime(113,t);
      bass.frequency.exponentialRampToValueAtTime(37,t+.37);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(strength,t+.018);
      g.gain.exponentialRampToValueAtTime(.0001,t+1.96);
      bass.start(t);
      bass.stop(t+2);
    }
    function cue(kind) {
      if (kind === 'play') {
        stopped = false;
        if (play() && now()-lastCall > 1.1) {
          bell(69,0,.095,.3);
          bell(76,.24,.061,-.32);
          lastCall = now();
        }
      } else if (kind === 'end') {
        if (stopped) return;
        stopped = true;
        if (play()) {
          bell(50,0,.117,-.17);
          bell(69,.12,.076,.33);
          bell(74,.51,.059,-.22);
        }
      }
    }
    function tick() {
      if (!play()) return;
      const t = now(), i = Math.floor(p), u = (p-i)*bar;
      const delta = p-lastP, dt = t-lastAt;
      const speed = dt>0 ? delta*bar/dt : 0;
      balance();
      atmosphere?.(p,speed,dragEnergy);
      following = speed>.28 && speed<1.93 ? Math.min(.5,following+dt) : Math.max(0,following-2*dt);
      if (p<28.7) stopped = false;
      if (delta>0 && delta<.17 && t-lastAccent>.8) {
        if ((lastP<10 && p>=10) || (lastP<15.5 && p>=15.5)) {
          impact(.38);
          lastAccent = t;
        } else if (lastP<20.9 && p>=20.9) {
          bell(78,.03,.103,-.57);
          bell(81,.24,.084,.56);
          lastAccent = t;
        }
      }
      lastP = p;
      lastAt = t;
      const quiet = ease((p-27.52)/.18)*(1-ease((p-27.96)/.13));
      const rise = ease((p-20.5)/.49)*(1-ease((p-21)/.19));
      const volume = (1-.87*quiet+.21*rise);
      const space=mix.voice && transport==='film' ? orchestralSpace(p*bar) : 1;
      glide(orchestra,stopped ? 0 : volume*space,stopped ? 1.7 : space<1 ? .036 : .148);
      if (stopped) return;
      for (const k of cache.keys()) if (Math.abs(k-i)>1) cache.delete(k);
      if (!decoding) {
        const dir = delta<0 ? -1 : 1;
        const next = [i,i+dir,i-dir].find(j=>j>=0 && j<29 && !cache.has(j));
        if (next!=null) load(next).catch(()=>{ wanted = false; refresh(); });
      }
      if (!cached(i)) return;
      const elapsed = current ? t-current.start : 0;
      const advancing = following>.22;
      if (!current) {
        start(i,u>11 ? 0 : u,false);
      } else if(current.scene===i && current.lossless!==quality?.get("score",i) && elapsed<13.9){
        start(i,elapsed,false);
      } else if (current.scene!==i && t-onset>.17) {
        // Preserve the preceding room tail on a continuous camera move.
        const natural = i===current.scene+1 && elapsed>11.42 && u<.61;
        start(i,u>10.8 && !advancing ? 0 : u,natural);
      } else if (elapsed>=bar && (!advancing || elapsed>bar+.36 || u<11.45)) {
        start(i,advancing && u<11.45 ? u : 0,true);
      } else if (advancing && t-onset>1.35 && Math.abs(elapsed-u)>.71 && u<10.6) {
        start(i,u,false);
      }
    }

    async function refresh() {
      const request=++revision;
      clearInterval(ticker);
      if (!play()) {
        if(!wanted)dialogue.fade();
        // Silence the shared output synchronously, including scheduled sources.
        // Suspend the audio clock in place so speech resumes mid-word.
        master.gain.cancelScheduledValues(now());
        master.gain.setValueAtTime(0,now());
        await c.suspend();
        return;
      }
      lastP = p;
      lastAt = now();
      following = 0;
      // Resume inside the user's gesture, before awaiting any decoding.
      const running = c.resume();
      const i = Math.floor(p);
      const ready = !decoding || cache.has(i) ? load(i) : Promise.resolve();
      await Promise.all([running,ready]);
      if (request!==revision||!play()) return;
      if(quality?.high)await quality.prime(p,scene,transport,mix);
      if (request!==revision||!play()) return;
      clearInterval(ticker);
      glide(master,.91,.009);
      tick();
      ticker = setInterval(tick,42);
    }
    return {refresh,cue,balance,position:dialogue.position};
  }
  async function enable(on) {
    wanted = !!on;
    try {
      if (!engine && wanted) {
        // Unlock Web Audio on the original tap, even on a slow connection.
        const Context = window.AudioContext || window.webkitAudioContext;
        const context = unlocked || (unlocked = new Context());
        await Promise.all([context.resume(),ready()]);
        if (!wanted) { await context.suspend(); return false; }
        if (!engine) {
          engine = createEngine(context);
          if(window.voiceBank?.length!==29)window.dispatchEvent(new Event('voiceerror'));
        }
      }
      if (engine) await engine.refresh();
    } catch {
      wanted = false;
      if (engine) engine.refresh().catch(()=>{});
      else if (unlocked) unlocked.suspend().catch(()=>{});
    }
    return wanted;
  }
  function syncOutput(){
    if(engine)engine.refresh().catch(()=>{wanted=false;unlocked?.suspend().catch(()=>{})});
    else if((held||document.hidden)&&unlocked)unlocked.suspend().catch(()=>{});
  }
  document.addEventListener('visibilitychange',syncOutput);
  window.music = {
    voiceTime(){return engine?.position()??null},
    orbit(value){dragEnergy=Number.isFinite(value)?value:0;},
    enable,
    mix(music,voice,level){
      mix.music=music;mix.voice=voice;mix.level=level;
      if(play())engine?.balance();
    },
    update(position,index,mode) {
      if(index!=null)scene=index;
      if(mode)transport=mode;
      if (Number.isFinite(position)) p = Math.min(28.85,Math.max(0,position)); },
    hold(on) {
      if (held === !!on) return;
      held = !!on;
      syncOutput();
    },
    cue(kind) { if (engine) engine.cue(kind); }
  };
})();
