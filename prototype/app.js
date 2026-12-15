/* 用药精灵 · 小安 P0 原型逻辑 */

(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------------- 演示数据 ---------------- */

  const MEDS = [
    {
      id: 'amlodipine',
      name: '苯磺酸氨氯地平片',
      nameEn: 'AMLODIPINE BESYLATE TABLETS',
      brand: '安心制药',
      color: '#1F6F6A',
      type: '降压药',
      spec: '5mg × 28片',
      dose: 1,
      unit: '片',
      freq: 1,
      timing: '早上饭后',
      max: '一天最多 2 片',
      approval: '演示编号 01',
      warnings: [
        '吃药的时候，别喝柚子汁。',
        '如果脚踝肿了，告诉家里人。',
        '放在阴凉干燥的地方，别放冰箱。'
      ],
      leaflet: {
        usage: '口服。一次 1 片，一日 1 次。',
        adverse: '偶见头晕、乏力、脚踝水肿。',
        storage: '遮光，密封，阴凉干燥处保存。'
      }
    },
    {
      id: 'metformin',
      name: '盐酸二甲双胍缓释片',
      nameEn: 'METFORMIN HYDROCHLORIDE SUSTAINED-RELEASE TABLETS',
      brand: '恒健药业',
      color: '#245D6B',
      type: '降糖药',
      spec: '0.5g × 48片',
      dose: 1,
      unit: '片',
      freq: 1,
      timing: '晚饭后',
      max: '一天最多 2 片',
      approval: '演示编号 02',
      warnings: [
        '整片吞下，别掰开或嚼碎。',
        '肚子不舒服的时候，告诉家里人。',
        '吃药期间，别空着肚子喝酒。'
      ],
      leaflet: {
        usage: '口服。一次 1 片，一日 1 次，晚餐时服用。',
        adverse: '偶见恶心、腹泻、食欲减退。',
        storage: '密封，在干燥处保存。'
      }
    },
    {
      id: 'aspirin',
      name: '阿司匹林肠溶片',
      nameEn: 'ASPIRIN ENTERIC-COATED TABLETS',
      brand: '华康制药',
      color: '#7A2E2A',
      type: '抗血小板',
      spec: '100mg × 30片',
      dose: 1,
      unit: '片',
      freq: 1,
      timing: '早饭后',
      max: '一天最多 1 片',
      approval: '演示编号 03',
      warnings: [
        '整片吞下，别嚼碎。',
        '大便发黑，要马上告诉家里人。',
        '做手术或拔牙前，先告诉医生。'
      ],
      leaflet: {
        usage: '口服。一次 1 片，一日 1 次。',
        adverse: '偶见胃部不适、牙龈出血。',
        storage: '遮光，密封，在干燥处保存。'
      }
    }
  ];

  const BARCODE_BARS = [
    [0, 3], [4, 1], [6, 2], [9, 1], [11, 3], [15, 1], [17, 2], [20, 1], [22, 1], [24, 3],
    [28, 1], [30, 2], [33, 1], [35, 3], [39, 1], [41, 1], [43, 2], [46, 1], [48, 3], [52, 1],
    [54, 2], [57, 1], [59, 1], [61, 3], [65, 1], [67, 2], [70, 2], [73, 1], [75, 3], [79, 1],
    [81, 1], [83, 2], [86, 1], [88, 3], [92, 1], [94, 1], [96, 2], [99, 1], [101, 3], [105, 1],
    [107, 2], [110, 1], [112, 1], [114, 3], [118, 1]
  ].map(([x, w]) => `<rect x="${x}" y="0" width="${w}" height="24"/>`).join('');

  const QR_MEDS = new Map(MEDS.map((med) => [`yaojingling:demo:v1:${med.id}`, med]));

  /* ---------------- 状态 ---------------- */

  let currentMed = null;
  let currentScreen = 'home';
  let scanFrom = 'home';
  let cameraStream = null;
  let cameraEpoch = 0;
  let cameraTimer;
  let photoEpoch = 0;
  let markerAt = 0;
  let guideStep = -1;
  let reminderOpen = false;
  let reminderTimer = null;
  let toastTimer = null;
  let seqToken = 0;
  let safetyTimer = null;
  let boxRotX = -10;
  let boxRotY = -24;

  const synth = window.speechSynthesis || null;

  /* ---------------- 小安注入 ---------------- */

  const tpl = $('#tpl-xiaoan');
  $$('[data-xiaoan]').forEach((el) => {
    el.appendChild(tpl.content.cloneNode(true));
  });

  function charState(el, cls, ms) {
    if (!el) return;
    el.classList.add(cls);
    if (ms) setTimeout(() => el.classList.remove(cls), ms);
  }

  function setTalking(on) {
    $$('.xiaoan').forEach((el) => el.classList.toggle('is-talking', on));
  }

  /* ---------------- 通用工具 ---------------- */

  function cnNum(n) {
    return { 1: '一', 2: '两', 3: '三', 4: '四' }[n] || String(n);
  }

  function toast(text, ms = 2200) {
    const el = $('#toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  function vibrate(ms) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (e) { /* 忽略 */ }
    }
  }

  function getVoice() {
    if (!synth) return null;
    const voices = synth.getVoices().filter((v) => /^zh/i.test(v.lang));
    if (!voices.length) return null;
    const prefer = ['Tingting', '婷婷', 'Meijia', '美佳', 'Xiaoxiao', '晓晓', 'Sinji', '善怡', '普通话'];
    for (const name of prefer) {
      const hit = voices.find((v) => v.name.indexOf(name) >= 0);
      if (hit) return hit;
    }
    return voices.find((v) => /zh[-_]CN/i.test(v.lang)) || voices[0];
  }

  if (synth && typeof synth.onvoiceschanged !== 'undefined') {
    synth.onvoiceschanged = () => { /* 预热音色列表 */ };
  }

  const estimate = (text) => text.length * 250 + 380;

  function clearHighlights() {
    $$('.is-speaking').forEach((el) => el.classList.remove('is-speaking'));
    setTalking(false);
  }

  function stopSpeech() {
    seqToken += 1;
    clearTimeout(safetyTimer);
    if (synth) {
      try { synth.cancel(); } catch (e) { /* 忽略 */ }
    }
    clearHighlights();
    return seqToken;
  }

  function playSequence(items) {
    const token = stopSpeech();
    let index = 0;

    const next = () => {
      if (token !== seqToken) return;
      $$('.is-speaking').forEach((el) => el.classList.remove('is-speaking'));
      if (index >= items.length) {
        setTalking(false);
        return;
      }
      const item = items[index];
      index += 1;
      if (item.el) item.el.classList.add('is-speaking');
      setTalking(true);

      if (!synth) {
        clearTimeout(safetyTimer);
        safetyTimer = setTimeout(next, estimate(item.text));
        return;
      }

      const utter = new SpeechSynthesisUtterance(item.text);
      utter.lang = 'zh-CN';
      utter.rate = 0.85;
      utter.pitch = 0.95;
      const voice = getVoice();
      if (voice) utter.voice = voice;

      let done = false;
      const advance = () => {
        if (done || token !== seqToken) return;
        done = true;
        clearTimeout(safetyTimer);
        next();
      };
      utter.onend = advance;
      utter.onerror = () => {
        if (done || token !== seqToken) return;
        clearTimeout(safetyTimer);
        safetyTimer = setTimeout(advance, estimate(item.text));
      };

      try {
        synth.speak(utter);
      } catch (e) {
        advance();
        return;
      }

      clearTimeout(safetyTimer);
      safetyTimer = setTimeout(() => {
        if (done || token !== seqToken) return;
        done = true;
        next();
      }, estimate(item.text) + 900);
    };

    next();
  }

  function speakOne(text, token, rate = 0.85) {
    setTalking(true);
    clearTimeout(safetyTimer);
    safetyTimer = setTimeout(() => {
      if (token === seqToken) setTalking(false);
    }, estimate(text) + 2600);
    if (!synth) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = rate;
    utter.pitch = 0.95;
    const voice = getVoice();
    if (voice) utter.voice = voice;
    utter.onend = () => {
      if (token !== seqToken) return;
      clearTimeout(safetyTimer);
      setTalking(false);
    };
    utter.onerror = utter.onend;
    try { synth.speak(utter); } catch (e) { /* 忽略 */ }
  }

  function chime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = chime.ctx || (chime.ctx = new Ctx());
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      [523.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = now + i * 0.03;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.13, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.2);
      });
    } catch (e) { /* 忽略 */ }
  }

  /* ---------------- 药盒渲染 ---------------- */

  function boxMarkup(med) {
    const leaflet = med.leaflet;
    return `
      <div class="box3d" style="--pkg:${med.color}">
        <div class="box3d__inner">
          <div class="face face--front">
            <div class="pkg" style="--pkg:${med.color}">
              <div class="pkg__bar">
                <span class="pkg__brand">${med.brand}</span>
                <span class="pkg__rx">Rx</span>
              </div>
              <div class="pkg__body">
                <div class="pkg__name">${med.name}</div>
                <div class="pkg__name-en">${med.nameEn}</div>
                <div class="pkg__spec">${med.spec}</div>
                <div class="pkg__strip">${'<i></i>'.repeat(7)}</div>
              </div>
              <div class="pkg__foot">
                <span>${med.approval}</span>
                <span class="pkg__tag">${med.type}</span>
              </div>
            </div>
          </div>
          <div class="face face--back">
            <div class="pkg pkg--back" style="--pkg:${med.color}">
              <div class="pkg__backbar"><span>说明书摘要</span><span>${med.spec}</span></div>
              <div class="pkg__leaflet">
                <p><b>【用法用量】</b>${leaflet.usage}</p>
                <p><b>【不良反应】</b>${leaflet.adverse}</p>
                <p><b>【贮藏】</b>${leaflet.storage}</p>
                <p><b>【生产企业】</b>${med.brand}</p>
              </div>
              <div class="pkg__barcode">
                <svg class="pkg__bars" viewBox="0 0 120 24" preserveAspectRatio="none">${BARCODE_BARS}</svg>
                <span>${med.approval}</span>
              </div>
            </div>
          </div>
          <div class="face face--side face--right"></div>
          <div class="face face--side face--left"></div>
          <div class="face face--cap face--top"></div>
          <div class="face face--cap face--bottom"></div>
        </div>
      </div>`;
  }

  function applyBoxTransform() {
    const box = $('#box-wrap .box3d');
    if (box) box.style.transform = `rotateX(${boxRotX}deg) rotateY(${boxRotY}deg)`;
  }

  function renderCard(med) {
    $('#card-name').textContent = med.name;
    $('#card-spec').textContent = `${med.spec} · ${med.type}`;
    $('#dose-once').textContent = med.dose;
    $('#dose-freq').textContent = med.freq;
    $('#dose-time').textContent = med.timing;
    $('#dose-max').textContent = med.max;

    $('#notes').innerHTML = med.warnings
      .map((text, i) => `<div class="note-row" data-note="${i}"><span class="note-dot"></span><span>${text}</span></div>`)
      .join('');

    const wrap = $('#box-wrap');
    wrap.innerHTML = boxMarkup(med);
    boxRotX = -10;
    boxRotY = -24;
    applyBoxTransform();

    setBoxFace(false);
    guideStep = -1;
    $('#guide').hidden = true;
    $('#btn-guide').textContent = '逐步看说明';
  }

  function setBoxFace(back) {
    const inner = $('#box-wrap .box3d__inner');
    if (!inner) return;
    inner.classList.toggle('is-flipped', back);
    $('#btn-flip').setAttribute('aria-pressed', String(back));
    $('#btn-flip').textContent = back ? '翻回药盒正面' : '翻看药盒背面';
  }

  function flipBox() {
    setBoxFace(!$('#box-wrap .box3d__inner')?.classList.contains('is-flipped'));
  }

  /* ---------------- 卡片 3D 交互 ---------------- */

  function setupStage() {
    const stage = $('.stage');
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;
    let startTime = 0;

    stage.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || !$('.box3d', stage)) return;
      stage.setPointerCapture(e.pointerId);
      dragging = true;
      moved = false;
      startTime = Date.now();
      startX = e.clientX;
      startY = e.clientY;
      baseX = boxRotX;
      baseY = boxRotY;
      const box = $('.box3d', stage);
      if (box) box.classList.add('is-dragging');
    });

    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 6) moved = true;
      boxRotY = Math.max(-38, Math.min(38, baseY + dx * 0.28));
      boxRotX = Math.max(-20, Math.min(20, baseX - dy * 0.16));
      applyBoxTransform();
    });

    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      const box = $('.box3d', stage);
      if (box) box.classList.remove('is-dragging');
      if (e.type === 'pointerup' && !moved && Date.now() - startTime < 500) flipBox();
    };

    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }

  /* ---------------- 页面切换 ---------------- */

  const TITLES = {
    home: '用药精灵',
    scan: '扫二维码',
    card: '用药说明',
    meds: '用药精灵',
    family: '用药精灵'
  };
  const BACK_TO = { scan: 'home', card: 'scan', meds: 'home', family: 'home' };

  function stopCamera() {
    cameraEpoch += 1;
    clearTimeout(cameraTimer);
    if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
    const video = $('#scan-video');
    video.hidden = true;
    video.srcObject = null;
    if (video.parentNode !== $('#scan-feed')) $('#scan-feed').appendChild(video);
    $('.stage').classList.remove('is-ar', 'has-marker');
    $('#scan-root').classList.remove('is-scanning');
    $('#btn-scan').disabled = false;
    $('#btn-scan').hidden = false;
    $('#btn-ar').hidden = true;
    setStatus('#stage-hint', '3D 模式 · 可拖动药盒');
    markerAt = 0;
  }

  function go(screen, keepCamera = false) {
    if (screen === currentScreen) return;
    stopSpeech();
    photoEpoch += 1;
    if (!keepCamera) stopCamera();

    $$('.screen').forEach((el) => el.classList.toggle('is-active', el.dataset.screen === screen));
    currentScreen = screen;

    $('#appbar-title').textContent = TITLES[screen] || '用药精灵';
    const back = $('#btn-back');
    if (BACK_TO[screen]) {
      back.hidden = false;
      back.dataset.to = screen === 'scan' ? scanFrom : BACK_TO[screen];
    } else {
      back.hidden = true;
    }

    if (screen === 'card') {
      const page = $('.cardpage');
      page.style.animation = 'none';
      void page.offsetHeight;
      page.style.animation = '';
      $('#card-name').focus({ preventScroll: true });
    }

    const active = $(`.screen[data-screen="${screen}"]`);
    if (active) active.scrollTop = 0;
  }

  /* ---------------- 卡片播报 ---------------- */

  function playCardInfo(med) {
    const header = $('#card-page .cardpage__head');
    const dose = $('#dose-card');
    const rows = $$('#notes .note-row');
    const spoken = [
      { text: `以下是演示资料，请勿据此用药。演示药盒：${med.name}。`, el: header },
      { text: `一次${cnNum(med.dose)}${med.unit}，一天${cnNum(med.freq)}次，${med.timing}吃。`, el: dose }
    ];
    med.warnings.forEach((text, i) => {
      spoken.push({ text, el: rows[i] || null });
    });
    playSequence(spoken);
  }

  function nextGuide() {
    const med = currentMed;
    const steps = [
      ['核对药名和规格', `${med.name} · ${med.spec}`],
      ['查看用法示例', `${med.leaflet.usage} 服用时间示例：${med.timing}。`],
      ['查看注意事项', med.warnings.join('')]
    ];
    guideStep = (guideStep + 1) % steps.length;
    const [title, text] = steps[guideStep];
    setBoxFace(guideStep > 0);
    $('#guide').hidden = false;
    $('#guide-title').textContent = `${guideStep + 1} / ${steps.length} · ${title}`;
    $('#guide-text').textContent = text;
    $('#btn-guide').textContent = guideStep === steps.length - 1 ? '从头看说明' : '下一步';
  }

  /* ---------------- 轻提醒 ---------------- */

  function startReminder() {
    stopSpeech();
    reminderOpen = true;
    const overlay = $('#reminder');
    overlay.hidden = false;
    document.body.classList.add('is-reminding');

    $('#reminder-text').innerHTML = '该吃降压药了，<br>一片，温水送服。';
    $('#reminder-note').textContent = '演示版节奏已压缩';

    chime();
    vibrate(80);

    const token = seqToken;
    setTimeout(() => {
      if (reminderOpen) speakOne('该吃降压药了，一片，温水送服。', token);
    }, 520);

    clearTimeout(reminderTimer);
    reminderTimer = setTimeout(() => {
      if (!reminderOpen) return;
      $('#reminder-text').innerHTML = '我再说一遍，<br>一片，温水送服。';
      $('#reminder-note').textContent = '已经轻轻告诉家里人了（演示）';
      const token = seqToken;
      speakOne('我再说一遍，一片，温水送服。', token, 0.82);
    }, 8000);
  }

  function closeReminder(reason) {
    reminderOpen = false;
    clearTimeout(reminderTimer);
    document.body.classList.remove('is-reminding');
    $('#reminder').hidden = true;
    stopSpeech();

    const char = $('#reminder-xiaoan');
    if (reason === 'took') {
      toast('记好了。早上七点，我轻轻提醒您。');
      charState(char, 'is-happy', 900);
    } else {
      toast('好，我十分钟后再问一次。');
    }
  }

  /* ---------------- 摄像头、相册与二维码标记 ---------------- */

  const scanCanvas = document.createElement('canvas');
  const scanContext = scanCanvas.getContext('2d', { willReadFrequently: true });

  function setStatus(selector, text) {
    const el = $(selector);
    if (el.textContent !== text) el.textContent = text;
  }

  function readQR(image, width, height, limit, inversionAttempts) {
    const ratio = Math.min(1, limit / Math.max(width, height));
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (scanCanvas.width !== w) scanCanvas.width = w;
    if (scanCanvas.height !== h) scanCanvas.height = h;
    scanContext.drawImage(image, 0, 0, w, h);
    return window.jsQR(scanContext.getImageData(0, 0, w, h).data, w, h, { inversionAttempts });
  }

  // 扫码画面填满取景框，AR 画面完整显示视频。坐标投影与各自的显示方式一致。
  function projectMarker(location, viewport, fit = 'cover') {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    const fitScale = fit === 'contain' ? Math.min : Math.max;
    const zoom = fitScale(width / scanCanvas.width, height / scanCanvas.height);
    const left = (width - scanCanvas.width * zoom) / 2;
    const top = (height - scanCanvas.height * zoom) / 2;
    const a = location.topLeftCorner;
    const b = location.topRightCorner;
    const c = location.bottomRightCorner;
    const d = location.bottomLeftCorner;
    // 上下边与转过 90° 的左右边都参与估算，减轻单边角点抖动。
    const edgeX = (b.x - a.x + c.x - d.x + d.y - a.y + c.y - b.y) / 4;
    const edgeY = (b.y - a.y + c.y - d.y - (d.x - a.x) - (c.x - b.x)) / 4;
    return {
      x: (a.x + b.x + c.x + d.x) * zoom / 4 + left,
      y: (a.y + b.y + c.y + d.y) * zoom / 4 + top,
      size: Math.hypot(edgeX, edgeY) * zoom,
      angle: Math.atan2(edgeY, edgeX)
    };
  }

  function updateMarker(location) {
    const stage = $('.stage');
    const point = projectMarker(location, stage, 'contain');
    if (point.x < 0 || point.x > stage.clientWidth || point.y < 0 || point.y > stage.clientHeight) return;
    const wrap = $('#box-wrap');
    wrap.style.setProperty('--marker-x', `${point.x}px`);
    wrap.style.setProperty('--marker-y', `${point.y}px`);
    wrap.style.setProperty('--marker-scale', String(Math.min(1.05, Math.max(.28, point.size / 145))));
    wrap.style.setProperty('--marker-angle', `${point.angle}rad`);
    stage.classList.add('has-marker');
    markerAt = performance.now();
    setStatus('#stage-hint', 'AR 模式 · 药盒跟随二维码');
  }

  function showResult(med, marker) {
    currentMed = med;
    renderCard(med);
    const live = Boolean(marker && cameraStream);
    go('card', live);
    if (!live) return;
    const epoch = cameraEpoch;
    const video = $('#scan-video');
    $('#ar-feed').appendChild(video);
    video.play().catch(() => {
      if (epoch === cameraEpoch) stopCamera();
    });
    $('.stage').classList.add('is-ar');
    $('#btn-ar').hidden = false;
    updateMarker(marker);
  }

  function scanCamera(epoch) {
    if (epoch !== cameraEpoch || !cameraStream) return;
    const video = $('#scan-video');
    let hit;
    try {
      if (video.readyState >= 2 && video.videoWidth) {
        hit = readQR(video, video.videoWidth, video.videoHeight, 800, 'dontInvert');
      }
    } catch {
      stopCamera();
      setStatus('#scan-status', '相机画面读不到，请重试或从相册扫码。');
      return;
    }
    if (currentScreen === 'scan' && hit) {
      const feed = $('#scan-feed');
      const frame = $('.viewfinder').getBoundingClientRect();
      const view = feed.getBoundingClientRect();
      const point = projectMarker(hit.location, feed);
      if (point.x + view.left >= frame.left && point.x + view.left <= frame.right &&
          point.y + view.top >= frame.top && point.y + view.top <= frame.bottom) {
        const med = QR_MEDS.get(hit.data);
        if (med) showResult(med, hit.location);
        else setStatus('#scan-status', '这个二维码没有收录。请换一个药盒码，或试试演示二维码。');
      }
    } else if (currentScreen === 'card') {
      if (hit && QR_MEDS.get(hit.data) === currentMed) updateMarker(hit.location);
      if (performance.now() - markerAt > 600) {
        $('.stage').classList.remove('has-marker');
        setStatus('#stage-hint', '二维码已移出画面，仍可阅读说明。移回二维码可继续 AR 演示。');
      }
    }
    if (epoch === cameraEpoch) cameraTimer = setTimeout(() => scanCamera(epoch), 100);
  }

  async function startCamera() {
    photoEpoch += 1;
    stopCamera();
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus('#scan-status', '请用 HTTPS 页面打开相机，或从相册扫码。');
      return;
    }
    const epoch = cameraEpoch;
    const video = $('#scan-video');
    $('#btn-scan').disabled = true;
    setStatus('#scan-status', '正在打开相机，请允许浏览器使用相机。');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      if (epoch !== cameraEpoch) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStream = stream;
      stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        if (epoch !== cameraEpoch) return;
        stopCamera();
        setStatus('#scan-status', '相机已断开，请重新打开或从相册扫码。');
      }));
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      if (epoch !== cameraEpoch) return;
      $('#scan-root').classList.add('is-scanning');
      $('#btn-scan').hidden = true;
      setStatus('#scan-status', '正在识别，请对准二维码并稍停一下。');
      scanCamera(epoch);
    } catch (error) {
      if (epoch !== cameraEpoch) return;
      stopCamera();
      setStatus('#scan-status', error.name === 'NotAllowedError'
        ? '相机权限未开启。可在浏览器设置允许，或从相册扫码。'
        : '相机暂时打不开，请重试或从相册扫码。');
    }
  }

  function openScanner() {
    if (currentScreen === 'home' || currentScreen === 'meds') scanFrom = currentScreen;
    go('scan');
    startCamera();
  }

  async function scanPhoto(file) {
    if (!file || currentScreen !== 'scan') return;
    stopCamera();
    const epoch = ++photoEpoch;
    const url = URL.createObjectURL(file);
    const image = new Image();
    setStatus('#scan-status', '正在识别照片里的二维码。');
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
      if (epoch !== photoEpoch) return;
      const hit = readQR(image, image.naturalWidth, image.naturalHeight, 1600, 'attemptBoth');
      const med = hit && QR_MEDS.get(hit.data);
      if (med) showResult(med);
      else setStatus('#scan-status', hit
        ? '这个二维码没有收录，请换一张图片。'
        : '没有读到二维码，请选择清楚、完整的二维码照片。');
    } catch {
      if (epoch === photoEpoch) setStatus('#scan-status', '打不开这张照片，请试试 JPG 或 PNG 图片。');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* ---------------- 事件绑定 ---------------- */

  function bindEvents() {
    $('#btn-scan-home').addEventListener('click', openScanner);
    $('#btn-meds').addEventListener('click', () => go('meds'));
    $('#btn-family').addEventListener('click', () => go('family'));

    $('#btn-back').addEventListener('click', () => {
      const to = $('#btn-back').dataset.to || 'home';
      go(to);
      if (to === 'scan') setStatus('#scan-status', '点「打开相机」继续扫码，或从相册扫码。');
    });

    $('#btn-scan').addEventListener('click', startCamera);
    $('#btn-scan-photo').addEventListener('click', () => {
      photoEpoch += 1;
      stopCamera();
      setStatus('#scan-status', '请选择一张二维码照片。');
      $('#scan-photo').click();
    });
    $('#scan-photo').addEventListener('change', (event) => {
      scanPhoto(event.target.files[0]);
      event.target.value = '';
    });
    $('#btn-scan-again').addEventListener('click', openScanner);
    $('#btn-ar').addEventListener('click', () => {
      stopCamera();
      $('#btn-flip').focus();
    });
    $('#btn-flip').addEventListener('click', flipBox);
    $('#btn-replay').addEventListener('click', () => playCardInfo(currentMed));
    $('#btn-guide').addEventListener('click', nextGuide);

    $('#btn-demo-reminder').addEventListener('click', startReminder);
    $('#btn-scan-confirm').addEventListener('click', openScanner);
    $('#btn-took').addEventListener('click', () => closeReminder('took'));
    $('#btn-later').addEventListener('click', () => closeReminder('later'));

    $('#btn-call').addEventListener('click', () => {
      toast('正在接通女儿……（演示）');
    });

    $('.xiaoan--hero').addEventListener('click', () => {
      const char = $('.xiaoan--hero');
      charState(char, 'is-nod', 900);
      const token = seqToken;
      speakOne('我在这儿。把药盒给我看看。', token);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopSpeech();
        stopCamera();
        if (currentScreen === 'scan') setStatus('#scan-status', '相机已暂停，点「打开相机」继续。');
      }
    });
    window.addEventListener('pagehide', stopCamera);
  }

  /* ---------------- 初始化 ---------------- */

  function init() {
    const now = new Date();
    const week = '日一二三四五六'[now.getDay()];
    $('#today-label').textContent = `${now.getMonth() + 1}月${now.getDate()}日 星期${week}`;

    setupStage();
    bindEvents();
  }

  init();
})();
