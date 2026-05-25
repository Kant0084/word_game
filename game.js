const names = [
  "沈星回",
  "云破月",
  "唐不苦",
  "谢无声",
  "姜落雪",
  "宋微澜",
  "白昼雨",
  "秦照夜",
  "叶知秋",
  "顾长风",
  "洛明河",
  "江有信",
];

const titles = [
  "纸上宗师",
  "风字游侠",
  "墨池刺客",
  "回文术士",
  "句读掌门",
  "偏旁猎手",
  "伏笔剑客",
  "典故召唤师",
];

const skills = [
  { name: "押韵连击", text: "抓住尾音，补上一记漂亮追击", type: "hit" },
  { name: "错字反杀", text: "假装写错，趁对手愣神反击", type: "counter" },
  { name: "省略号护体", text: "用沉默拖住节奏，恢复气血", type: "heal" },
  { name: "成语压场", text: "四字落地，全场安静半秒", type: "burst" },
  { name: "标点突刺", text: "一个顿号切开了对手的防线", type: "hit" },
  { name: "谐音迷阵", text: "让对手在同音字里迷路", type: "weaken" },
];

const els = {
  leftName: document.querySelector("#leftName"),
  rightName: document.querySelector("#rightName"),
  leftRandom: document.querySelector("#leftRandom"),
  rightRandom: document.querySelector("#rightRandom"),
  fightButton: document.querySelector("#fightButton"),
  quickButton: document.querySelector("#quickButton"),
  soundToggle: document.querySelector("#soundToggle"),
  leftCard: document.querySelector("#leftCard"),
  rightCard: document.querySelector("#rightCard"),
  leftInitial: document.querySelector("#leftInitial"),
  rightInitial: document.querySelector("#rightInitial"),
  leftTitle: document.querySelector("#leftTitle"),
  rightTitle: document.querySelector("#rightTitle"),
  leftHp: document.querySelector("#leftHp"),
  rightHp: document.querySelector("#rightHp"),
  leftStats: document.querySelector("#leftStats"),
  rightStats: document.querySelector("#rightStats"),
  oddsLeft: document.querySelector("#oddsLeft"),
  leftOdds: document.querySelector("#leftOdds"),
  rightOdds: document.querySelector("#rightOdds"),
  logPanel: document.querySelector("#logPanel"),
  historyPanel: document.querySelector("#historyPanel"),
  logTab: document.querySelector("#logTab"),
  historyTab: document.querySelector("#historyTab"),
  canvas: document.querySelector("#sigilCanvas"),
};

let battleTimer = null;
let soundOn = false;
let history = loadHistory();

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem("wordArenaHistory") || "[]");
  } catch (error) {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem("wordArenaHistory", JSON.stringify(history));
  } catch (error) {
    addLog("浏览器没有开放本地记录权限，本场结果不会保存到历史。");
  }
}

function hashText(text) {
  let h = 2166136261;
  for (const ch of text.trim() || "无名氏") {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFighter(name, side) {
  const cleanName = name.trim() || "无名氏";
  const roll = rng(hashText(cleanName));
  const fighter = {
    name: cleanName,
    side,
    title: titles[Math.floor(roll() * titles.length)],
    maxHp: 96 + Math.floor(roll() * 38),
    atk: 16 + Math.floor(roll() * 16),
    def: 6 + Math.floor(roll() * 12),
    speed: 6 + Math.floor(roll() * 15),
    wit: 8 + Math.floor(roll() * 18),
    luck: 5 + Math.floor(roll() * 18),
    skill: skills[Math.floor(roll() * skills.length)],
  };
  fighter.hp = fighter.maxHp;
  return fighter;
}

function renderFighter(fighter, cardSide) {
  const prefix = cardSide === "left" ? "left" : "right";
  els[`${prefix}Initial`].textContent = Array.from(fighter.name)[0] || "名";
  els[`${prefix}Title`].textContent = `${fighter.title} · ${fighter.skill.name}`;
  els[`${prefix}Stats`].innerHTML = [
    ["攻", fighter.atk],
    ["守", fighter.def],
    ["速", fighter.speed],
    ["灵", fighter.wit],
  ]
    .map(([label, value]) => `<div class="stat"><b>${label}</b><span>${value}</span></div>`)
    .join("");
  updateHp(fighter, cardSide);
}

function updateHp(fighter, side) {
  const percent = Math.max(0, Math.round((fighter.hp / fighter.maxHp) * 100));
  els[`${side}Hp`].style.width = `${percent}%`;
}

function estimateOdds(left, right) {
  const leftScore = left.maxHp * 0.5 + left.atk * 3 + left.def * 2 + left.speed * 1.6 + left.wit * 2 + left.luck;
  const rightScore = right.maxHp * 0.5 + right.atk * 3 + right.def * 2 + right.speed * 1.6 + right.wit * 2 + right.luck;
  const leftOdds = Math.round((leftScore / (leftScore + rightScore)) * 100);
  els.oddsLeft.style.width = `${leftOdds}%`;
  els.leftOdds.textContent = `${leftOdds}%`;
  els.rightOdds.textContent = `${100 - leftOdds}%`;
}

function addLog(text, kind = "") {
  const item = document.createElement("div");
  item.className = `log-entry ${kind}`;
  item.textContent = text;
  els.logPanel.prepend(item);
}

function beep(freq = 440, duration = 0.06) {
  if (!soundOn) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = freq;
  gain.gain.value = 0.035;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function attack(attacker, defender, roundRoll) {
  const card = attacker.side === "left" ? els.leftCard : els.rightCard;
  card.classList.add("active");
  window.setTimeout(() => card.classList.remove("active"), 340);

  let damage = Math.max(4, attacker.atk - Math.floor(defender.def * 0.56) + Math.floor(roundRoll() * 9));
  const crit = roundRoll() < (attacker.luck + attacker.wit) / 210;
  const skillHit = roundRoll() < (attacker.wit + attacker.speed) / 190;

  if (crit) damage = Math.floor(damage * 1.72);
  if (skillHit) {
    if (attacker.skill.type === "heal") {
      const heal = 9 + Math.floor(roundRoll() * attacker.wit);
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      addLog(`${attacker.name}发动「${attacker.skill.name}」，${attacker.skill.text}，回了 ${heal} 点。`, "skill");
    } else if (attacker.skill.type === "weaken") {
      defender.def = Math.max(1, defender.def - 2);
      damage += 4;
      addLog(`${attacker.name}发动「${attacker.skill.name}」，${attacker.skill.text}。`, "skill");
    } else {
      damage += attacker.skill.type === "burst" ? 12 : 7;
      addLog(`${attacker.name}发动「${attacker.skill.name}」，${attacker.skill.text}。`, "skill");
    }
  }

  defender.hp = Math.max(0, defender.hp - damage);
  addLog(`${attacker.name}击中${defender.name}，造成 ${damage} 点${crit ? "暴击" : "伤害"}。`, crit ? "crit" : "");
  beep(crit ? 720 : 420, crit ? 0.09 : 0.05);
}

function finishBattle(winner, loser, rounds) {
  clearInterval(battleTimer);
  battleTimer = null;
  const winnerCard = winner.side === "left" ? els.leftCard : els.rightCard;
  winnerCard.classList.add("winner");
  addLog(`${winner.name}在第 ${rounds} 回合胜出，${loser.name}倒在最后一句之前。`, "win");
  history.unshift({
    winner: winner.name,
    loser: loser.name,
    rounds,
    at: new Date().toLocaleString("zh-CN", { hour12: false }),
  });
  history = history.slice(0, 12);
  saveHistory();
  renderHistory();
  els.fightButton.disabled = false;
  els.quickButton.disabled = false;
}

function runBattle(instant = false) {
  clearInterval(battleTimer);
  els.leftCard.classList.remove("winner");
  els.rightCard.classList.remove("winner");
  els.logPanel.innerHTML = "";
  els.fightButton.disabled = true;
  els.quickButton.disabled = true;

  const left = makeFighter(els.leftName.value, "left");
  const right = makeFighter(els.rightName.value, "right");
  renderFighter(left, "left");
  renderFighter(right, "right");
  estimateOdds(left, right);
  drawSigil(hashText(`${left.name}|${right.name}`));
  addLog(`${left.name}与${right.name}入场，文字开始变重。`);

  let rounds = 0;
  const roundRoll = rng(hashText(`${left.name}打${right.name}`));
  const first = left.speed + left.luck * 0.25 >= right.speed + right.luck * 0.25 ? left : right;
  const second = first === left ? right : left;

  const tick = () => {
    rounds += 1;
    attack(first, second, roundRoll);
    updateHp(left, "left");
    updateHp(right, "right");
    if (second.hp <= 0) return finishBattle(first, second, rounds);
    attack(second, first, roundRoll);
    updateHp(left, "left");
    updateHp(right, "right");
    if (first.hp <= 0) return finishBattle(second, first, rounds);
  };

  if (instant) {
    while (left.hp > 0 && right.hp > 0 && rounds < 80) {
      tick();
    }
    return;
  }

  battleTimer = window.setInterval(tick, 680);
}

function drawSigil(seed) {
  const canvas = els.canvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const roll = rng(seed);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(110, 110);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let ring = 0; ring < 5; ring += 1) {
    const sides = 5 + Math.floor(roll() * 5);
    const radius = 36 + ring * 17;
    ctx.beginPath();
    for (let i = 0; i <= sides; i += 1) {
      const angle = (Math.PI * 2 * i) / sides + roll() * 0.12;
      const wave = 0.82 + roll() * 0.38;
      const x = Math.cos(angle) * radius * wave;
      const y = Math.sin(angle) * radius * wave;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ring % 2 ? "rgba(68, 215, 182, 0.72)" : "rgba(255, 95, 109, 0.72)";
    ctx.lineWidth = 2 + ring * 0.35;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 16 + roll() * 12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(244, 201, 93, 0.82)";
  ctx.fill();
  ctx.restore();
}

function renderHistory() {
  if (!history.length) {
    els.historyPanel.innerHTML = '<div class="history-entry">还没有记录，先让两个名字打一场。</div>';
    return;
  }
  els.historyPanel.innerHTML = history
    .map(
      (item) =>
        `<div class="history-entry"><b>${item.winner}</b> 胜过 ${item.loser}<br><span>${item.rounds} 回合 · ${item.at}</span></div>`,
    )
    .join("");
}

function randomName(target) {
  let pick = names[Math.floor(Math.random() * names.length)];
  while (pick === target.value) pick = names[Math.floor(Math.random() * names.length)];
  target.value = pick;
  preview();
}

function preview() {
  const left = makeFighter(els.leftName.value, "left");
  const right = makeFighter(els.rightName.value, "right");
  renderFighter(left, "left");
  renderFighter(right, "right");
  estimateOdds(left, right);
  drawSigil(hashText(`${left.name}|${right.name}`));
}

function showTab(which) {
  const isLog = which === "log";
  els.logPanel.classList.toggle("hidden", !isLog);
  els.historyPanel.classList.toggle("hidden", isLog);
  els.logTab.classList.toggle("active", isLog);
  els.historyTab.classList.toggle("active", !isLog);
}

function init() {
  els.fightButton.addEventListener("click", () => runBattle(false));
  els.quickButton.addEventListener("click", () => runBattle(true));
  els.leftRandom.addEventListener("click", () => randomName(els.leftName));
  els.rightRandom.addEventListener("click", () => randomName(els.rightName));
  els.leftName.addEventListener("input", preview);
  els.rightName.addEventListener("input", preview);
  els.logTab.addEventListener("click", () => showTab("log"));
  els.historyTab.addEventListener("click", () => showTab("history"));
  els.soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    els.soundToggle.textContent = soundOn ? "♫" : "♪";
    beep(520, 0.08);
  });

  renderHistory();
  preview();
  addLog("改两个名字，看看字面上的命运会怎么安排。");
}

try {
  init();
} catch (error) {
  els.logPanel.textContent = `页面启动遇到问题：${error.message}`;
  els.fightButton.disabled = false;
  els.quickButton.disabled = false;
}
