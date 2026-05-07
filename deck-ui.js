/*
 * deck-ui.js  —  MENU / DRAW / PDF interactivity
 * Extracted verbatim from teach.html.
 */

// ─────────────────── Slide Menu ───────────────────
(() => {
  const stage = document.querySelector('deck-stage');
  if (!stage) return;
  const trigger = document.querySelector('.deck-menu-trigger');
  const menu = document.querySelector('.deck-menu');
  const grid = menu.querySelector('.deck-menu-grid');
  const closeBtn = menu.querySelector('.deck-menu-close');
  const backdrop = menu.querySelector('.deck-menu-backdrop');
  const countEl = menu.querySelector('.deck-menu-count');
  const pad2 = (n) => String(n).padStart(2, '0');

  let items = [];

  function variantOf(slide){
    if (slide.classList.contains('cover')) return 'cover';
    if (slide.classList.contains('end')) return 'end';
    if (slide.classList.contains('dark')) return 'dark';
    if (slide.classList.contains('alt')) return 'alt';
    return 'light';
  }

  function buildGrid(){
    const slides = Array.from(stage.children).filter(el => el.tagName === 'SECTION');
    grid.innerHTML = '';
    items = slides.map((slide, i) => {
      const num = pad2(i + 1);
      const label = slide.getAttribute('data-label') || ('Slide ' + (i + 1));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'deck-menu-item';
      btn.setAttribute('role', 'listitem');
      btn.dataset.variant = variantOf(slide);
      btn.dataset.index = String(i);
      btn.innerHTML =
        '<span class="deck-menu-num">SLIDE ' + num + '</span>' +
        '<span class="deck-menu-label"></span>';
      btn.querySelector('.deck-menu-label').textContent = label;
      btn.addEventListener('click', () => {
        stage.goTo(i);
        closeMenu();
      });
      grid.appendChild(btn);
      return btn;
    });
    updateActive(stage.index);
  }

  function updateActive(idx){
    items.forEach((b, i) => {
      if (i === idx) b.setAttribute('data-active', '');
      else b.removeAttribute('data-active');
    });
    if (items.length){
      countEl.textContent = pad2(idx + 1) + ' / ' + pad2(items.length);
    }
  }

  let openState = false;
  function openMenu(){
    if (openState) return;
    if (!items.length) buildGrid();
    openState = true;
    menu.hidden = false;
    menu.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => menu.setAttribute('data-open', ''));
    const active = grid.querySelector('[data-active]');
    if (active) active.scrollIntoView({ block: 'center' });
  }
  function closeMenu(){
    if (!openState) return;
    openState = false;
    menu.removeAttribute('data-open');
    setTimeout(() => {
      if (!openState){
        menu.hidden = true;
        menu.setAttribute('aria-hidden', 'true');
      }
    }, 220);
  }
  function toggleMenu(){ openState ? closeMenu() : openMenu(); }

  trigger.addEventListener('click', toggleMenu);
  closeBtn.addEventListener('click', closeMenu);
  backdrop.addEventListener('click', closeMenu);

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'm' || e.key === 'M'){
      e.preventDefault();
      e.stopPropagation();
      toggleMenu();
    } else if (e.key === 'Escape' && openState){
      e.preventDefault();
      closeMenu();
    }
  }, true);

  stage.addEventListener('slidechange', (e) => {
    if (!items.length) buildGrid();
    else updateActive(e.detail.index);
  });

  // Initial build (in case slidechange already fired)
  if (stage.length) buildGrid();
})();

// ─────────────────── Draw Tool ────────────────────
/* ─────────── Draw Tool Logic ─────────── */
(function(){
  const canvas  = document.getElementById('draw-canvas');
  const ctx     = canvas.getContext('2d');
  const drawBtn = document.getElementById('draw-btn');
  const toolbar = document.getElementById('draw-toolbar');

  let drawMode   = false;
  let isDrawing  = false;
  let lastX = 0, lastY = 0;
  let currentColor = '#F04444';
  let currentSize  = 7;

  // Pen mode: 'pen' | 'highlight'
  let penMode = 'pen';
  let hlPath = [];          // accumulated points for current highlight stroke
  let preStrokeSnap = null; // canvas snapshot taken at stroke start (highlight only)

  // Per-slide drawing storage: Map<slideIndex, ImageData>
  const slideDrawings = new Map();
  let currentSlideIndex = 0;

  /* ── Canvas sizing ── */
  function resizeCanvas(){
    // Resize clears canvas, so save first then restore
    const hadData = canvas.width > 0 && canvas.height > 0;
    let saved = null;
    if (hadData) {
      try { saved = ctx.getImageData(0, 0, canvas.width, canvas.height); } catch(e){}
    }
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    if (saved) ctx.putImageData(saved, 0, 0);
  }

  resizeCanvas();
  window.addEventListener('resize', () => {
    // Drawings become misaligned on resize — clear store & resize
    slideDrawings.clear();
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  });

  /* ── Per-slide persistence ── */
  function saveSlide(idx){
    if (canvas.width > 0 && canvas.height > 0){
      try {
        slideDrawings.set(idx, ctx.getImageData(0, 0, canvas.width, canvas.height));
      } catch(e){}
    }
  }

  function loadSlide(idx){
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const data = slideDrawings.get(idx);
    if (data) ctx.putImageData(data, 0, 0);
    currentSlideIndex = idx;
  }

  /* ── Clear ── */
  function clearCanvas(){
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    slideDrawings.delete(currentSlideIndex);
  }

  /* ── Toggle draw mode ── */
  function toggleDraw(){
    drawMode = !drawMode;
    canvas.classList.toggle('active', drawMode);
    drawBtn.classList.toggle('active',  drawMode);
    toolbar.classList.toggle('visible', drawMode);
    toolbar.setAttribute('aria-hidden', drawMode ? 'false' : 'true');
    // Prevent slide navigation while drawing
    if (drawMode){
      document.body.style.userSelect = 'none';
    } else {
      isDrawing = false;
      document.body.style.userSelect = '';
    }
  }

  /* ── Pointer position ── */
  function getPos(e){
    if (e.touches && e.touches.length){
      const t = e.touches[0];
      return [t.clientX, t.clientY];
    }
    return [e.clientX, e.clientY];
  }

  /* ── Drawing events ── */
  function startDraw(e){
    if (!drawMode) return;
    e.preventDefault();
    isDrawing = true;
    [lastX, lastY] = getPos(e);

    if (penMode === 'highlight'){
      // Snapshot canvas before this stroke so we can redraw without accumulation
      try { preStrokeSnap = ctx.getImageData(0, 0, canvas.width, canvas.height); } catch(_){}
      hlPath = [[lastX, lastY]];
    } else {
      // Draw a dot on single click
      ctx.beginPath();
      ctx.arc(lastX, lastY, currentSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = currentColor;
      ctx.fill();
    }
  }

  function drawHighlightPath(){
    // Restore snapshot, then overdraw entire stroke at once → no mid-stroke accumulation
    if (preStrokeSnap) ctx.putImageData(preStrokeSnap, 0, 0);
    if (hlPath.length < 1) return;
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = currentColor;
    ctx.lineWidth   = 30;
    ctx.lineCap     = 'square';
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(hlPath[0][0], hlPath[0][1]);
    for (let i = 1; i < hlPath.length; i++){
      ctx.lineTo(hlPath[i][0], hlPath[i][1]);
    }
    ctx.stroke();
    // Draw a single dot for point-taps
    if (hlPath.length === 1){
      ctx.fillStyle = currentColor;
      ctx.fillRect(hlPath[0][0] - 15, hlPath[0][1] - 8, 30, 16);
    }
    ctx.restore();
  }

  function draw(e){
    if (!isDrawing || !drawMode) return;
    e.preventDefault();
    const [x, y] = getPos(e);

    if (penMode === 'highlight'){
      hlPath.push([x, y]);
      drawHighlightPath();
    } else {
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(x, y);
      ctx.strokeStyle = currentColor;
      ctx.lineWidth   = currentSize;
      ctx.lineCap     = 'round';
      ctx.lineJoin    = 'round';
      ctx.stroke();
    }
    [lastX, lastY] = [x, y];
  }

  function endDraw(){
    isDrawing = false;
    if (penMode === 'highlight'){
      // Commit the final stroke
      drawHighlightPath();
      preStrokeSnap = null;
      hlPath = [];
    }
  }

  canvas.addEventListener('mousedown',  startDraw);
  canvas.addEventListener('mousemove',  draw);
  canvas.addEventListener('mouseup',    endDraw);
  canvas.addEventListener('mouseleave', endDraw);
  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove',  draw,      { passive: false });
  canvas.addEventListener('touchend',   endDraw);

  /* ── UI controls ── */
  drawBtn.addEventListener('click', toggleDraw);

  document.querySelectorAll('.draw-pen-mode').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.draw-pen-mode').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      penMode = btn.dataset.mode;
    });
  });

  document.querySelectorAll('.draw-color').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.draw-color').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentColor = btn.dataset.color;
    });
  });

  document.querySelectorAll('.draw-size').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.draw-size').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSize = parseInt(btn.dataset.size, 10);
    });
  });

  document.querySelector('.draw-clear').addEventListener('click', clearCanvas);

  /* ── Slide change ── */
  const stage = document.querySelector('deck-stage');
  if (stage){
    stage.addEventListener('slidechange', e => {
      saveSlide(currentSlideIndex);
      loadSlide(e.detail.index);
    });
  }

  /* ── Keyboard shortcuts ── */
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === 'd' || e.key === 'D'){
      e.preventDefault();
      e.stopPropagation();
      toggleDraw();
    } else if ((e.key === 'c' || e.key === 'C') && drawMode){
      e.preventDefault();
      e.stopPropagation();
      clearCanvas();
    }
  }, true);

})();

// ─────────────────── PDF Export ───────────────────
/* ─────────── PDF Export Logic ─────────── */
(function(){
  const btn = document.getElementById('pdf-btn');
  const progress = document.getElementById('pdf-progress');
  if (!btn) return;

  btn.addEventListener('click', function(){
    btn.classList.add('busy');
    progress.setAttribute('data-visible', '');

    // Small delay so the toast renders before print dialog opens
    setTimeout(function(){
      window.print();
      // After print dialog closes (sync), clean up UI
      btn.classList.remove('busy');
      progress.removeAttribute('data-visible');
    }, 120);
  });

  // Keyboard shortcut: P (when not in an input)
  document.addEventListener('keydown', function(e){
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'p' || e.key === 'P'){
      e.preventDefault();
      btn.click();
    }
  });
})();
