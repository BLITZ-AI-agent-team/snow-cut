(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const movie = one('.cinema');
  const player = one('video');
  const play = one('#play');
  const time = one('.time');
  const notice = one('.notice');
  const manual = one('.manual');
  const selectBox = manual.querySelector('textarea');
  let noticeTimer, timeFrame = 0;
  let celebrate = () => {};

  function tick() {
    const frame = Math.floor(player.currentTime * 24 + 0.0001);
    const pad = n => String(n).padStart(2, '0');
    time.textContent = '00:' + pad(Math.floor(frame / 1440)) + ':' + pad(Math.floor(frame / 24) % 60) + ':' + pad(frame % 24);
  }
  function runClock() {
    cancelAnimationFrame(timeFrame);
    tick();
    if (!player.paused && movie.open && !reduce.matches) {
      timeFrame = requestAnimationFrame(runClock);
    }
  }
  function stopMovie() {
    cancelAnimationFrame(timeFrame);
    player.pause();
    if (movie.open) movie.close();
  }
  play.addEventListener('click', event => {
    if (!movie.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    movie.classList.remove('ended');
    one('.play-error').hidden = true;
    if (!movie.open) movie.showModal();
    if (player.readyState > 0) player.currentTime = 0;
    player.muted = false;
    if (player.volume === 0) player.volume = 1;
    // Call play in the original user gesture so audio starts on the first tap.
    const result = player.play();
    if (result) result.catch(error => {
      if (error.name !== 'AbortError' && movie.open) one('.play-error').hidden = false;
    });
  });
  player.addEventListener('play', () => {
    movie.classList.remove('ended');
    one('.play-error').hidden = true;
    runClock();
  });
  player.addEventListener('timeupdate', tick);
  player.addEventListener('ended', () => {
    movie.classList.add('ended');
    tick();
  });
  movie.addEventListener('close', () => {
    player.pause();
    cancelAnimationFrame(timeFrame);
  });
  movie.addEventListener('click', e => { if (e.target === movie) stopMovie(); });
  movie.addEventListener('keydown', e => {
    if (e.target === player || e.target.closest('a,button')) return;
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      if (player.paused) player.play().catch(() => { one('.play-error').hidden = false; });
      else player.pause();
    }
  });
  one('.exit').addEventListener('click', stopMovie);
  all('[data-film-link]').forEach(link => link.addEventListener('click', stopMovie));
  window.addEventListener('pagehide', stopMovie);

  function manualCopy(text) {
    if (!manual.showModal) {
      window.prompt('選択した文字をコピーしてください。', text);
      return;
    }
    selectBox.value = text;
    manual.showModal();
    selectBox.focus();
    selectBox.setSelectionRange(0, text.length);
  }
  manual.querySelector('button').addEventListener('click', () => manual.close());
  async function clipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) { /* Local-file permissions can vary. Try a selection next. */ }
    const keepFocus = document.activeElement;
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.value = text;
    field.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px';
    (movie.open ? movie : document.body).appendChild(field);
    field.focus({preventScroll:true});
    field.select();
    field.setSelectionRange(0, text.length);
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) {}
    field.remove();
    if (keepFocus) keepFocus.focus({preventScroll:true});
    return copied;
  }
  all('[data-copy]').forEach(button => {
    const label = button.querySelector('span');
    const icon = button.querySelector('use');
    const original = label.textContent;
    const setup = button.dataset.copy === 'setup';
    let timer;
    button.addEventListener('click', async () => {
      const text = setup ? SETUP_PROMPT : 'やります！';
      if (!await clipboard(text)) {
        manualCopy(text);
        return;
      }
      clearTimeout(timer);
      clearTimeout(noticeTimer);
      button.style.minWidth = 'min(100%, ' + Math.ceil(button.getBoundingClientRect().width) + 'px)';
      label.textContent = 'コピーしました';
      icon.setAttribute('href', '#i-check');
      button.classList.add('done');
      if (!movie.open) {
        if (!setup && !reduce.matches) celebrate(button);
        notice.textContent = setup ? '「Code」タブに貼り付けて送ってください。' : 'Chatwork に貼り付けて返信してください。';
        notice.classList.add('on');
      }
      timer = setTimeout(() => {
        button.classList.remove('done');
        label.textContent = original;
        button.style.minWidth = '';
        icon.setAttribute('href', '#i-copy');
      }, 2800);
      noticeTimer = setTimeout(() => notice.classList.remove('on'), 3500);
    });
  });

  // Draw a small amount of two-depth snow. Stop while hidden or watching the film.
  all('canvas.snow').forEach(canvas => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cover = canvas.closest('.hero');
    let w, h, visible = true, req = 0, prev = 0, elapsed = 0;
    let puff = [];
    let seed = 1225;
    const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    const flakes = Array.from({length:115}, () => ({
      u:rand(), v:rand(), size:0.7 + 2.6 * rand() ** 3, speed:8 + rand() * 18,
      phase:rand() * Math.PI * 2, opacity:.28 + .62 * rand()
    }));
    if (!cover) {
      celebrate = button => {
        const rect = button.getBoundingClientRect();
        const scene = canvas.getBoundingClientRect();
        const x = rect.x + rect.width/2 - scene.x;
        const y = rect.y + rect.height/2 - scene.y;
        puff = Array.from({length:52}, (_,i) => ({
          born:elapsed + rand()*.12, x, y, theta:Math.PI*(1.04+.92*rand()),
          v:(.62+rand()*.68)*Math.min(w*.89,475), r:1.9+rand()*4.7, star:i%5===0
        }));
      };
    }
    function steam() {
      const art = cover.querySelector('.hero-art');
      const small = w <= 760;
      const rectW = art.clientWidth;
      const rectH = art.clientHeight;
      const assetRatio = small ? 1/1.08 : 16/9;
      const sx = Math.max(rectW, rectH * assetRatio);
      const sy = sx / assetRatio;
      const x = (rectW-sx)*(small ? .5 : .55)+sx*(small ? .13 : .488);
      const y = art.offsetTop + (rectH-sy)*(small ? .46 : .51)+sy*.821;
      const unit = sy/810;
      for (let j=0; j<5; j++) {
        const u = (elapsed*.34+j/5)%1;
        const px = x + (Math.sin(8*u+j)*8 + Math.cos(u*4)*5)*unit;
        const py = y - (4+103*u)*unit;
        const rad=(12+17*u)*unit;
        const gradient=ctx.createRadialGradient(px,py,0,px,py,rad);
        gradient.addColorStop(0,'#fff9e9');
        gradient.addColorStop(1,'#fff9e900');
        ctx.globalAlpha=.22*Math.sin(Math.PI*u);
        ctx.fillStyle=gradient;
        ctx.fillRect(px-rad,py-rad,rad*2,rad*2);
      }
    }
    function draw() {
      ctx.clearRect(0, 0, w, h);
      if (cover) steam();
      const n = Math.min(flakes.length, Math.max(27, Math.round(w * h / 12300)));
      for (let i = 0; i < n; i++) {
        const f = flakes[i];
        const x = w * f.u + 19 * Math.sin(elapsed * .45 + f.phase);
        const y = (h * f.v + elapsed * f.speed) % (h + 12) - 6;
        const radius = f.size * Math.min(1.35, Math.max(.77, w/1460));
        const quiet = w > 760 ? (x > w*.08 && x < w*.53 && y > h*.22 && y < h*.84) || (x > w*.55 && x < w*.87 && y > h*.26 && y < h*.71) : (x > w*.1 && x < w*.9 && y < h*.51);
        ctx.fillStyle = '#fffcf2';
        ctx.globalAlpha = f.opacity * (quiet ? .27 : .93) * (.87+.13*Math.sin(elapsed+f.phase));
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      if (puff.length) {
        puff.forEach(f => {
          const t=elapsed-f.born;
          if (t<0 || t>1.2) return;
          const x=f.x + Math.cos(f.theta)*f.v*t;
          const y=f.y + Math.sin(f.theta)*f.v*t+245*t*t;
          ctx.globalAlpha = Math.max(0,1-t/1.2);
          ctx.fillStyle=f.star ? '#ffcf55' : '#fff9e9';
          ctx.beginPath();
          if (f.star) {
            for (let k=0; k<8; k++) {
              const angle=k*Math.PI/4 + t*2;
              const radius=(k%2===0 ? 1.9 : .56)*f.r;
              ctx.lineTo(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius);
            }
            ctx.closePath();
          } else {
            ctx.arc(x,y,f.r,0,Math.PI*2);
          }
          ctx.fill();
        });
        if (elapsed - puff[0].born > 1.4) puff = [];
      }
    }
    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(1.65, window.devicePixelRatio || 1);
      canvas.width = Math.round(w*dpr);
      canvas.height = Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      draw();
    }
    function frame(t) {
      if (t - prev > 30) {
        elapsed += Math.min(t-prev,60) / 1000;
        prev = t;
        draw();
      }
      req = requestAnimationFrame(frame);
    }
    function sync() {
      cancelAnimationFrame(req);
      if (visible && !document.hidden && !reduce.matches && !movie.open) req = requestAnimationFrame(frame);
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize',resize);
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    }).observe(canvas);
    document.addEventListener('visibilitychange', sync);
    if (reduce.addEventListener) reduce.addEventListener('change', sync);
    new MutationObserver(sync).observe(movie,{attributes:true, attributeFilter:['open']});
    sync();
  });
})();
