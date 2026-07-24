// Map Tools — content.js v6.0
(function () {
  if (document.getElementById('ria-map-panel')) return;

  const POS_CLASSES = {
    left:   'left--LUlOG',
    right:  'right--1hnE8',
    top:    'top--egnrz',
    bottom: 'bottom--3FmGH',
  };

  const MARKER_INNER_CLASS = 'marker-icon--385H1';
  const ON_CLASS = 'on--2Ridp';

  const state = {
    selectedMarker: null,   // последняя выбранная точка
    selectedMarkers: new Set(), // все выбранные (мульти)
    nudgeStep: 5,
    hidden: false,
    hiddenMarkers: new Set(),
    drag: { active: false, startX: 0, startY: 0, origX: 0, origY: 0 },
  };

  function isMultiSelect() { return state.selectedMarkers.size > 1; }

  function setStatus(msg, type = '') {
    const bar = document.getElementById('ria-status-bar');
    if (!bar) return;
    bar.textContent = msg;
    bar.className = type;
    if (type === 'ok' || type === 'info') {
      setTimeout(() => { if (bar.textContent === msg) { bar.textContent = ''; bar.className = ''; } }, 3000);
    }
  }

  // ─── DRAG ────────────────────────────────────────────────
  function initDrag(panel) {
    const handle = document.getElementById('ria-panel-header');

    handle.addEventListener('mousedown', e => {
      if (e.target.id === 'ria-panel-close') return;
      const rect = panel.getBoundingClientRect();
      state.drag = { active: true, startX: e.clientX, startY: e.clientY, origX: rect.left, origY: rect.top };
      document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', e => {
      if (!state.drag.active) return;
      const dx = e.clientX - state.drag.startX;
      const dy = e.clientY - state.drag.startY;
      let nx = state.drag.origX + dx;
      let ny = state.drag.origY + dy;
      // Не выходим за экран
      nx = Math.max(0, Math.min(window.innerWidth - panel.offsetWidth, nx));
      ny = Math.max(0, Math.min(window.innerHeight - 60, ny));
      panel.style.left = nx + 'px';
      panel.style.top  = ny + 'px';
    });

    document.addEventListener('mouseup', () => {
      state.drag.active = false;
      document.body.style.userSelect = '';
    });
  }

  // ─── SHOW / HIDE ─────────────────────────────────────────
  function hidePanel() {
    state.hidden = true;
    document.getElementById('ria-map-panel').classList.add('hidden');
    document.getElementById('ria-bubble').classList.add('visible');
  }

  function showPanel() {
    state.hidden = false;
    document.getElementById('ria-map-panel').classList.remove('hidden');
    document.getElementById('ria-bubble').classList.remove('visible');
  }

  // ─── MARKERS ─────────────────────────────────────────────
  function getInnerDiv(m) { return m.querySelector('[class*="marker-icon--385H1"]') || m.querySelector('[class*="marker-icon--"]'); }
  function getNameEl(m)   { return m.querySelector('[class*="name--1OWlJ"]'); }
  function getMarkerLabel(m) {
    const n = getNameEl(m);
    return n ? n.textContent.trim() : '—';
  }
  function getCurrentPosition(m) {
    const inner = getInnerDiv(m);
    if (!inner) return 'right';
    const c = inner.className;
    if (c.includes('left--LUlOG'))   return 'left';
    if (c.includes('right--1hnE8'))  return 'right';
    if (c.includes('top--egnrz'))    return 'top';
    if (c.includes('bottom--3FmGH')) return 'bottom';
    // fallback для старых классов
    if (c.includes('left--'))   return 'left';
    if (c.includes('right--'))  return 'right';
    if (c.includes('top--'))    return 'top';
    if (c.includes('bottom--')) return 'bottom';
    return 'right';
  }
  function isLabelHidden(m) {
    const n = getNameEl(m);
    return n ? n.style.opacity === '0' : false;
  }

  function setLabelPosition(m, position) {
    const targets = isMultiSelect() ? [...state.selectedMarkers] : [m];
    targets.forEach(marker => {
      const inner = getInnerDiv(marker);
      if (!inner) return;
      const classes = inner.className.split(' ').filter(c =>
        !c.startsWith('left--') && !c.startsWith('right--') &&
        !c.startsWith('top--')  && !c.startsWith('bottom--')
      );
      if (POS_CLASSES[position]) classes.push(POS_CLASSES[position]);
      inner.className = classes.join(' ');
    });
    setStatus(`Надпись: ${position} (${targets.length})`, 'ok');
    refreshMarkerControls();
  }

  function nudgeMarker(m, direction) {
    const step = state.nudgeStep;
    const t = m.style.transform || '';
    const match = t.match(/translate3d\(([^,]+),\s*([^,]+),/);
    let x = match ? parseFloat(match[1]) : 0;
    let y = match ? parseFloat(match[2]) : 0;
    if (direction === 'up')    y -= step;
    if (direction === 'down')  y += step;
    if (direction === 'left')  x -= step;
    if (direction === 'right') x += step;
    m.style.transform = t.replace(/translate3d\([^)]+\)/, `translate3d(${x}px, ${y}px, 0px)`);
    setStatus(`Сдвиг ${direction} ${step}px`, 'info');
  }

  function forceShowLabel(m) {
    const n = getNameEl(m);
    if (!n) return;
    // important перебивает любые стили карты
    n.style.setProperty('opacity', '1', 'important');
    m.style.setProperty('opacity', '1', 'important');
    m.style.setProperty('visibility', 'visible', 'important');
    setStatus('Надпись показана принудительно ✓', 'ok');
    refreshMarkerControls();
  }

  function toggleLabel(m) {
    const targets = isMultiSelect() ? [...state.selectedMarkers] : [m];
    // Если хоть одна видима — скрываем все, иначе показываем все
    const anyVisible = targets.some(marker => !isLabelHidden(marker));
    targets.forEach(marker => {
      const n = getNameEl(marker);
      if (n) n.style.opacity = anyVisible ? '0' : '1';
    });
    setStatus(anyVisible ? `Надписи скрыты (${targets.length})` : `Надписи показаны (${targets.length})`, 'info');
    refreshMarkerControls();
  }

  function hideMarker(m) {
    const targets = isMultiSelect() ? [...state.selectedMarkers] : [m];
    targets.forEach(marker => {
      marker.style.display = 'none';
      marker.style.outline = '';
      state.hiddenMarkers.add(marker);
    });
    state.selectedMarker = null;
    state.selectedMarkers.clear();
    refreshMarkerControls();
    setStatus(`Скрыто точек: ${targets.length}`, 'info');
  }

  // ─── SHOW ALL / RESTORE ──────────────────────────────────
  let labelsSnapshot = null;

  function toggleAllLabels() {
    const btn = document.getElementById('ria-btn-show-all');
    if (labelsSnapshot) {
      labelsSnapshot.forEach(({ el, opacity }) => { el.style.opacity = opacity; });
      labelsSnapshot = null;
      if (btn) btn.textContent = '👁 Показать все надписи';
      setStatus('Надписи восстановлены', 'ok');
    } else {
      labelsSnapshot = [];
      let count = 0;
      document.querySelectorAll('[class*="marker-icon--"]').forEach(inner => {
        if (!inner.className.includes('on--2Ridp')) return;
        const n = inner.querySelector('[class*="name--1OWlJ"]');
        if (n) {
          labelsSnapshot.push({ el: n, opacity: n.style.opacity || '' });
          n.style.opacity = '1';
          count++;
        }
      });
      if (btn) btn.textContent = '↩ Вернуть как было';
      setStatus(`Показано надписей: ${count}`, 'ok');
    }
  }

  function showHiddenMarkers() {
    let count = 0;
    state.hiddenMarkers.forEach(m => { m.style.display = ''; count++; });
    state.hiddenMarkers.clear();
    setStatus(`Восстановлено точек: ${count}`, 'ok');
  }

  // ─── URL ─────────────────────────────────────────────────
  function navigate(delta) {
    const inp = document.getElementById('ria-url-input');
    const url = inp ? inp.value : window.location.href;
    const m = url.match(/^(.*?)(\d+)([^0-9]*)$/);
    if (!m) { setStatus('Число в конце ссылки не найдено', 'error'); return; }
    const newUrl = m[1] + (parseInt(m[2]) + delta) + m[3];
    if (inp) inp.value = newUrl;
    sessionStorage.setItem('riaNavigated', '1');
    window.location.href = newUrl;
  }

  function openUrl(url) {
    sessionStorage.setItem('riaNavigated', '1');
    window.location.href = url;
  }

  // После перехода через расширение — скроллим к карте
  function restoreScroll() {
    if (!sessionStorage.getItem('riaNavigated')) return;
    sessionStorage.removeItem('riaNavigated');
    // Ждём пока карта отрендерится и скроллим к ней
    const scrollToMap = () => {
      const map = document.querySelector('.leaflet-container');
      if (map) {
        map.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    };
    setTimeout(scrollToMap, 100);
    setTimeout(scrollToMap, 500);
  }

  // ─── PANEL HTML ──────────────────────────────────────────
  function buildPanel() {
    const p = document.createElement('div');
    p.id = 'ria-map-panel';
    p.innerHTML = `
      <div id="ria-panel-header">
        <h1>Map Tools</h1>
<button id="ria-panel-close" title="Свернуть">✕</button>
      </div>
      <div id="ria-panel-body">
        <div id="ria-url-section">
          <label>Ссылка</label>
          <input id="ria-url-input" type="text" value="${window.location.href}" />
          <div class="ria-url-actions">
            <button id="ria-btn-prev">← -1</button>
            <button id="ria-btn-next">+1 →</button>
            <button id="ria-btn-go" class="primary">Открыть</button>
          </div>
        </div>
        <div class="ria-section">
          <button class="ria-show-all-btn" id="ria-btn-show-all">👁 Показать все надписи</button>
          <button class="ria-show-all-btn" id="ria-btn-show-hidden">↩ Показать скрытые точки</button>
        </div>
        <div class="ria-section" id="ria-selected-section">
          <p class="ria-section-title">Выбранная точка — <span id="ria-marker-name-inline" style="color:#888;font-weight:400;font-size:11px;font-family:'IBM Plex Mono',monospace;">не выбрана</span></p>
          <div id="ria-marker-name-large"></div>
          <div class="ria-nudge-label">Позиция надписи</div>
          <div class="ria-pos-row" id="ria-pos-row">
            <button class="ria-pos-btn" data-pos="left">← left</button>
            <button class="ria-pos-btn" data-pos="top">↑ top</button>
            <button class="ria-pos-btn" data-pos="right">→ right</button>
            <button class="ria-pos-btn" data-pos="bottom">↓ bottom</button>
          </div>
          <div class="ria-nudge-label" style="margin-top:10px">Сдвинуть точку</div>
          <div class="ria-nudge-cross" id="ria-nudge-cross">
            <div></div><button class="ria-nudge-btn" data-nudge="up">↑</button><div></div>
            <button class="ria-nudge-btn" data-nudge="left">←</button>
            <div class="ria-nudge-center" id="ria-nudge-center">5px</div>
            <button class="ria-nudge-btn" data-nudge="right">→</button>
            <div></div><button class="ria-nudge-btn" data-nudge="down">↓</button><div></div>
          </div>
          <div class="ria-nudge-step">
            <label>Шаг:</label>
            <input type="number" id="ria-step-inp" value="5" min="1" max="50"/>
            <span>px</span>
          </div>
          <div class="ria-marker-actions" style="margin-top:10px">
            <button class="ria-action-btn force-show" id="ria-btn-force-show">📌 Показать принудительно</button>
          <button class="ria-action-btn hide" id="ria-btn-toggle-label">🙈 Скрыть надпись</button>
            <button class="ria-action-btn hide-marker" id="ria-btn-hide-marker">✕ Скрыть точку</button>
          </div>
        </div>
      </div>
      <div id="ria-status-bar">v6.0 ✓</div>
    `;
    return p;
  }

  function buildBubble() {
    const b = document.createElement('div');
    b.id = 'ria-bubble';
    b.innerHTML = 'M';
    b.title = 'Map Tools';
    document.body.appendChild(b);
    return b;
  }

  // ─── MULTI SELECT CONTROLS ──────────────────────────────
  function refreshMultiControls() {
    const count = state.selectedMarkers.size;
    const nameEl = document.getElementById('ria-marker-name-inline');
    if (nameEl) nameEl.textContent = '';
    const nameLarge = document.getElementById('ria-marker-name-large');
    if (nameLarge) nameLarge.textContent = `${count} точки выбраны`;

    const section = document.getElementById('ria-selected-section');
    if (section) section.classList.remove('ria-disabled');

    // Скрываем сдвиг — не применимо к нескольким
    const nudgeLabel = section?.querySelector('.ria-nudge-label:last-of-type');
    const nudgeCross = document.getElementById('ria-nudge-cross');
    const nudgeStep = section?.querySelector('.ria-nudge-step');
    if (nudgeCross) nudgeCross.style.opacity = '0.2';
    if (nudgeStep) nudgeStep.style.opacity = '0.2';
    if (nudgeCross) nudgeCross.style.pointerEvents = 'none';
    if (nudgeStep) nudgeStep.style.pointerEvents = 'none';

    // Позицию и скрыть — применимо ко всем
    document.querySelectorAll('#ria-pos-row .ria-pos-btn').forEach(btn => {
      btn.classList.remove('active');
    });

    // Кнопка скрыть надпись
    const toggleBtn = document.getElementById('ria-btn-toggle-label');
    if (toggleBtn) {
      toggleBtn.textContent = '🙈 Скрыть надписи';
      toggleBtn.className = 'ria-action-btn hide';
    }
  }

  // ─── MARKER CONTROLS — обновляем статичный UI ───────────
  function refreshMarkerControls() {
    // Восстанавливаем сдвиг если одна точка
    const nudgeCross = document.getElementById('ria-nudge-cross');
    const section = document.getElementById('ria-selected-section');
    const nudgeStep = section?.querySelector('.ria-nudge-step');
    if (nudgeCross) { nudgeCross.style.opacity = ''; nudgeCross.style.pointerEvents = ''; }
    if (nudgeStep)  { nudgeStep.style.opacity  = ''; nudgeStep.style.pointerEvents  = ''; }

    if (isMultiSelect()) { refreshMultiControls(); return; }
    const m = state.selectedMarker;
    if (!section) return;

    const noMarker = !m;

    // Имя точки
    const nameEl = document.getElementById('ria-marker-name-inline');
    if (nameEl) nameEl.textContent = m ? '' : 'не выбрана';
    const nameLarge = document.getElementById('ria-marker-name-large');
    if (nameLarge) nameLarge.textContent = m ? getMarkerLabel(m) : '';

    // Dim/undim весь блок
    section.classList.toggle('ria-disabled', noMarker);

    // Позиция надписи — активная кнопка
    const pos = m ? getCurrentPosition(m) : null;
    document.querySelectorAll('#ria-pos-row .ria-pos-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pos === pos);
    });

    // Кнопка скрыть/показать надпись
    const toggleBtn = document.getElementById('ria-btn-toggle-label');
    if (toggleBtn && m) {
      const hidden = isLabelHidden(m);
      toggleBtn.textContent = hidden ? '👁 Показать надпись' : '🙈 Скрыть надпись';
      toggleBtn.className = `ria-action-btn ${hidden ? 'show-label' : 'hide'}`;
    } else if (toggleBtn) {
      toggleBtn.textContent = '🙈 Скрыть надпись';
      toggleBtn.className = 'ria-action-btn hide';
    }

    // Обновляем центр сдвига
    const ctr = document.getElementById('ria-nudge-center');
    if (ctr) ctr.textContent = state.nudgeStep + 'px';
  }

  // ─── MARKER CLICKS ───────────────────────────────────────
  const attached = new WeakSet();
  function attachMarkerListeners() {
    document.querySelectorAll('.leaflet-marker-icon.leaflet-div-icon').forEach(marker => {
      if (attached.has(marker)) return;
      attached.add(marker);
      marker.addEventListener('click', e => {
        e.stopPropagation();

        if (e.shiftKey) {
          // Блокируем скролл браузера к маркеру при Shift+клике
          e.preventDefault();
          // Убираем фокус с маркера чтобы браузер не скроллил
          marker.blur();
          setTimeout(() => marker.blur(), 0);
          // Shift+клик — мультивыбор
          if (state.selectedMarkers.has(marker)) {
            // Снимаем с этой точки
            state.selectedMarkers.delete(marker);
            marker.style.outline = '';
            if (state.selectedMarker === marker) {
              state.selectedMarker = state.selectedMarkers.size > 0
                ? [...state.selectedMarkers].at(-1) : null;
            }
          } else {
            // Добавляем к выбору
            state.selectedMarkers.add(marker);
            marker.style.outline = '2px solid #e8a020';
            marker.style.outlineOffset = '3px';
            state.selectedMarker = marker;
          }
        } else {
          // Обычный клик — снимаем все, выбираем одну
          state.selectedMarkers.forEach(m => { m.style.outline = ''; });
          state.selectedMarkers.clear();
          state.selectedMarker = marker;
          state.selectedMarkers.add(marker);
          marker.style.outline = '2px solid #6ea8d6';
          marker.style.outlineOffset = '3px';
        }

        refreshMarkerControls();
        document.getElementById('ria-selected-section')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const count = state.selectedMarkers.size;
        setStatus(count > 1 ? `Выбрано точек: ${count}` : `Выбран: ${getMarkerLabel(marker)}`, 'info');
      });
    });
  }
  setInterval(attachMarkerListeners, 1500);

  // ─── EVENTS ──────────────────────────────────────────────
  function bindEvents() {
    document.getElementById('ria-panel-close').addEventListener('click', hidePanel);

    document.getElementById('ria-bubble').addEventListener('click', showPanel);
    document.getElementById('ria-btn-prev').addEventListener('click', () => navigate(-1));
    document.getElementById('ria-btn-next').addEventListener('click', () => navigate(+1));
    document.getElementById('ria-btn-go').addEventListener('click', () => {
      const url = document.getElementById('ria-url-input').value.trim();
      if (url) openUrl(url);
    });
    document.getElementById('ria-btn-show-all').addEventListener('click', toggleAllLabels);
    document.getElementById('ria-btn-show-hidden').addEventListener('click', showHiddenMarkers);

    // Статичные кнопки управления точкой
    document.querySelectorAll('#ria-pos-row .ria-pos-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.selectedMarker) return;
        setLabelPosition(state.selectedMarker, btn.dataset.pos);
      });
    });
    document.querySelectorAll('#ria-nudge-cross .ria-nudge-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.selectedMarker) return;
        nudgeMarker(state.selectedMarker, btn.dataset.nudge);
      });
    });
    document.getElementById('ria-step-inp').addEventListener('input', e => {
      state.nudgeStep = parseInt(e.target.value) || 5;
      const ctr = document.getElementById('ria-nudge-center');
      if (ctr) ctr.textContent = state.nudgeStep + 'px';
    });
    document.getElementById('ria-btn-force-show').addEventListener('click', () => {
      if (!state.selectedMarker) return;
      forceShowLabel(state.selectedMarker);
    });
    document.getElementById('ria-btn-toggle-label').addEventListener('click', () => {
      if (!state.selectedMarker) return;
      toggleLabel(state.selectedMarker);
    });
    document.getElementById('ria-btn-hide-marker').addEventListener('click', () => {
      if (!state.selectedMarker) return;
      hideMarker(state.selectedMarker);
    });
  }

  // ─── INIT ────────────────────────────────────────────────
  // ─── THEME ───────────────────────────────────────────────
  function applyTheme(theme) {
    const panel = document.getElementById('ria-map-panel');
    const btn = document.getElementById('ria-theme-toggle');
    if (theme === 'light') {
      panel.classList.add('light');
      if (btn) btn.textContent = '🌙';
    } else {
      panel.classList.remove('light');
      if (btn) btn.textContent = '☀️';
    }
    chrome.storage.local.set({ riaTheme: theme });
  }

  function toggleTheme() {
    const panel = document.getElementById('ria-map-panel');
    const isLight = panel.classList.contains('light');
    applyTheme(isLight ? 'dark' : 'light');
  }

  function init() {
    const panel = buildPanel();
    document.body.appendChild(panel);
    buildBubble();
    initDrag(panel);
    bindEvents();
    attachMarkerListeners();

    // Восстанавливаем тему
    chrome.storage.local.get('riaTheme', (data) => {
      if (data.riaTheme) applyTheme(data.riaTheme);
    });

    restoreScroll();
    setTimeout(() => setStatus('Готово ✓', 'ok'), 500);

    // Блокируем setView/panTo при зажатом Shift
    if (window.L && window.L.Map) {
      const _origSetView = window.L.Map.prototype.setView;
      const _origPanTo = window.L.Map.prototype.panTo;
      window.L.Map.prototype.setView = function(...args) {
        if (window._riaShiftActive) return this;
        return _origSetView.apply(this, args);
      };
      window.L.Map.prototype.panTo = function(...args) {
        if (window._riaShiftActive) return this;
        return _origPanTo.apply(this, args);
      };
    }
    document.addEventListener('keydown', e => { if (e.key === 'Shift') window._riaShiftActive = true; });
    document.addEventListener('keyup',   e => { if (e.key === 'Shift') window._riaShiftActive = false; });

    // Слушаем сообщения от popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === 'togglePanel') {
        const panel = document.getElementById('ria-map-panel');
        const bubble = document.getElementById('ria-bubble');
        if (!panel) { sendResponse({ status: 'not_found' }); return; }
        if (panel.classList.contains('hidden')) {
          panel.classList.remove('hidden');
          if (bubble) bubble.classList.remove('visible');
          sendResponse({ status: 'shown' });
        } else {
          panel.classList.add('hidden');
          if (bubble) bubble.classList.add('visible');
          sendResponse({ status: 'hidden' });
        }
      }
      return true;
    });
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', init)
    : init();
})();
