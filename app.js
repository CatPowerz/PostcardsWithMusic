import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDEtaGNj1ceD4Cyo8zYzKMQjmeIe-Y7h30",
  authDomain: "christmas-notes.firebaseapp.com",
  projectId: "christmas-notes",
  storageBucket: "christmas-notes.firebasestorage.app",
  messagingSenderId: "203434968322",
  appId: "1:203434968322:web:7c782460dc896ae1efee1b"
};


const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const notesRef = collection(db, "notes");

const board = document.getElementById("board");
const writePopup = document.getElementById("writePopup");
const readPopup = document.getElementById("readPopup");
const theForm = document.getElementById("theForm");
const sendBtn = document.getElementById("sendBtn");
const stampPreview = document.getElementById("stampPreview");
const stampBtns = document.querySelectorAll(".stamp-btn");

const file = document.getElementById("file");
const fileName = document.getElementById("fileName");
const infoText = document.getElementById("infoText");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");


let selectedStamp = "1.png";
let sound = "music.wav";
let seconds = 0;

let audioCtx;
let analyzer;
let data;


stampBtns.forEach((btn) => {
  btn.onclick = () => {
    stampBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedStamp = btn.dataset.stamp;
    stampPreview.src = selectedStamp;
  };
});


document.getElementById("addBtn").onclick = () => {
  writePopup.classList.remove("hide");
};

document.getElementById("closeWrite").onclick = () => {
  writePopup.classList.add("hide");
};

document.getElementById("closeRead").onclick = () => {
  audio.pause();
  audio.currentTime = 0;
  readPopup.classList.add("hide");
};


function resize() {
  canvas.width = canvas.clientWidth || 300;
  canvas.height = canvas.clientHeight || 200;
}
window.onresize = resize;


audio.onplay = () => {
  resize();

  if (!audioCtx) {
    audioCtx = new AudioContext();

    const source = audioCtx.createMediaElementSource(audio);
    analyzer = audioCtx.createAnalyser();

    source.connect(analyzer);
    analyzer.connect(audioCtx.destination);

    analyzer.fftSize = 128;
    analyzer.smoothingTimeConstant = 0.6;

    data = new Uint8Array(analyzer.frequencyBinCount);

    draw();
  }

  audioCtx.resume();
};


function draw() {
  analyzer.getByteFrequencyData(data);

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const centerX = canvas.width / 2;
  const barWidth = centerX / data.length + 7;
  const center = canvas.height / 2;

  for (let i = 0; i < data.length; i++) {
    const height = (data[i] / 255) * center;

    ctx.fillStyle = "#000000";

    ctx.fillRect(
      centerX + i * barWidth,
      center - height,
      barWidth - 2,
      height * 2
    );

    ctx.fillRect(
      centerX - (i + 1) * barWidth,
      center - height,
      barWidth - 2,
      height * 2
    );
  }

  requestAnimationFrame(draw);
}


async function shrink(picked) {
  const ctx2 = new AudioContext();
  const buf = await ctx2.decodeAudioData(await picked.arrayBuffer());
  const step = Math.max(1, Math.round(buf.sampleRate / 16000));
  const rate = Math.round(buf.sampleRate / step);
  const raw = buf.getChannelData(0);
  const len = Math.min(Math.floor(raw.length / step), rate * 44);
  const wav = new Uint8Array(44 + len);
  const view = new DataView(wav.buffer);

  wav.set([82,73,70,70, 0,0,0,0, 87,65,86,69, 102,109,116,32, 16,0,0,0, 1,0, 1,0, 0,0,0,0, 0,0,0,0, 1,0, 8,0, 100,97,116,97, 0,0,0,0]);
  view.setUint32(4, 36 + len, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint32(40, len, true);

  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, raw[i * step]));
    wav[44 + i] = (s + 1) * 127.5;
  }

  let bin = "";
  for (let i = 0; i < wav.length; i++) {
    bin += String.fromCharCode(wav[i]);
  }

  seconds = Math.max(1, Math.round(len / rate));
  return "data:audio/wav;base64," + btoa(bin);
}


file.onchange = async () => {
  if (!file.files.length) return;

  fileName.innerText = file.files[0].name;
  infoText.innerText = "shrinking...";
  sendBtn.disabled = true;

  try {
    sound = await shrink(file.files[0]);
    const kb = Math.round(sound.length / 1024);
    infoText.innerText = kb + " KB (" + seconds + "s)";
    sendBtn.disabled = sound.length > 980000;
  } catch (err) {
    console.log(err);
    infoText.innerText = "bad audio file";
  }
};


theForm.onsubmit = async (e) => {
  e.preventDefault();

  const who = document.getElementById("nameBox").value.trim();

  if (who === "" || sound === "") return;

  sendBtn.disabled = true;
  sendBtn.innerText = "sending...";

  try {
    await addDoc(notesRef, {
      author: who,
      audio: sound,
      seconds: seconds,
      stamp: selectedStamp,
      createdAt: serverTimestamp()
    });

    theForm.reset();
    sound = "music.wav";
    seconds = 0;
    fileName.innerText = "music.wav (default)";
    infoText.innerText = "optional, shrunk to <1MB";
    selectedStamp = "1.png";
    stampPreview.src = "1.png";

    stampBtns.forEach((b) => b.classList.remove("active"));
    stampBtns[0].classList.add("active");

    writePopup.classList.add("hide");
  } catch (err) {
    console.log(err);
    alert("failed to save postcard");
  }

  sendBtn.disabled = false;
  sendBtn.innerText = "send postcard (will be made public)";
};


const q = query(notesRef, orderBy("createdAt", "desc"));

onSnapshot(q, (snap) => {
  board.innerHTML = "";

  snap.forEach((item) => {
    const note = item.data();
    if (!note.audio) return;

    const stampFile = ["1.png", "2.png", "3.png"].includes(note.stamp) ? note.stamp : "1.png";

    const card = document.createElement("div");
    card.className = "postcard small-card";

    const p = document.createElement("p");
    p.className = "card-msg";
    p.innerText = note.seconds ? "play audio (" + note.seconds + "s)" : "play music.wav";

    const img = document.createElement("img");
    img.className = "card-stamp";
    img.src = stampFile;
    img.alt = "stamp";

    const whoDiv = document.createElement("div");
    whoDiv.className = "card-who";
    whoDiv.innerText = "From: " + note.author;

    card.appendChild(p);
    card.appendChild(img);
    card.appendChild(whoDiv);

    card.onclick = () => {
      document.getElementById("bigStamp").src = stampFile;
      document.getElementById("bigName").innerText = "From: " + note.author;
      readPopup.classList.remove("hide");
      resize();
      audio.src = note.audio;
      audio.play().catch(() => {});
    };

    board.appendChild(card);
  });
});