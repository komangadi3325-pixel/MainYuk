/* DATA PERMAINAN */
const DATA = {
  hewan: {
    title: "Kuis Hewan",
    prefix: "Mana",
    highlightColor: "#ff5a9e",
    items: [
      { id:"kucing", label:"Kucing", emoji:"🐱", bg:"#ffe9d6" },
      { id:"anjing", label:"Anjing", emoji:"🐶", bg:"#fff1d9" },
      { id:"sapi",   label:"Sapi",   emoji:"🐮", bg:"#eaf6ff" },
      { id:"ayam",   label:"Ayam",   emoji:"🐔", bg:"#fff6dc" },
      { id:"bebek",  label:"Bebek",  emoji:"🦆", bg:"#eafaf1" },
      { id:"singa",  label:"Singa",  emoji:"🦁", bg:"#ffe8d2" }
    ]
  },
  warna: {
    title: "Kuis Warna",
    prefix: "Mana warna",
    highlightColor: "#ff9f43",
    items: [
      { id:"merah",  label:"Merah",  color:"#f05252" },
      { id:"kuning", label:"Kuning", color:"#f5c518" },
      { id:"biru",   label:"Biru",   color:"#3b82f6" },
      { id:"hijau",  label:"Hijau",  color:"#3fb95a" },
      { id:"ungu",   label:"Ungu",   color:"#9b59f6" },
      { id:"oranye", label:"Oranye", color:"#ff9f43" },
      { id:"pink",   label:"Pink",   color:"#f472b6" }
    ]
  }
};

const TOTAL_SOAL = 5;

/* STATE */
const state = {
  mode: "hewan",
  questions: [],
  index: 0,
  selected: null,
  correctCount: 0,
  locked: false,
  muted: false
};

/* =========================================================
   AUDIO ENGINE — 100% fail-safe.
   Aset audio belum ada? Game tetap jalan tanpa error.
   ========================================================= */
let currentAudio = null;
const audioCache = new Map(); // src -> Audio object (preload)

function audioAvailable(){
  return typeof AUDIO !== "undefined" && AUDIO !== null;
}

function preloadAudio(mode){
  try{
    if(!audioAvailable()) return;
    const list = [];
    const modeData = DATA[mode];
    if(!modeData || !modeData.items) return;

    modeData.items.forEach(i => {
      if(AUDIO.item && AUDIO.item[i.id]) list.push(AUDIO.item[i.id]);
      const qKey = `${mode}-${i.id}`;
      if(AUDIO.pertanyaan && AUDIO.pertanyaan[qKey]) list.push(AUDIO.pertanyaan[qKey]);
    });
    if(AUDIO.feedback){
      if(AUDIO.feedback.benar) list.push(AUDIO.feedback.benar);
      if(AUDIO.feedback.salah) list.push(AUDIO.feedback.salah);
    }
    if(AUDIO.hasil){
      if(AUDIO.hasil.tiga) list.push(AUDIO.hasil.tiga);
      if(AUDIO.hasil.dua)  list.push(AUDIO.hasil.dua);
      if(AUDIO.hasil.satu) list.push(AUDIO.hasil.satu);
    }

    list.forEach(src => {
      if(audioCache.has(src)) return;
      const a = new Audio();
      a.preload = "auto";
      a.src = src;
      audioCache.set(src, a);
    });
  }catch(e){
    // Jangan pernah biarkan audio memblokir game
  }
}

function playAudio(src){
  try{
    if(state.muted || !src || !audioAvailable()) return;

    // Hentikan audio sebelumnya
    if(currentAudio){
      try{
        currentAudio.pause();
        currentAudio.currentTime = 0;
      }catch(e){}
    }

    // Ambil dari cache kalau ada, kalau tidak buat baru
    let audio = audioCache.get(src);
    if(!audio){
      audio = new Audio(src);
      audioCache.set(src, audio);
    } else {
      try{ audio.currentTime = 0; }catch(e){}
    }

    currentAudio = audio;

    // Mainkan — kalau file tidak ada / gagal, diam saja (tidak error)
    const p = audio.play();
    if(p && typeof p.catch === "function"){
      p.catch(() => {
        // File belum tersedia — fallback diam
      });
    }
  }catch(e){
    // Diam saja
  }
}

function speakCurrentQuestion(){
  try{
    if(!audioAvailable()) return;
    const q = state.questions[state.index];
    if(!q || !AUDIO.pertanyaan) return;
    const key = `${state.mode}-${q.target.id}`;
    playAudio(AUDIO.pertanyaan[key]);
  }catch(e){}
}

function speakItem(item){
  try{
    if(!audioAvailable() || !AUDIO.item) return;
    playAudio(AUDIO.item[item.id]);
  }catch(e){}
}

function speakFeedback(isCorrect){
  try{
    if(!audioAvailable() || !AUDIO.feedback) return;
    playAudio(isCorrect ? AUDIO.feedback.benar : AUDIO.feedback.salah);
  }catch(e){}
}

function speakResult(stars){
  try{
    if(!audioAvailable() || !AUDIO.hasil) return;
    if(stars >= 3) playAudio(AUDIO.hasil.tiga);
    else if(stars === 2) playAudio(AUDIO.hasil.dua);
    else playAudio(AUDIO.hasil.satu);
  }catch(e){}
}

function toggleMute(){
  state.muted = !state.muted;
  const btn = document.getElementById("muteBtn");
  if(btn){
    btn.textContent = state.muted ? "🔇" : "🔊";
    btn.classList.toggle("muted", state.muted);
  }

  if(state.muted && currentAudio){
    try{
      currentAudio.pause();
      currentAudio.currentTime = 0;
    }catch(e){}
  }

  showToast(state.muted ? "Suara narator dimatikan" : "Suara narator dinyalakan");
}

/* NAVIGASI SPA */
function goTo(screen){
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const el = document.getElementById("screen-" + screen);
  if(el) el.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function scrollToSection(id){
  const el = document.getElementById(id);
  if(el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function toggleFaq(btn){
  btn.parentElement.classList.toggle("open");
}

/* MULAI GAME */
function startGame(mode){
  // Pastikan mode valid
  if(!DATA[mode]) mode = "hewan";

  state.mode = mode;
  state.questions = buildQuestions(mode);
  state.index = 0;
  state.selected = null;
  state.correctCount = 0;
  state.locked = false;

  // Judul & tab
  const titleEl = document.getElementById("quizTitle");
  if(titleEl) titleEl.textContent = DATA[mode].title;
  const tabH = document.getElementById("tabHewan");
  const tabW = document.getElementById("tabWarna");
  if(tabH) tabH.classList.toggle("active", mode === "hewan");
  if(tabW) tabW.classList.toggle("active", mode === "warna");

  // Pindah layar DULU — sebelum audio, supaya tombol selalu berfungsi
  goTo("quiz");
  renderQuestion();

  // Preload audio mode ini (fail-safe, tidak memblokir)
  preloadAudio(mode);
}

/* Buat 5 soal acak, masing-masing 3 opsi */
function buildQuestions(mode){
  const pool = shuffle([...DATA[mode].items]);
  const targets = pool.slice(0, TOTAL_SOAL);
  return targets.map(target => {
    const others = shuffle(DATA[mode].items.filter(i => i.id !== target.id)).slice(0, 2);
    const options = shuffle([target, ...others]);
    return { target, options };
  });
}

/* RENDER SOAL */
function renderQuestion(){
  const q = state.questions[state.index];
  if(!q) return;
  const modeData = DATA[state.mode];
  state.selected = null;
  state.locked = false;

  // Label & highlight
  const labelEl = document.getElementById("soalLabel");
  if(labelEl) labelEl.textContent = `SOAL ${state.index + 1} DARI ${TOTAL_SOAL}`;
  const prefixEl = document.getElementById("qPrefix");
  if(prefixEl) prefixEl.textContent = modeData.prefix;
  const hl = document.getElementById("qHighlight");
  if(hl){
    hl.textContent = q.target.label.toLowerCase();
    hl.style.background = modeData.highlightColor;
  }

  // Progress dots
  const dots = document.getElementById("progressDots");
  if(dots){
    dots.innerHTML = "";
    for(let i = 0; i < TOTAL_SOAL; i++){
      const d = document.createElement("div");
      d.className = "p-dot";
      if(i < state.index) d.classList.add("filled");
      if(i === state.index) d.classList.add("current");
      dots.appendChild(d);
    }
  }

  // Opsi
  const optionsEl = document.getElementById("options");
  if(!optionsEl) return;
  optionsEl.innerHTML = "";
  q.options.forEach(item => {
    const card = document.createElement("div");
    card.className = "option";
    card.dataset.id = item.id;

    const sound = document.createElement("div");
    sound.className = "sound-badge";
    sound.textContent = "🔊";
    sound.onclick = (e) => {
      e.stopPropagation();
      speakItem(item);
    };

    const visual = document.createElement("div");
    visual.className = "visual";
    if(state.mode === "hewan"){
      visual.textContent = item.emoji;
      visual.style.background = item.bg;
    } else {
      visual.classList.add("swatch");
      visual.style.background = item.color;
    }

    const label = document.createElement("div");
    label.className = "label";
    label.textContent = item.label;

    card.appendChild(sound);
    card.appendChild(visual);
    card.appendChild(label);

    card.onclick = () => selectOption(item, card);
    optionsEl.appendChild(card);
  });

  // Reset tombol konfirmasi
  const confirmBtn = document.getElementById("confirmBtn");
  if(confirmBtn) confirmBtn.classList.remove("enabled");

  // Bacakan soal otomatis (setelah UI siap)
  setTimeout(speakCurrentQuestion, 350);
}

function selectOption(item, card){
  if(state.locked) return;
  state.selected = item.id;
  document.querySelectorAll(".option").forEach(el => el.classList.remove("selected"));
  card.classList.add("selected");
  const confirmBtn = document.getElementById("confirmBtn");
  if(confirmBtn) confirmBtn.classList.add("enabled");
  speakItem(item);
}

/* KONFIRMASI JAWABAN */
function confirmAnswer(){
  if(state.locked || !state.selected) return;
  state.locked = true;

  const q = state.questions[state.index];
  const isCorrect = state.selected === q.target.id;

  if(isCorrect){
    state.correctCount++;
    fireConfetti();
    speakFeedback(true);
  } else {
    speakFeedback(false);
  }

  setTimeout(() => {
    state.index++;
    if(state.index >= TOTAL_SOAL){
      showResult();
    } else {
      renderQuestion();
    }
  }, isCorrect ? 1200 : 1500);
}

/* HASIL AKHIR */
function showResult(){
  const correct = state.correctCount;
  const stars = correct >= 5 ? 3 : correct >= 3 ? 2 : 1;

  const resultText = document.getElementById("resultText");
  if(resultText){
    resultText.textContent =
      `Kamu menjawab ${correct} dari ${TOTAL_SOAL} soal langsung benar dan dapat ${stars} bintang.`;
  }

  // Atur bintang tampil
  const starEls = document.querySelectorAll(".star-big");
  starEls.forEach((el, i) => {
    el.style.visibility = i < stars ? "visible" : "hidden";
  });

  goTo("result");
  if(stars === 3) fireConfetti(80);
  speakResult(stars);
}

/* KONFETI */
function fireConfetti(count = 40){
  const colors = ["#ff5a9e","#ffc93c","#6ecb63","#3b82f6","#9b59f6","#ff9f43"];
  for(let i = 0; i < count; i++){
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.top = "-20px";
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = Math.random() * 0.4 + "s";
    piece.style.animationDuration = (1.2 + Math.random() * 0.8) + "s";
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 2200);
  }
}

/* TOAST */
let toastTimer;
function showToast(msg){
  const t = document.getElementById("toast");
  if(!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
}

/* UTIL */
function shuffle(arr){
  const a = [...arr];
  for(let i = a.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* INIT */
window.addEventListener("DOMContentLoaded", () => {
  goTo("home");
  preloadAudio("hewan");
});