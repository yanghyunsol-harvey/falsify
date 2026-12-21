// 게임 시작 전 만화 인트로. index.html 의 <head> 맨 앞에서 불러온다 (tools/add_intro.py).
(function () {
  var RealAC = window.AudioContext || window.webkitAudioContext;
  var active = true, gameAudio = [];

  // 인트로가 끝날 때까지 게임(Unity) 소리는 멈춰 둔다
  if (RealAC) {
    window.AudioContext = window.webkitAudioContext = class extends RealAC {
      constructor(o) {
        super(o);
        if (active) { gameAudio.push(this); this.suspend(); this.resume = function () { return Promise.resolve(); }; }
      }
    };
  }

  // img: intro/<이름>.jpg, t: 초, sub: 자막, zoom: 시작→끝 확대, fx: 효과음 (함수는 아래에 있다)
  var SCENES = [
    { img: "sermon", t: 6.0, zoom: [1.00, 1.02], sub: "형제자매여! 진리께서 너희를 부르신다!", fx: function () { } },
    { img: "truth",  t: 4.5, zoom: [1.03, 1.00], fx: function () { } },
    { img: "choose", t: 4.5, zoom: [1.00, 1.03], sub: "너. 네가 선택받았다.", fx: function () { } },
    { img: "celebrate", t: 5.0, zoom: [1.02, 1.00], sub: "제가요?! 제가 선택받았어요!", fx: function () { } },
    { img: "door",   t: 4.0, zoom: [1.00, 1.02], fx: function () { file(3.0, "door"); shake(3.0); } },
    { img: "eyes",   t: 4.5, zoom: [1.00, 1.07], fx: function () { } },
    { img: "cat",    t: 3.6, zoom: [1.00, 1.05], sub: "안 돼…! 안 돼!!", fx: function () { shake(2.6); slam(2.9); } },
    { img: "joy",    t: 7.0, zoom: [1.00, 1.01], sub: "우리는 구원받았다!", subAt: 3.6, fx: function () { hush(); bell(0, 1); bell(1.4, 0.8); later(3.4, resume); } },
    { img: "sip",    t: 4.0, zoom: [1.00, 1.02], sub: "오늘도 평온한 하루군.", fx: function () { resume(); } },
    { img: "dagger", t: 2.8, zoom: [1.00, 1.04], fx: function () { hush(); file(2.3, "slash"); } },
    { img: "strike", t: 2.8, zoom: [1.03, 1.00], fx: function () { file(0, "stab"); flash(0.05, "#900"); shake(0.05); } },
    { img: "spill",  t: 5.0, zoom: [1.04, 1.01], fx: function () { thud(0.1); resume(); } },
    { img: "under",  t: 4.5, zoom: [1.03, 1.00], sub: "용서하십시오, 사제님.", fx: function () { } },
    { img: "drag",   t: 5.0, zoom: [1.00, 1.03], sub: "쓰레기장에 버려.", fx: function () { } },
    { img: "dump",   t: 7.5, zoom: [1.00, 1.03], close: true, fx: function () { thud(0.5); shake(0.6); bell(5.8, 1); } }
  ];

  var css = "@import url('https://fonts.googleapis.com/css2?family=Song+Myung&display=swap');" +
    "#intro{position:fixed;inset:0;z-index:99999;background:#000;color:#fff;font-family:'Song Myung','Nanum Myeongjo',Batang,serif;overflow:hidden;cursor:pointer;user-select:none}" +
    "#intro .box{position:absolute;left:50%;top:50%;width:min(100vw,177.78vh);height:min(56.25vw,100vh);transform:translate(-50%,-50%);overflow:hidden}" +
    "#intro img{position:absolute;width:100%;height:100%;object-fit:cover;opacity:0}" +
    "#intro .sub{position:absolute;left:0;right:0;bottom:6%;text-align:center;font-size:min(3.2vw,5.6vh);text-shadow:0 0 6px #000,0 0 3px #000;transition:opacity .4s;opacity:0}" +
    "" +
    "#intro .lid{position:absolute;left:0;right:0;height:0;background:#000;transition:height 1.4s ease-in-out}" +
    "#intro .start{position:absolute;left:0;right:0;top:45%;text-align:center;font-size:max(30px,min(4.6vw,7.5vh))}" +
    "#intro .skip{position:absolute;right:18px;top:14px;background:rgba(0,0,0,.55);color:#fff;border:1px solid #888;border-radius:6px;padding:7px 14px;font-family:'Song Myung','Nanum Myeongjo',Batang,serif;font-size:20px;cursor:pointer}";
  css += "#intro,#intro button{font-family:'Song Myung','Nanum Myeongjo',Batang,serif!important;letter-spacing:.08em}";

  var root, box, imgs = [], sub, lidT, lidB, ac, master, music, timers = [], started = false;

  function later(sec, fn) { timers.push(setTimeout(fn, sec * 1000)); }

  var noiseBuf, echo;

  function setupAudio() {
    ac = new RealAC();
    master = ac.createDynamicsCompressor(); var out = ac.createGain(); out.gain.value = 0.9; master.connect(out); out.connect(ac.destination);
    echo = ac.createDelay(); echo.delayTime.value = 0.13; var fb = ac.createGain(); fb.gain.value = 0.35; var wet = ac.createGain(); wet.gain.value = 0.3;
    echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(t, dur, vol, atk, wetToo) {
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(atk, dur * 0.9));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master); if (wetToo) g.connect(echo);
    return g;
  }
  function tone(f, at, dur, vol, type, endF, atk, wetToo) {
    var t = ac.currentTime + at, o = ac.createOscillator();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    if (endF) o.frequency.exponentialRampToValueAtTime(endF, t + dur);
    o.connect(env(t, dur, vol, atk || 0.008, wetToo)); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(at, dur, vol, type, f, q, endF, atk, wetToo) {
    var t = ac.currentTime + at, src = ac.createBufferSource(), fl = ac.createBiquadFilter();
    src.buffer = noiseBuf; src.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q || 1;
    if (endF) fl.frequency.exponentialRampToValueAtTime(endF, t + dur);
    src.connect(fl); fl.connect(env(t, dur, vol, atk || 0.008, wetToo)); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  function squeak() {}                    // 찍찍 소리는 넣지 않는다
  function speak() {}
  function crowd(at, dur, power) {
    noise(at, dur, 0.16 * power, "bandpass", 500, 0.7, 800, 0.4);
    for (var i = 0; i < dur * 11 * power; i++) squeak(at + Math.random() * dur, 700 + Math.random() * 1500, 0.08 + Math.random() * 0.16, 0.025 + Math.random() * 0.04);
  }
  function claps(at, dur) { for (var i = 0; i < dur * 14; i++) noise(at + Math.random() * dur, 0.04, 0.05 + Math.random() * 0.08, "bandpass", 1200 + Math.random() * 1800, 1.2); }
  function gasp(at) { for (var i = 0; i < 7; i++) squeak(at + Math.random() * 0.15, 900 + Math.random() * 900, 0.25, 0.05); }
  function bell(at, v) {                  // 방울 소리 파일
    later(at, function () { var a = new Audio("intro/sfx/jingle.wav"); a.volume = Math.min(1, v || 1); a.play().catch(function () {}); });
  }
  function chime(at, v) { [1568, 2093, 2637].forEach(function (f, i) { tone(f, at + i * 0.09, 0.9, 0.08 * (v || 1), "sine", 0, 0.005, true); }); }
  function creak(at, dur) {
    for (var x = 0; x < dur; x += 0.045 + Math.random() * 0.05) tone(90 + x * 45 + Math.random() * 25, at + x, 0.07, 0.11, "sawtooth", 0, 0.004, true);
    noise(at, dur, 0.09, "bandpass", 300, 3, 800, 0.3);
  }
  function slam(at) { tone(95, at, 0.7, 0.8, "sine", 38, 0.004); noise(at, 0.25, 0.35, "lowpass", 180, 0.7, 60); }
  function thud(at) { tone(110, at, 0.35, 0.65, "sine", 45, 0.004); noise(at, 0.15, 0.25, "lowpass", 200, 0.7, 70); }
  function bowl(at) {                     // 그릇이 떨어져 구르는 소리
    [0, 0.28, 0.47, 0.6, 0.69, 0.76].forEach(function (d, i) {
      var v = 0.3 / (i * 0.7 + 1);
      [1870, 2950, 4420].forEach(function (f) { tone(f * (1 + i * 0.02), at + d, 0.28, v / 2, "sine", 0, 0.002, true); });
      noise(at + d, 0.05, v, "highpass", 2500);
    });
  }
  function splash(at) { noise(at, 0.55, 0.35, "bandpass", 2200, 1.4, 500, 0.02); for (var i = 0; i < 8; i++) tone(500 + Math.random() * 900, at + 0.1 + Math.random() * 0.5, 0.07, 0.07, "sine", 1600); }
  function drip(at) { tone(900, at, 0.12, 0.18, "sine", 2200, 0.004, true); }
  function pour(at, dur) { noise(at, dur, 0.12, "bandpass", 700, 4, 2000, 0.15); for (var i = 0; i < dur * 20; i++) tone(350 + Math.random() * 500, at + Math.random() * dur, 0.05, 0.05, "sine", 900); }
  function sip(at) { [0, 0.3, 0.55].forEach(function (d) { noise(at + d, 0.2, 0.2, "bandpass", 900, 5, 2400, 0.08); }); tone(220, at + 0.85, 0.12, 0.25, "sine", 120); }
  function steps(at, n, gap) { for (var i = 0; i < n; i++) noise(at + i * gap, 0.09, 0.22, "lowpass", 800 + Math.random() * 400, 1, 200, 0.004, true); }
  function heart(at) { tone(65, at, 0.16, 0.7, "sine", 40); tone(58, at + 0.24, 0.2, 0.5, "sine", 36); }
  function growl(at, dur, v) {
    for (var x = 0; x < dur; x += 0.05) { tone(62 + Math.random() * 14, at + x, 0.06, v * 0.3, "sawtooth"); noise(at + x, 0.045, v * 0.14, "lowpass", 300); }
  }
  function hiss(at, dur) { noise(at, dur, 0.28, "highpass", 3500, 1, 6000, 0.08, true); }
  function drone(at, dur) { [55, 58, 82].forEach(function (f) { tone(f, at, dur, 0.13, "sawtooth", f * 2, dur * 0.85); }); }
  function wind(at, dur) { noise(at, dur, 0.10, "bandpass", 350, 2, 650, dur * 0.4); }
  function drag(at, dur) { for (var x = 0; x < dur; x += 0.5) noise(at + x, 0.42, 0.22, "bandpass", 500 + Math.random() * 200, 1.5, 260, 0.15); }
  function clatter(at) { for (var i = 0; i < 18; i++) { var t = at + Math.random() * Math.random() * 1.2; noise(t, 0.08, 0.2, "bandpass", 400 + Math.random() * 3000, 3); if (i % 3 === 0) tone(600 + Math.random() * 1800, t, 0.18, 0.08, "square"); } }
  function file(at, name) { later(at, function () { var a = new Audio("intro/sfx/" + name + (name === "door" ? ".wav" : ".mp3")); a.play().catch(function () {}); }); }

  function hush() { fadeMusic(0, 0.3); }
  function resume() { fadeMusic(0.6, 1.0); }
  function shake(at) {
    later(at, function () { if (box.animate) box.animate([0, 14, -12, 9, -6, 3, 0].map(function (x) { return { translate: x + "px " + (-x / 2) + "px" }; }), { duration: 420 }); });
  }
  function flash(at, color) {
    later(at, function () { var f = document.createElement("div"); f.style.cssText = "position:absolute;inset:0;background:" + color; box.appendChild(f); if (f.animate) f.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 600 }); setTimeout(function () { f.remove(); }, 580); });
  }

  function fadeMusic(to, sec) {
    if (!music) return;
    var from = music.volume, n = 0, steps = Math.max(1, Math.round(sec * 20));
    var id = setInterval(function () {
      music.volume = Math.max(0, Math.min(1, from + (to - from) * (++n / steps)));
      if (n >= steps) clearInterval(id);
    }, 50);
    timers.push(id);
  }

  function show(i) {
    if (i >= SCENES.length) return finish();
    var s = SCENES[i], img = imgs[i];
    img.style.transform = "scale(" + s.zoom[0] + ")";
    img.style.transition = "none"; img.offsetWidth;
    img.style.transition = "opacity .6s, transform " + (s.t + 0.6) + "s linear";
    if (s.blur) img.style.filter = "blur(" + s.blur + "px)";
    img.style.opacity = 1; img.style.transform = "scale(" + s.zoom[1] + ")";
    if (i > 0) later(0.7, function () { imgs[i - 1].style.opacity = 0; });
    sub.style.opacity = 0;
    if (s.sub) later(s.subAt || 0.7, function () { sub.textContent = s.sub; sub.style.opacity = 1; });
    s.fx();
    if (s.close) {                       // 눈이 감겼다 떠졌다 감기고, 딸랑
      later(1.6, function () { img.style.transition += ", filter 2s"; img.style.filter = "brightness(.7)"; });
      later(2.0, function () { lidT.style.height = lidB.style.height = "34%"; });
      later(3.3, function () { lidT.style.height = lidB.style.height = "14%"; });
      later(4.4, function () { lidT.style.height = lidB.style.height = "50.5%"; });
    }
    later(s.t, function () { show(i + 1); });
  }

  function start() {
    if (started) return;
    started = true;
    root.querySelector(".start").remove();
    setupAudio();
    music = preMusic; music.currentTime = 0; music.loop = true; music.volume = 0.6; music.play().catch(function () {});
    show(0);
  }

  function block(e) {                    // 인트로 중에는 키 입력이 게임에 가지 않게 한다
    e.stopImmediatePropagation();
    if (e.type !== "keydown") return;
    if (e.key === "Escape") finish(); else if (e.key === "Enter" || e.key === " ") start();
  }

  function finish() {
    if (!active) return;
    active = false;
    timers.forEach(clearTimeout);
    if (music) music.pause();
    if (ac) ac.close();
    ["keydown", "keyup", "keypress"].forEach(function (n) { window.removeEventListener(n, block, true); });
    gameAudio.forEach(function (c) { delete c.resume; c.resume(); });
    root.remove();
    var c = document.querySelector("#unity-canvas");
    if (c) c.focus();
  }

  ["keydown", "keyup", "keypress"].forEach(function (n) { window.addEventListener(n, block, true); });

  var preMusic = new Audio("intro/music.mp3"); preMusic.preload = "auto";   // 클릭하자마자 처음부터 나오게 미리 받는다

  function build() {
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    root = document.createElement("div"); root.id = "intro";
    root.innerHTML = "<div class='box'></div><div class='start'>▶ 클릭해서 시작</div><button class='skip'>건너뛰기 ▸▸</button>";
    box = root.querySelector(".box");
    SCENES.forEach(function (sc) { var im = new Image(); im.src = "intro/" + sc.img + ".jpg"; box.appendChild(im); imgs.push(im); });
    lidT = document.createElement("div"); lidT.className = "lid"; lidT.style.top = 0;
    lidB = document.createElement("div"); lidB.className = "lid"; lidB.style.bottom = 0;
    sub = document.createElement("div"); sub.className = "sub";
    box.appendChild(lidT); box.appendChild(lidB); box.appendChild(sub);
    root.addEventListener("click", start);
    root.querySelector(".skip").addEventListener("click", function (e) { e.stopPropagation(); finish(); });
    document.body.appendChild(root);
  }
  if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
})();
