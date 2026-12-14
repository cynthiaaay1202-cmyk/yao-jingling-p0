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
      color: '#2E4A3D',
      type: '降压药',
      spec: '5mg × 28片',
      dose: 1,
      unit: '片',
      freq: 1,
      timing: '早上饭后',
      max: '一天最多 2 片',
      approval: '国药准字 H20051234',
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
      color: '#23405C',
      type: '降糖药',
      spec: '0.5g × 48片',
      dose: 1,
      unit: '片',
      freq: 1,
      timing: '晚饭后',
      max: '一天最多 2 片',
      approval: '国药准字 H20103356',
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
      approval: '国药准字 H11022314',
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

  const TIME_LABEL = { '6:30': '六点半', '7:00': '七点', '7:30': '七点半' };

  /* ---------------- 状态 ---------------- */

  let currentIndex = 0;
  let currentScreen = 'home';
  let selectedTime = '7:00';
  let cameraStream = null;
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
                <span>${med.approval.replace(/\D/g, '')}</span>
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
    $('#source').textContent = `信息来自国家药监局说明书 · ${med.approval} · 更新于 2026-11 · 演示数据，以说明书和医嘱为准`;

    $('#notes').innerHTML = med.warnings
      .map((text, i) => `<div class="note-row" data-note="${i}"><span class="note-dot"></span><span>${text}</span></div>`)
      .join('');

    const wrap = $('#box-wrap');
    wrap.innerHTML = boxMarkup(med);
    boxRotX = -10;
    boxRotY = -24;
    applyBoxTransform();

    const hint = $('#stage-hint');
    if (hint) hint.textContent = '点药盒可以翻过来';

    const save = $('#btn-save');
    save.disabled = false;
    save.classList.remove('is-saved');
    save.textContent = '记下来';
  }

  function renderScanBox(med) {
    $('#scan-box-wrap').innerHTML = boxMarkup(med);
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

    const flip = () => {
      const inner = $('.box3d__inner', stage);
      if (!inner) return;
      inner.classList.toggle('is-flipped');
      const hint = $('#stage-hint');
      if (hint) {
        hint.textContent = inner.classList.contains('is-flipped')
          ? '背面是说明书摘要，再点一下翻回来'
          : '点药盒可以翻过来';
      }
    };

    stage.addEventListener('pointerdown', (e) => {
      if (!$('.box3d', stage)) return;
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

    const end = () => {
      if (!dragging) return;
      dragging = false;
      const box = $('.box3d', stage);
      if (box) box.classList.remove('is-dragging');
      if (!moved && Date.now() - startTime < 500) flip();
    };

    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }

  /* ---------------- 页面切换 ---------------- */

  const TITLES = {
    home: '用药精灵',
    scan: '扫药盒',
    card: '用药说明',
    meds: '用药精灵',
    family: '用药精灵'
  };
  const BACK_TO = { scan: 'home', card: 'scan', meds: 'home', family: 'home' };

  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    const video = $('#scan-video');
    video.hidden = true;
    video.srcObject = null;
    $('#scan-bg').hidden = false;
    $('#scan-box-wrap').hidden = false;
    const btn = $('#btn-camera');
    if (btn) btn.hidden = !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext);
  }

  function go(screen) {
    if (screen === currentScreen) return;
    stopSpeech();
    if (screen !== 'scan') stopCamera();

    $$('.screen').forEach((el) => el.classList.toggle('is-active', el.dataset.screen === screen));
    currentScreen = screen;

    $('#appbar-title').textContent = TITLES[screen] || '用药精灵';
    const back = $('#btn-back');
    if (BACK_TO[screen]) {
      back.hidden = false;
      back.dataset.to = BACK_TO[screen];
    } else {
      back.hidden = true;
    }

    if (screen === 'card') {
      const page = $('.cardpage');
      page.style.animation = 'none';
      void page.offsetHeight;
      page.style.animation = '';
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
      { text: `这是${med.type}，${med.name}。`, el: header },
      { text: `一次${cnNum(med.dose)}${med.unit}，一天${cnNum(med.freq)}次，${med.timing}吃。`, el: dose }
    ];
    med.warnings.forEach((text, i) => {
      spoken.push({ text, el: rows[i] || null });
    });
    playSequence(spoken);
  }

  function speakWhen(med) {
    const dose = $('#dose-card');
    playSequence([
      { text: `一次${cnNum(med.dose)}${med.unit}，${med.timing}吃。`, el: dose }
    ]);
  }

  /* ---------------- 扫描流程 ---------------- */

  function startScan() {
    const root = $('#scan-root');
    if (root.classList.contains('is-scanning')) return;

    stopSpeech();

    const med = MEDS[currentIndex];
    const scanChar = $('#scan-xiaoan');

    $('#scan-ask').textContent = '别动，我看一下';
    root.classList.add('is-scanning');
    if (scanChar) scanChar.classList.add('is-scanning');
    charState(scanChar, 'is-scanning', 1800);

    // 用一句回应同时完成语音解锁与反馈
    const token = seqToken;
    speakOne('好，我看一下。', token);

    setTimeout(() => {
      root.classList.remove('is-scanning');
      if (scanChar) scanChar.classList.remove('is-scanning');
      $('#scan-ask').textContent = '把药盒放进框里，正面朝上';

      renderCard(med);
      go('card');
      charState(scanChar, 'is-happy', 800);
      setTimeout(() => playCardInfo(med), 650);
    }, 1850);
  }

  /* ---------------- 保存确认 ---------------- */

  function openSheet() {
    const sheet = $('#sheet');
    sheet.hidden = false;
    updateSheetLabel();
    stopSpeech();
    const token = seqToken;
    setTimeout(() => {
      if (!sheet.hidden) speakOne(`要记成每天早上${TIME_LABEL[selectedTime]}吗？`, token);
    }, 420);
  }

  function closeSheet() {
    $('#sheet').hidden = true;
    stopSpeech();
  }

  function updateSheetLabel() {
    $('.sheet__q').textContent = `要记成每天早上${TIME_LABEL[selectedTime]}吗？`;
    $('#btn-confirm-yes').textContent = `对，就${TIME_LABEL[selectedTime]}`;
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

  /* ---------------- 摄像头 ---------------- */

  function setupCamera() {
    const btn = $('#btn-camera');
    const supported = navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext;
    btn.hidden = !supported;
    if (!supported) return;

    btn.addEventListener('click', async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        cameraStream = stream;
        const video = $('#scan-video');
        video.srcObject = stream;
        video.hidden = false;
        $('#scan-bg').hidden = true;
        $('#scan-box-wrap').hidden = true;
        btn.hidden = true;
        $('#scan-ask').textContent = '把药盒放进框里';
        toast('摄像头已打开，识别结果为演示');
      } catch (e) {
        toast('这台手机暂时打不开摄像头，先用演示画面');
      }
    });
  }

  /* ---------------- 事件绑定 ---------------- */

  function bindEvents() {
    $('#btn-scan-home').addEventListener('click', () => go('scan'));
    $('#btn-meds').addEventListener('click', () => go('meds'));
    $('#btn-family').addEventListener('click', () => go('family'));

    $('#btn-back').addEventListener('click', () => {
      const to = $('#btn-back').dataset.to || 'home';
      go(to);
    });

    $('#btn-scan').addEventListener('click', startScan);

    $('#btn-switch-med').addEventListener('click', () => {
      currentIndex = (currentIndex + 1) % MEDS.length;
      const med = MEDS[currentIndex];
      renderScanBox(med);
      $('#scan-ask').textContent = `框里是${med.name}`;
      toast(`演示：换成${med.name}`);
    });

    $('#btn-replay').addEventListener('click', () => playCardInfo(MEDS[currentIndex]));
    $('#btn-when').addEventListener('click', () => speakWhen(MEDS[currentIndex]));
    $('#btn-save').addEventListener('click', openSheet);

    $$('.time-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        selectedTime = chip.dataset.time;
        $$('.time-chip').forEach((c) => c.classList.toggle('is-on', c === chip));
        updateSheetLabel();
      });
    });

    $('#btn-confirm-yes').addEventListener('click', () => {
      const label = TIME_LABEL[selectedTime];
      closeSheet();
      const save = $('#btn-save');
      save.disabled = true;
      save.classList.add('is-saved');
      save.textContent = '已记在药单里';
      toast(`记好了。${label}，我轻轻提醒您。`);
      charState($('.xiaoan--hero'), 'is-happy', 800);
    });

    $('#btn-confirm-no').addEventListener('click', () => {
      closeSheet();
      toast('好，需要的时候再叫我。');
    });

    $('#sheet').addEventListener('click', (e) => {
      if (e.target === $('#sheet')) closeSheet();
    });

    $('#btn-demo-reminder').addEventListener('click', startReminder);
    $('#btn-scan-confirm').addEventListener('click', () => go('scan'));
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
      if (document.hidden) stopSpeech();
    });
  }

  /* ---------------- 初始化 ---------------- */

  function init() {
    const now = new Date();
    const week = '日一二三四五六'[now.getDay()];
    $('#today-label').textContent = `${now.getMonth() + 1}月${now.getDate()}日 星期${week}`;

    renderScanBox(MEDS[currentIndex]);
    renderCard(MEDS[currentIndex]);
    setupStage();
    setupCamera();
    bindEvents();
  }

  init();
})();
