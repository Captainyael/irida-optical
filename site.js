const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
// Seasonal notes disappear by themselves once their date passes.
for (const note of all('[data-until]')) note.hidden = Date.now() >= Date.parse(note.dataset.until);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const easeOut = 'cubic-bezier(.16,.77,.24,1)';
const travel = 'cubic-bezier(.4,0,.2,1)';
const motion = new Map();
function stopEffect(el) {
  motion.get(el)?.cancel();
  motion.delete(el);
}
// Motion only decorates the final state. A cancelled exit must still finish.
function move(el, frames, duration, easing= easeOut, delay=0) {
  stopEffect(el);
  if (reduced.matches || !el.animate) return;
  const animation = el.animate(frames,{duration,easing,delay,fill:'backwards'});
  motion.set(el,animation);
  animation.onfinish = () => motion.delete(el);
  return animation;
}
reduced.addEventListener('change',()=> {
  for (const animation of motion.values()) animation.finish();
});
const menu = $('#toggle');
const nav = $('#nav');
const narrow = matchMedia('(max-width:960px)');
function expand(open) {
  if (open === (menu.getAttribute('aria-expanded') === 'true')) return;
  const exiting = !open && narrow.matches && !reduced.matches && !!nav.animate;
  nav.classList.toggle('leaving', exiting);
  nav.inert = exiting;
  menu.setAttribute('aria-expanded', String(open));
  const rest = {transform:'none',opacity:1};
  const start = {transform:'translateY(-6px) scale(.97)',opacity:0};
  move(nav,open ? [start,rest] : [rest,start],open ? 210 : 168);
  all('#nav a').forEach((link,i)=>{
    stopEffect(link);
    if (open) move(link,[{opacity:0,transform:'translateY(-5px)'},rest],150,easeOut,i*30);
  });
  if (exiting) motion.get(nav).finished.then(()=>{
    nav.classList.remove('leaving');
    nav.inert = false;
  },()=>{});
}
narrow.addEventListener('change',()=>{
  stopEffect(nav);
  nav.inert = false;
  nav.classList.remove('leaving');
  menu.setAttribute('aria-expanded','false');
  all('#nav a').forEach(stopEffect);
});
nav.addEventListener('focusin',e=>stopEffect(e.target));
menu.hidden = false;
menu.onclick = () => expand(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) expand(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('header')) expand(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    expand(false);
    menu.focus();
  }
});

// All lenses show without JavaScript; the buttons switch between them.
const lensButtons = all('#studio .finishes button');
function showLens(name) {
  for (const button of lensButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.lens === name));
    $('#lens-' + button.dataset.lens).hidden = button.dataset.lens !== name;
  }
}
for (const button of lensButtons) button.onclick = () => showLens(button.dataset.lens);
$('#studio .lens-picker').hidden = false;
showLens(lensButtons[0].dataset.lens);
// Reels: one row to swipe. A tap opens Facebook's own player, muted; it loads only then.
const reelRow = $('.reels'), reelView = $('#reel-view');
let opener;
const reelSteps = all('.reel-step');
function updateSteps() {
  const end = reelRow.scrollWidth - reelRow.clientWidth;
  reelSteps.forEach(button => {
    button.hidden = end < 4;
    button.disabled = button.dataset.step < 0 ? reelRow.scrollLeft < 4 : reelRow.scrollLeft > end - 4;
  });
}
for (const button of reelSteps) button.onclick = () =>
  reelRow.scrollBy({left:button.dataset.step * reelRow.clientWidth * .8,behavior:reduced.matches ? 'auto' : 'smooth'});
reelRow.addEventListener('scroll',updateSteps,{passive:true});
window.addEventListener('resize',updateSteps);
updateSteps();
for (const link of all('.reels a[data-reel]')) link.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  opener = link;
  const player = document.createElement('iframe');
  player.title = link.getAttribute('aria-label');
  player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  player.allowFullscreen = true;
  $('.reel-link').href = link.href;
  $('.reel-frame').replaceChildren(player);
  showPanel(reelView,link);
  const video = 'https://www.facebook.com/reel/' + link.dataset.reel + '/';
  player.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(video) + '&show_text=false&mute=1&autoplay=1&width=' + $('.reel-frame').clientWidth;
};
const panelSources = new WeakMap();
function showPanel(dialog,source) {
  panelSources.set(dialog,source);
  dialog.showModal();
  const box = dialog.getBoundingClientRect(), from = source.getBoundingClientRect();
  const origin = (start,size,offset) => Math.min(size,Math.max(0,start-offset));
  dialog.style.transformOrigin = origin(from.left+from.width/2,box.width,box.left)+'px '+origin(from.top+from.height/2,box.height,box.top)+'px';
  move(dialog,[{opacity:0,transform:'scale(.95)'},{opacity:1,transform:'none'}],230);
}
function hidePanel(dialog) {
  if (!dialog.open || dialog.classList.contains('closing')) return;
  dialog.classList.add('closing');
  const box = panelSources.get(dialog).getBoundingClientRect(), rect=dialog.getBoundingClientRect();
  const dx=Math.max(-20,Math.min(20,(box.left+box.width/2-rect.left-rect.width/2)*.08));
  const dy=Math.max(-20,Math.min(20,(box.top+box.height/2-rect.top-rect.height/2)*.08));
  const state={opacity:getComputedStyle(dialog).opacity,transform:getComputedStyle(dialog).transform};
  const animation=move(dialog,[state,{opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.95)'}],184);
  const finish=()=>{dialog.close();dialog.classList.remove('closing')};
  if(animation) animation.finished.then(finish,finish);else finish();
}
for (const dialog of [reelView]) {
  dialog.addEventListener('cancel',event=>{event.preventDefault();hidePanel(dialog)});
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();
      event.stopPropagation();
      hidePanel(dialog);
    }
  });
  dialog.querySelector('.close').onclick = () => hidePanel(dialog);
  dialog.addEventListener('click',event=>{
    if (event.target===dialog) hidePanel(dialog);
  });
  dialog.addEventListener('close',()=>{$('.reel-frame').replaceChildren();opener?.focus({preventScroll:true})});
}

// Observe layout boxes; transforms only decorate their children or their entry.
if ('IntersectionObserver' in window && Element.prototype.animate) {
  const played = new WeakSet(), effects = new Map();
  const selector='#services > div,#services li,#studio > div,#gallery .heading,#gallery .reel-row,#visit .still,#visit h2,#visit li,#prices > div,#branches > div:first-child,.branch,#faq > div:first-child,#faq details';
  const nodes=all(selector), ready=new Set();
  function show(el) {
    ready.delete(el);
    el.classList.remove('await-entry');
  }
  function enter(el) {
      show(el);
      played.add(el);
      let transform='translateY(28px)',delay=0,blur=false;
      if(el.matches('.branch,details,li')) {
        delay=75*[...el.parentElement.children].filter(e=>e.tagName===el.tagName).indexOf(el);
      } else if(el.matches('figure,.still')) {
        transform='scale(.96) translateX(56px)';
      } else if(el.matches('.heading,h2,.split > div:first-child')) {
        transform='translateX(-56px)';blur=true;
      } else if(el.matches('.estimate')) transform='translateX(56px)';
      const animation=el.animate([{opacity:0,transform,filter:blur?'blur(3px)':'none'},{opacity:1,transform:'none',filter:'none'}],{id:'section-entry',duration:950,delay,easing:easeOut,fill:'backwards'});
      effects.set(el,animation);
      animation.onfinish=()=>effects.delete(el);
  }
  let lastY=scrollY;
  function update() {
    const height=document.documentElement.clientHeight, jumped=Math.abs(scrollY-lastY)>height*.55;
    lastY=scrollY;
    for(const el of nodes) {
      const box=el.getBoundingClientRect();
      if(reduced.matches || !box.height || el.matches(':focus-within')) {
        show(el);effects.get(el)?.cancel();effects.delete(el);continue;
      }
      const outside=box.bottom<=0 || box.top>=height;
      if(outside && (!played.has(el) || box.bottom < -80 || box.top > height+80)) {
        played.delete(el);effects.get(el)?.cancel();effects.delete(el);
        ready.add(el);el.classList.add('await-entry');
      } else if(!outside && ready.has(el)) {
        const visible=Math.min(height,box.bottom)-Math.max(0,box.top);
        if(jumped){show(el);played.add(el)}
        else if(visible>=Math.min(box.height,height)*.12) enter(el);
      } else if(!outside) played.add(el);
    }
  }
  // Visible by default. Arm only off-screen items, without shifting their measured boxes.
  function clearHidden(){for(const el of nodes){show(el);effects.get(el)?.cancel()}effects.clear()}
  window.addEventListener('error',clearHidden);
  window.addEventListener('pageshow',update);
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
  window.addEventListener('hashchange',update);
  document.addEventListener('focusin',update);
  reduced.addEventListener('change',update);
  new ResizeObserver(update).observe(document.body);
  update();
}

// Keep the HTML poster visible while individual slides decode.
async function campaign() {
  const film = $('.film'), controls = $('.controls');
  const shots = [$('.shot'), ...['shop-2','irida-shades','shop-3','portrait-male','shop-4','irida-cover','shop-5b'].map(file => {
    const img = new Image();
    img.className = 'shot';
    img.alt = '';
    img.src = 'assets/' + file + '.jpg';
    return img;
  })];
  const layers = [], paths = [];
  const ready = () => shots.map((_,i)=>i).filter(i=>layers[i]);
  function neighbour(step) {
    const order = ready();
    return order[(order.indexOf(current) + step + order.length) % order.length];
  }
  const duration = 6800;
  // Video slides, by position, with how long each one stays (ms). Their photo shows until the video plays.
  const clipTimes = {1:7600,3:7000,5:11300,7:11300};
  const clips = {};
  const canPlayClips = !navigator.connection?.saveData;
  const stay = index => clips[index] ? clipTimes[index] : duration;
  function addClip(index, layer) {
    if (!clipTimes[index] || !canPlayClips) return;
    const video = document.createElement('video');
    video.className = 'shot clip';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.tabIndex = -1;
    video.disablePictureInPicture = true;
    // The photo is hidden once the video plays, or it shows through the video's soft edge.
    video.addEventListener('playing',() => {video.classList.add('playing');layer.classList.add('has-video')});
    video.addEventListener('error',() => {delete clips[index];layer.classList.remove('has-video');video.remove()});
    clips[index] = video;
    layer.append(video);
  }
  const running = () => ready().length >= 2 && !paused && visible && !document.hidden && !$('dialog[open]');
  function syncClips() {
    const active = running();
    for (const [key,video] of Object.entries(clips)) {
      const i = Number(key);
      // Download a video only when it is on screen or next.
      if (active && !video.src && (i === current || i === neighbour(1))) video.src = 'assets/' + shots[i].src.split('/').pop().replace('.jpg','.mp4?v=2');
      if (active && video.src && !video.ended && (i === current || fading && i === previous)) video.play().catch(()=>{});
      else video.pause();
    }
  }
  let current = -1, previous = -1, elapsed = 0, last, raf, fading = false, visible = true, paused = reduced.matches;
  const moves = [
    ['scale(1)','scale(1.105) translateX(-1.5%)'],
    ['none','none'],
    ['scale(1)','scale(1.05)'],
    ['none','none'],
    ['scale(1.10) translateY(-1%)','scale(1.01)'],
    ['none','none'],
    ['scale(1)','scale(1.055)'],
    ['none','none']
  ];
  // Scrub paused keyframes with one clock so pause freezes every layer.
  const beam = $('.light').animate([
    {opacity:0,transform:'translateX(-38%)'},
    {opacity:.85,transform:'translateX(0%)',offset:.38},
    {opacity:0,transform:'translateX(60%)'}
  ],{duration,fill:'both'});
  beam.pause();
  function render() {
    if (current < 0) return;
    const mix = reduced.matches || !fading ? 1 : Math.min(elapsed/1150,1);
    const fade = mix*mix*(3-2*mix);
    // Keep the lower slide opaque so the background cannot flash through.
    if (fading) {
      layers[current].style.opacity = fade;
      if (mix === 1) {
        layers[previous].style.opacity = 0;
        fading = false;
        syncClips();
      }
    }
    paths[current].currentTime = reduced.matches ? 0 : elapsed;
    if (fade < 1) paths[previous].currentTime = duration + elapsed;
    beam.currentTime = reduced.matches ? 0 : elapsed;

  }
  const dots = all('.slide-dot');
  function select(index, transition = false) {
    fading = transition;
    previous = current;
    current = index;
    dots.forEach((dot,i) => dot.setAttribute('aria-current',String(i === current)));
    layers.forEach((img,i) => {
      img.style.zIndex = i === current ? 1 : 0;
      img.style.opacity = Number(i === (transition ? previous : current));
    });
    elapsed = 0;
    if (clips[current]?.src) clips[current].currentTime = 0;
    syncClips();
  }
  function tick(now) {
    if (last) elapsed += Math.min(80,now-last);
    last = now;
    if (elapsed >= stay(current)) select(neighbour(1),true);
    render();
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(raf);
    syncClips();
    if (running()) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function pause() {
    paused = true;
    if (fading) { layers[current].style.opacity = 1; layers[previous].style.opacity = 0; }
    fading = false;
    render();
    sync();
  }

  controls.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) pause();
  });

  const hero = film.closest('.hero');

  function choose(index) {
    pause();
    select(index);
    render();
    paused = reduced.matches || controls.matches(":focus-within") && document.activeElement.matches(":focus-visible");
    sync();
  }
  controls.querySelector('.slide-prev').onclick = () => choose(neighbour(-1));
  controls.querySelector('.slide-next').onclick = () => choose(neighbour(1));
  dots.forEach((dot,i) => dot.onclick = () => choose(i));
  controls.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    choose(neighbour(event.key === 'ArrowRight' ? 1 : -1));
  });
  let drag = null;
  hero.addEventListener('dragstart', event => { if (event.target.matches('img')) event.preventDefault(); });
  hero.addEventListener('pointerdown', event => {
    if (ready().length < 2 || !event.isPrimary || event.button !== 0 || event.target.closest('a,button,.controls')) return;
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,active:false};
    hero.setPointerCapture(event.pointerId);
  });
  hero.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {drag = null; return;}
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
      drag.active = true;
      pause();
      hero.classList.add('dragging');
    }
    const next = neighbour(dx < 0 ? 1 : -1);
    layers.forEach((layer,i) => {
      layer.style.zIndex = i === next ? 1 : 0;
      layer.style.opacity = i === current ? 1 : i === next && !reduced.matches ? Math.min(.95,Math.abs(dx)/(hero.clientWidth*.4)) : 0;
    });
  });
  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (drag.active) choose(neighbour(event.type === 'pointerup' && Math.abs(dx) >= 32 ? Math.sign(-dx) : 0));
    drag = null;
    hero.classList.remove('dragging');
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) hero.addEventListener(type,finishDrag);
  function resume() {
    paused = reduced.matches;
    sync();
  }
  controls.addEventListener('focusout', event => {
    if (!controls.contains(event.relatedTarget)) resume();
  });
  reduced.onchange = () => reduced.matches ? pause() : resume();
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(film);
  dots.forEach(dot => dot.hidden = true);
  await Promise.all(shots.map(async (img,i) => {
    try { await img.decode(); } catch { img.hidden = true; return; }
    const layer = document.createElement('div');
    layer.className = 'scene';
    layer.style.opacity = 0;
    layer.append(img);
    addClip(i,layer);
    film.append(layer);
    layers[i] = layer;
    paths[i] = img.animate(moves[i].map(transform => ({transform})),
      {duration:duration+1200,fill:'both'});
    paths[i].pause();
    paths[i].currentTime = 0;
    if (dots[i]) dots[i].hidden = false;
    if (current < 0) { select(i); render(); }
    if (controls.hidden && ready().length >= 2) {
      controls.hidden = false;
      sync();
    }
  }));
}
if (Element.prototype.animate) campaign().catch(() => {
  $('.film').prepend($('.shot'));
  all('.scene').forEach(layer => layer.remove());
  $('.shot').style.opacity = 1;
  $('.controls').hidden = true;
});

const masthead = $('header');
const links = all('#nav a');
const sections = links.map(link => $(link.hash));
let pending = false;
function updateHeader() {
  pending = false;
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - innerHeight;
  const line = masthead.offsetHeight + innerHeight * .21;
  const index = sections.reduce((active, section, i) =>
    section.getBoundingClientRect().top <= line ? i : active, 0);
  masthead.classList.toggle('raised', y > 8);
  $('.progress').style.transform = 'scaleX(' + Math.max(0,Math.min(1,y/(max||1))) + ')';
  links.forEach((link,i) => {
    if (i === index && $('#contact').getBoundingClientRect().top > line) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
function queueHeader() {
  if (!pending) requestAnimationFrame(updateHeader);
  pending = true;
}
window.addEventListener('scroll',queueHeader,{passive:true});
window.addEventListener('resize',queueHeader);
window.addEventListener('load',queueHeader);
document.addEventListener('toggle',queueHeader,true);
updateHeader();

// Music: the full song from the artist's own SoundCloud account.
// SoundCloud's own bar stays hidden unless our play button could not start the song.
// Browsers may block sound until the visitor taps, so it tries at once, then again on the first tap or key.
// Minimizing keeps it playing; the pause button stops it, also for the next page load.
function music() {
  const box = $('#music'), open = $('#music-open'), button = $('.music-play');
  const gestures = ['click','keydown'];
  const saved = key => {try {return sessionStorage.getItem(key) === '1';} catch {return false;}};
  const save = (key,on) => {try {sessionStorage.setItem(key,on ? '1' : '0');} catch {}};
  const stopped = saved('music-paused');
  let player, held = false, started = false, playing = false;
  function listen(on) {
    for (const type of gestures) document[on ? 'addEventListener' : 'removeEventListener'](type,first,true);
  }
  function first(event) {
    // Leave taps on the music itself, on a reel and on links that leave the site alone.
    if (event.target.closest?.('#music,#music-open,#reel-view,.reels a,a[target="_blank"],a[href^="tel:"]')) return;
    if (!started) player.play();
  }
  function show(on) {
    playing = on;
    box.classList.toggle('playing',on);
    button.setAttribute('aria-label',on ? 'Pause music' : 'Play music');
  }
  function minimize(small) {
    box.classList.toggle('small',small);
    open.hidden = !small;
    save('music-small',small);
  }
  $('.music-min').onclick = () => {minimize(true);open.focus({preventScroll:true});};
  open.onclick = () => {minimize(false);button.focus({preventScroll:true});};
  button.onclick = () => {
    if (!player) return;
    if (playing) return player.pause();
    player.play();
    if (!started) setTimeout(() => {if (!started) box.classList.add('help');},4000);
  };
  // Quiet while a reel is open, then carry on.
  new MutationObserver(() => {
    if (!player) return;
    if (reelView.open && playing) {held = true;player.pause();}
    else if (!reelView.open && held) {held = false;player.play();}
  }).observe(reelView,{attributes:true,attributeFilter:['open']});
  const frame = document.createElement('iframe');
  frame.title = 'Show Me the Right by NEIL FRANCES on SoundCloud';
  frame.allow = 'autoplay';
  frame.src = 'https://w.soundcloud.com/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F357150062&auto_play=false&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false&color=%23232320';
  const script = document.createElement('script');
  script.src = 'https://w.soundcloud.com/player/api.js';
  script.onload = () => {
    const events = SC.Widget.Events, widget = SC.Widget(frame);
    widget.bind(events.READY,() => {
      if (player) return;
      player = widget;
      player.setVolume(45);
      if (stopped) return;
      listen(true);
      player.play();
    });
    widget.bind(events.PLAY_PROGRESS,({currentPosition}) => {
      // Sound really started, not just requested.
      if (!currentPosition || started) return;
      started = true;
      listen(false);
      box.classList.remove('help');
      show(true);
    });
    widget.bind(events.PLAY,() => {
      if (!started) return;
      show(true);
      save('music-paused',false);
    });
    widget.bind(events.PAUSE,() => {
      show(false);
      if (started && !held) save('music-paused',true);
    });
    widget.bind(events.FINISH,() => {show(false);widget.seekTo(0);widget.play();});
  };
  script.onerror = () => {box.hidden = open.hidden = true;};
  $('.music-frame').append(frame);
  box.hidden = false;
  minimize(saved('music-small'));
  document.head.append(script);
}
// Ratings count up once, when the strip comes into view. The page itself always holds the real numbers.
if ('IntersectionObserver' in window && !reduced.matches) {
  const ratings = $('#ratings');
  const numbers = all('#ratings strong').map(el => {
    const final = el.textContent, value = parseFloat(final);
    return {el,final,value,digits:final.includes('.') ? 1 : 0,unit:final.replace(/[\d.]/g,'')};
  });
  const draw = part => {
    for (const {el,final,value,digits,unit} of numbers) el.textContent = part >= 1 ? final : (value*part).toFixed(digits) + unit;
  };
  draw(0);
  new IntersectionObserver(([entry],observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    let start;
    requestAnimationFrame(function step(now) {
      start ??= now;
      const time = Math.min((now-start)/500,1);
      draw(1-(1-time)**2);
      if (time < 1) requestAnimationFrame(step);
    });
  },{threshold:.25}).observe(ratings);
}
// Click names for Google Analytics (Reports, Engagement, Events): what was clicked and where, never who.
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const clickName = target => {
  const item = target.closest('a,button,summary');
  if (!item) return '';
  if (item.matches('summary')) return item.parentElement.open ? '' : 'faq_' + slug(item.textContent);
  if (item.dataset.lens) return 'lens_' + slug(item.dataset.lens);
  if (item.dataset.reel) return 'reel_' + slug(item.getAttribute('aria-label').replace('Watch the reel: ',''));
  if (item.matches('.music-play')) return $('#music').classList.contains('playing') ? '' : 'music_play';
  if (!item.href) return '';
  const id = item.closest('section')?.id;
  const place = item.closest('header') ? 'header' : item.closest('footer') ? 'footer' : id === 'visit' ? 'collection' : id || 'page';
  const link = new URL(item.href);
  const branch = /marikina|9462163090/i.test(link.href) ? 'marikina' : 'mandaluyong';
  if (link.protocol === 'tel:') return 'call_' + branch;
  if (link.host === 'm.me') return 'message_' + place;
  if (/google\./.test(link.host)) return (place === 'ratings' || place === 'reviews' ? 'reviews_' : 'directions_') + branch;
  if (/facebook\./.test(link.host)) return item.matches('.reel-link') ? 'reel_open_in_facebook' : 'facebook_' + place;
  if (/instagram\./.test(link.host)) return 'instagram_' + place;
  if (/soundcloud\./.test(link.host)) return 'soundcloud';
  const words = slug(item.textContent) || 'home';
  return item.closest('header') ? 'menu_' + words : item.closest('footer') ? 'footer_' + words : 'button_' + words;
};
document.addEventListener('click',event => {
  const name = event.target instanceof Element && clickName(event.target);
  if (name && window.gtag) gtag('event',name.slice(0,40).replace(/_$/,''));
},true);

// Browsers may keep an old copy of this page for 10 minutes. Ask the server for the newest one,
// and reload once if its ?v= number is higher. Never while a reel is open or music is playing.
const versionOf = text => text.match(/site\.js\?v=(\w+)/)?.[1] || '';
const version = versionOf($('script[src*="site.js"]').src);
async function refresh() {
  try {
    const page = await fetch(location.pathname + location.search,{cache:'reload'});
    const latest = page.ok ? versionOf(await page.text()) : '';
    if (latest <= version || reelView.open || $('#music').classList.contains('playing')) return;
    if (sessionStorage.getItem('reloaded-for') === latest) return;
    sessionStorage.setItem('reloaded-for',latest);
    location.reload();
  } catch {}
}
refresh();
document.addEventListener('visibilitychange',() => {if (!document.hidden) refresh();});
if (document.readyState === 'complete') music();
else window.addEventListener('load',music);
