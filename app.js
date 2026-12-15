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

  /* ---------------- 状态 ---------------- */

  let currentMed = null;
  let currentScreen = 'home';
  let scanFrom = 'home';
  let cameraStream = null;
  let cameraEpoch = 0;
  let captureReady = false;
  let reading = false;
  let scanEpoch = 0;
  let ocrWorker = null;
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

  function leafletMarkup(med) {
    return `
      <div class="box3d" style="--pkg:${med.color}">
        <div class="box3d__inner">
          <div class="face face--front leaflet-face">
            <span class="leaflet-face__header">用药说明 · 演示</span>
            <strong>${med.name}</strong>
            <span class="leaflet-face__spec">${med.spec}</span>
            <p>${med.leaflet.usage}</p>
            <small>${med.timing} · 正面</small>
          </div>
          <div class="face face--back leaflet-face">
            <span class="leaflet-face__header">注意事项 · 演示</span>
            <ul>${med.warnings.map((warning) => `<li>${warning}</li>`).join('')}</ul>
            <small>请以正式说明书和医嘱为准 · 背面</small>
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
    wrap.innerHTML = leafletMarkup(med);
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
    $('#btn-flip').textContent = back ? '翻回正面 · 用法示例' : '翻到背面 · 注意事项';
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
    scan: '扫药盒',
    card: '立体说明卡',
    meds: '用药精灵',
    family: '用药精灵'
  };
  const BACK_TO = { scan: 'home', card: 'scan', meds: 'home', family: 'home' };

  function stopCamera() {
    cameraEpoch += 1;
    captureReady = false;
    if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
    const video = $('#scan-video');
    video.hidden = true;
    video.srcObject = null;
    updateScanControls();
  }

  function go(screen) {
    if (screen === currentScreen) return;
    stopSpeech();
    cancelReading();
    stopCamera();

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

  /* ---------------- 摄像头、相册与包装文字识别 ---------------- */

  function setStatus(selector, text) {
    const el = $(selector);
    if (el.textContent !== text) el.textContent = text;
  }

  function updateScanControls() {
    const button = $('#btn-scan');
    button.disabled = reading;
    button.textContent = reading ? '正在识别…' : captureReady ? '识别药盒' : '打开相机';
    $('#btn-scan-photo').disabled = reading;
    $('#scan-root').classList.toggle('is-scanning', reading);
  }

  function cancelReading() {
    scanEpoch += 1;
    reading = false;
    updateScanControls();
  }

  function prepareFrame(image, x, y, width, height) {
    if (width < 1 || height < 1) throw new Error('empty frame');
    const ratio = Math.min(1, 1680 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function captureBox() {
    const video = $('#scan-video');
    if (video.readyState < 2 || !video.videoWidth) {
      setStatus('#scan-status', '相机还没准备好，请稍后再点一次。');
      return;
    }
    // 预览用 object-fit: cover，换算回原始帧，只识别取景框内的文字。
    const view = video.getBoundingClientRect();
    const frame = $('.viewfinder').getBoundingClientRect();
    const zoom = Math.max(view.width / video.videoWidth, view.height / video.videoHeight);
    const left = view.left + (view.width - video.videoWidth * zoom) / 2;
    const top = view.top + (view.height - video.videoHeight * zoom) / 2;
    const x = Math.max(0, (frame.left - left) / zoom);
    const y = Math.max(0, (frame.top - top) / zoom);
    const w = Math.min(video.videoWidth - x, frame.width / zoom);
    const h = Math.min(video.videoHeight - y, frame.height / zoom);
    readBox(() => prepareFrame(video, x, y, w, h), '读取不到相机画面，请重试。');
  }

  function matchBox(text) {
    const compact = text.normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/[×✕*]/g, 'x');
    const names = compact.replace(/[-–—]/g, '');
    const named = MEDS.filter((med) => names.includes(med.name) ||
      names.includes(med.nameEn.toLowerCase().replace(/[\s-]/g, '')));
    if (named.length !== 1) return null;
    // 边界防止 15mg、0.15g 等相似规格匹配库里的较短数字。
    const spec = named[0].spec.toLowerCase().replace(/\s+/g, '').replace('×', 'x')
      .replace('.', '\\.').replace(/片$/, '');
    return new RegExp(`(^|[^0-9.])${spec}(?![0-9.])`).test(compact) ? named[0] : null;
  }

  function getOCR() {
    if (!ocrWorker) {
      const root = new URL('./vendor/ocr/', document.baseURI);
      ocrWorker = window.Tesseract.createWorker(['chi_sim', 'eng'], 1, {
        workerPath: new URL('worker.min.js', root).href,
        workerBlobURL: false,
        corePath: root.href,
        langPath: root.href
      }).then(async (worker) => {
        await worker.setParameters({ tessedit_pageseg_mode: '11' });
        return worker;
      });
    }
    return ocrWorker;
  }

  async function readBox(loadFrame, frameError) {
    if (reading || currentScreen !== 'scan') return;
    const epoch = ++scanEpoch;
    reading = true;
    updateScanControls();
    setStatus('#scan-status', '正在读取药盒文字，首次识别可能稍慢。');
    let workerJob;
    let timer;
    try {
      const canvas = await loadFrame();
      if (epoch !== scanEpoch) return;
      workerJob = getOCR();
      const result = await Promise.race([
        workerJob.then((worker) => worker.recognize(canvas)),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('OCR timeout')), 30000); })
      ]);
      if (epoch !== scanEpoch) return;
      const med = matchBox(result.data.text);
      if (med) {
        currentMed = med;
        renderCard(med);
        go('card');
      } else {
        setStatus('#scan-status', '未能匹配药盒。请让药名和规格清楚地出现在框内，或试试演示药盒。');
      }
    } catch {
      if (workerJob && workerJob === ocrWorker) {
        ocrWorker = null;
        workerJob.then((worker) => worker.terminate()).catch(() => {});
      }
      if (epoch === scanEpoch) setStatus('#scan-status', workerJob || !window.Tesseract
        ? '识别暂时不可用，请刷新后重试。'
        : frameError);
    } finally {
      clearTimeout(timer);
      if (epoch === scanEpoch) cancelReading();
    }
  }

  async function startCamera() {
    stopCamera();
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus('#scan-status', '请用 HTTPS 页面打开相机，或从相册选药盒。');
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
        if (!reading) setStatus('#scan-status', '相机已断开，请重新打开或从相册选药盒。');
      }));
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      if (epoch !== cameraEpoch) return;
      captureReady = true;
      updateScanControls();
      setStatus('#scan-status', '让药名和规格填满框内，拿稳后点「识别药盒」。');
    } catch (error) {
      if (epoch !== cameraEpoch) return;
      stopCamera();
      setStatus('#scan-status', error.name === 'NotAllowedError'
        ? '相机权限未开启。可在浏览器设置允许，或从相册选药盒。'
        : '相机暂时打不开，请重试或从相册选药盒。');
    }
  }

  function openScanner() {
    if (currentScreen === 'home' || currentScreen === 'meds') scanFrom = currentScreen;
    go('scan');
    startCamera();
  }

  function scanPhoto(file) {
    if (!file || reading || currentScreen !== 'scan') return;
    stopCamera();
    readBox(async () => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      try {
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
          image.src = url;
        });
        return prepareFrame(image, 0, 0, image.naturalWidth, image.naturalHeight);
      } finally {
        URL.revokeObjectURL(url);
      }
    }, '打不开这张照片，请试试 JPG 或 PNG 图片。');
  }

  /* ---------------- 事件绑定 ---------------- */

  function bindEvents() {
    $('#btn-scan-home').addEventListener('click', openScanner);
    $('#btn-meds').addEventListener('click', () => go('meds'));
    $('#btn-family').addEventListener('click', () => go('family'));

    $('#btn-back').addEventListener('click', () => {
      const to = $('#btn-back').dataset.to || 'home';
      go(to);
      if (to === 'scan') setStatus('#scan-status', '请打开相机，或从相册选择药盒照片。');
    });

    $('#btn-scan').addEventListener('click', () => captureReady ? captureBox() : startCamera());
    $('#btn-scan-photo').addEventListener('click', () => {
      stopCamera();
      setStatus('#scan-status', '请选一张药名和规格都能看清的药盒照片。');
      $('#scan-photo').click();
    });
    $('#scan-photo').addEventListener('change', (event) => {
      scanPhoto(event.target.files[0]);
      event.target.value = '';
    });
    $('#btn-scan-again').addEventListener('click', openScanner);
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
        cancelReading();
        stopCamera();
        if (currentScreen === 'scan') setStatus('#scan-status', '相机已暂停，点「打开相机」继续。');
      }
    });
    window.addEventListener('pagehide', () => {
      cancelReading();
      stopCamera();
    });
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
