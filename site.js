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

const spotlight = $('.spotlight a');
const frameOptions = all('#studio .finishes button');
let activeFrame = frameOptions[0];
$('#studio .finishes').hidden = false;
for (const option of frameOptions) {
  option.onclick = () => {
    activeFrame = option;
    for (const button of frameOptions) button.setAttribute('aria-pressed', String(button === option));
    spotlight.href = option.dataset.photo;
    spotlight.querySelector('img').src = option.dataset.photo;
    spotlight.querySelector('img').alt = option.textContent + '. ' + option.dataset.description;
    spotlight.setAttribute('aria-label', 'Enlarge ' + option.textContent);
    $('.spotlight figcaption').textContent = option.textContent;
  };
}
const items = all('.item');
let gallery = all('.item > a');
let prepareGridReveal = () => {};
let finishGridReveal = () => {};
let gridRevision = 0;
let gridMoving = false;
function updateGrid(){
  const revision = ++gridRevision;
  gridMoving = true;
  prepareGridReveal();
  const before = new Map(items.filter(item=>!item.hidden).map(item=>[item,item.getBoundingClientRect()]));
  items.forEach(stopEffect);
  const group = $('.filters [aria-pressed=true]').textContent;
  const sort = $('#order').selectedIndex;
  const value = item => sort===1 ? item.querySelector('h3').textContent : item.dataset.color;
  items.sort((a,b)=>sort ? value(a).localeCompare(value(b)) : a.dataset.index-b.dataset.index);
  items.forEach(item=>{
    item.hidden = group!=='All' && group!==item.dataset.group;
    $('.mosaic').append(item);
  });
  gallery = all('.item:not([hidden]) > a');
  const positions = gallery.map(a=>a.parentElement.getBoundingClientRect());
  gallery.forEach((a,i)=>{
    const card = a.parentElement, from = before.get(card), to = positions[i];
    if (from) {
      const x = from.left-to.left, y = from.top-to.top;
      if (x||y) move(card,[{transform:'translate('+x+'px,'+y+'px)'},{transform:'none'}],320,travel);
    } else {
      move(card,[{clipPath:'inset(0 0 18% 0)',opacity:0},{clipPath:'inset(0)',opacity:1}],245,easeOut,i*30);
    }
  });
  // A newer sort or filter owns the final layout if it interrupts this one.
  const moves = items.map(card=>motion.get(card)?.finished).filter(Boolean);
  Promise.allSettled(moves).then(()=>{
    if (revision !== gridRevision) return;
    gridMoving = false;
    finishGridReveal();
  });
}
all('.filters button').forEach(button=>button.onclick=()=>{
  all('.filters button').forEach(b=>b.setAttribute('aria-pressed',b===button));
  updateGrid();
});
$('#order').onchange=updateGrid;
const products = [
  {name:'Kai',price:null,shape:'Angular',description:'Fine rims trace a faceted outline around each lens.',colours:{Silver:'kai-silver',Rose:'kai-rose'}},
  {name:'Miles',price:null,shape:'Rectangular',description:'A double bridge sits above softly squared lenses.',colours:{Silver:'miles-silver',Dark:'miles-dark'}},
  {name:'Cat-eye',price:null,shape:'Cat-eye',description:'A bold black brow line lifts at the outer corners.',colours:{Black:'black'}},
  {name:'Soft square',price:null,shape:'Soft square',description:'Rounded corners soften the broad, squared outline.',colours:{Brown:'brown',Honey:'honey'}},
  {name:'Upswept',price:null,shape:'Upswept',description:'Translucent blush rims sweep upward at the temples.',colours:{Blush:'clear'}}
];
const currency = price => '₱' + price.toLocaleString('en-PH');
// Set product.price to an approved peso amount to display it in both places.
function priceContent(product) {
  if (product.price != null) return document.createTextNode(currency(product.price));
  const link = document.createElement('a');
  link.href = 'https://m.me/IridaOptical';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Message us for price';
  return link;
}
const detail = $('#detail'), viewer = $('#viewer');
let opener;
function openListing(link) {
  const file = link.getAttribute('href').split('/').pop().replace('.jpg','');
  const product = products.find(p=>Object.values(p.colours).includes(file));
  if (!product) return;
  opener = link;
  $('#frame-name').textContent = product.name;
  $('#frame-price').replaceChildren(priceContent(product));
  $('#frame-description').textContent = product.description;
  $('#frame-shape').textContent = product.shape;
  const choices = $('#frame-colours');
  choices.replaceChildren();
  function selectColour(colour) {
    const image = $('#frame-photo');
    const url = 'assets/' + product.colours[colour] + '.jpg';
    const wrap = image.parentElement;
    wrap.querySelector('.old-photo')?.remove();
    if (detail.open && !reduced.matches && image.complete && image.getAttribute('src') !== url) {
      const overlay = image.cloneNode();
      overlay.removeAttribute('id');
      overlay.className = 'old-photo';
      overlay.alt = '';
      wrap.append(overlay);
      image.src = url;
      image.decode().then(()=>{
        if (!overlay.isConnected || reduced.matches) return overlay.remove();
        const fade = overlay.animate([{opacity:1},{opacity:0}],{duration:220,easing:easeOut,fill:'forwards'});
        fade.finished.then(()=>overlay.remove(),()=>overlay.remove());
      },()=>overlay.remove());
    } else image.src = url;
    image.alt = product.name + ' in ' + colour;
    for (const button of choices.children) button.setAttribute('aria-pressed',button.textContent===colour);
  }
  for (const colour of Object.keys(product.colours)) {
    const button = document.createElement('button');
    button.textContent = colour;
    button.onclick = () => selectColour(colour);
    choices.append(button);
  }
  selectColour(Object.keys(product.colours).find(c=>product.colours[c]===file));
  showPanel(detail,link);
  $('.listing-scroll').scrollTop = 0;
}
for (const link of [...gallery,spotlight]) {
  link.setAttribute('aria-haspopup','dialog');
  const name = link.parentElement.querySelector('h3')?.textContent;
  if (name) {
    const product = products.find(p=>p.name===name);
    const price = document.createElement('p');
    price.className = 'card-price';
    price.append(priceContent(product));
    link.parentElement.append(price);
    link.setAttribute('aria-label',name+' in '+link.parentElement.dataset.color);
  }
  link.onclick = event => {event.preventDefault();openListing(link)};
}
$('#enlarge').onclick = () => {
  $('#viewer img').src = $('#frame-photo').src;
  $('#viewer img').alt = $('#frame-photo').alt;
  showPanel(viewer,$('#enlarge'));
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
for (const dialog of [detail,viewer]) {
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
  dialog.addEventListener('close',()=> (dialog===viewer ? $('#enlarge') : opener)?.focus({preventScroll:true}));
}

// Observe layout boxes; transforms only decorate their children or their entry.
if ('IntersectionObserver' in window && Element.prototype.animate) {
  const played = new WeakSet(), effects = new Map();
  const selector='#studio > div,#studio figure,#gallery .heading,#gallery .tools,.item,#visit .still,#visit h2,#visit li,#prices > div,#branches > div:first-child,.branch,#faq > div:first-child,#faq details';
  const nodes=all(selector), ready=new Set();
  function show(el) {
    ready.delete(el);
    el.classList.remove('await-entry');
  }
  function enter(el) {
      show(el);
      played.add(el);
      let transform='translateY(28px)',delay=0,blur=false;
      if (el.matches('.item')) {
        const siblings=items.filter(item=>!item.hidden);
        const col=siblings.indexOf(el)%getComputedStyle(el.parentElement).gridTemplateColumns.split(' ').length;
        const last=getComputedStyle(el.parentElement).gridTemplateColumns.split(' ').length-1;
        transform=col===0?'translateX(-60px)':col===last?'translateX(60px)':transform;
        delay=75*col;
      } else if(el.matches('.branch,details,li')) {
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
      if (gridMoving && el.matches(".item")) continue;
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
  prepareGridReveal = () => {
    for (const card of items) {
      show(card);
      effects.get(card)?.cancel();
      effects.delete(card);
      played.delete(card);
    }
  };
  finishGridReveal = update;
  reduced.addEventListener('change',update);
  new ResizeObserver(update).observe(document.body);
  update();
}

// Keep the HTML poster visible while individual slides decode.
async function campaign() {
  const film = $('.film'), controls = $('.controls');
  const shots = [$('.shot'), ...['shop-1b','irida-shades','shop-2','portrait-male','shop-3','irida-cover'].map(file => {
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
  const clipTimes = {1:5700,3:7600,5:7000};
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
    ['scale(1)','scale(1.055)']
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
