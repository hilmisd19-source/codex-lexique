const fallbackTerms = [
  {
    term: "lexique",
    aliases: ["lexique"],
    category: "Noms communs",
    definition: "Ensemble des mots appartenant à une langue, un auteur, une science ou une activité.",
    hint: "Nom commun.",
    example: "Retrouve le mot français correspondant à cette définition.",
    confusions: []
  },
  {
    term: "définir",
    aliases: ["définir", "definir"],
    category: "Verbes",
    definition: "Déterminer avec précision le sens d'un mot, d'une notion ou d'une chose.",
    hint: "Verbe.",
    example: "Retrouve le mot français correspondant à cette définition.",
    confusions: []
  }
];

const terms = (window.WIKTIONARY_TERMS?.length ? window.WIKTIONARY_TERMS : fallbackTerms)
  .map((term) => ({
    ...term,
    aliases: [...new Set([term.term, ...(term.aliases ?? [])])]
  }));

const intervals = [0, 1, 3, 7, 14, 30];
const dailyGoal = 5;
const storageKey = "codex-wiktionary-game-v1";
const todayKey = () => new Date().toISOString().slice(0, 10);

const ranks = [
  { min: 0, name: "Apprenti lexicographe" },
  { min: 150, name: "Veilleur des mots" },
  { min: 400, name: "Scribe du dictionnaire" },
  { min: 800, name: "Cartographe du lexique" },
  { min: 1400, name: "Archimage des définitions" },
  { min: 2200, name: "Gardien du Grand Wiktionnaire" }
];

const badgeDefinitions = [
  { id: "first-correct", name: "Rune du premier signe", condition: () => totalCorrect() >= 1 },
  { id: "daily-goal", name: "Sceau du rituel accompli", condition: () => state.daily.correct >= dailyGoal },
  { id: "three-days", name: "Lanterne des trois lunes", condition: () => state.streak >= 3 },
  { id: "combo-five", name: "Chaîne de clairvoyance x5", condition: () => state.bestCombo >= 5 },
  { id: "fifty-correct", name: "Plume des 50 révélations", condition: () => totalCorrect() >= 50 },
  { id: "ten-mastered", name: "Amulette des termes scellés", condition: () => masteredCount() >= 10 },
  { id: "ten-themes", name: "Boussole des dix régions", condition: () => exploredThemesCount() >= 10 },
  { id: "level-five", name: "Médaillon du niveau 5", condition: () => rpgLevel().level >= 5 },
  { id: "quest-clear", name: "Contrats de guilde honorés", condition: () => state.daily.claimedQuests.length >= 3 }
];

const rpgClasses = [
  {
    id: "scribe",
    name: "Scribe du quotidien",
    perk: "Sceau stable : +1 XP sur chaque bonne réponse.",
    grades: ["Copiste novice", "Scribe assermenté", "Chroniqueur lexical", "Maître des parchemins", "Grand scribe du Codex"],
    bonus: () => 1
  },
  {
    id: "urgentiste",
    name: "Veilleur des brumes",
    perk: "Sceau de crise : +3 XP quand le mana mental est sous 40%.",
    grades: ["Guetteur novice", "Sentinelle des brumes", "Veilleur de garde", "Capitaine de crise", "Gardien du phare mental"],
    bonus: () => (state.rpg.focus < 40 ? 3 : 0)
  },
  {
    id: "pedagogue",
    name: "Barde d'unité",
    perk: "Sceau de transmission : +2 XP pendant les chaînes de 3 et plus.",
    grades: ["Troubadour novice", "Chante-mots", "Mentor de salle", "Maître des rondes", "Héraut du savoir lexical"],
    bonus: () => (state.combo >= 3 ? 2 : 0)
  },
  {
    id: "archiviste",
    name: "Archiviste des runes",
    perk: "Sceau de mémoire : +2 XP sur les cartes déjà vues.",
    grades: ["Rangeur d'étagères", "Gardien des fiches", "Archiviste confirmé", "Conservateur des signes", "Oracle des archives"],
    bonus: () => (current && state.cards[current.term]?.lastSeen ? 2 : 0)
  },
  {
    id: "alchimiste",
    name: "Alchimiste des nuances",
    perk: "Sceau des nuances : +3 XP sur les adjectifs et adverbes.",
    grades: ["Apprenti distillateur", "Mireur de nuances", "Alchimiste lexical", "Maître des intensités", "Transmutateur de sens"],
    bonus: () => (current && /adjectifs|adverbes/i.test(current.category) ? 3 : 0)
  },
  {
    id: "cartographe",
    name: "Cartographe du lexique",
    perk: "Sceau d'exploration : +3 XP quand tu révises depuis une région de la carte.",
    grades: ["Porteur de carte", "Traceur de sentiers", "Cartographe royal", "Explorateur des royaumes", "Maître des sept contrées"],
    bonus: () => (selectedZone ? 3 : 0)
  },
  {
    id: "sentinelle",
    name: "Sentinelle des rituels",
    perk: "Sceau quotidien : +2 XP pendant les rituels quotidiens.",
    grades: ["Recrue du rituel", "Gardien du matin", "Sentinelle assidue", "Capitaine des rituels", "Paladin de la répétition espacée"],
    bonus: () => (mode === "daily" ? 2 : 0)
  }
];

const classGradeThresholds = [0, 180, 480, 900, 1500];

const avatarEvolutions = [
  {
    minLevel: 1,
    name: "Éveil I",
    title: { homme: "Apprenti du Grimoire", femme: "Apprentie du Grimoire" },
    src: { homme: "./assets/avatar-healer.png", femme: "./assets/avatar-female-tier-1.png" },
    tier: "tier-1"
  },
  {
    minLevel: 5,
    name: "Éveil II",
    title: { homme: "Scribe éveillé", femme: "Scribe éveillée" },
    src: { homme: "./assets/avatar-tier-5.png", femme: "./assets/avatar-female-tier-5.png" },
    tier: "tier-5"
  },
  {
    minLevel: 10,
    name: "Éveil III",
    title: { homme: "Mage lexicographe", femme: "Mage lexicographe" },
    src: { homme: "./assets/avatar-tier-10.png", femme: "./assets/avatar-female-tier-10.png" },
    tier: "tier-10"
  },
  {
    minLevel: 15,
    name: "Éveil IV",
    title: { homme: "Maître du Codex", femme: "Maîtresse du Codex" },
    src: { homme: "./assets/avatar-tier-15.png", femme: "./assets/avatar-female-tier-15.png" },
    tier: "tier-15"
  },
  {
    minLevel: 20,
    name: "Éveil V",
    title: { homme: "Gardien légendaire", femme: "Gardienne légendaire" },
    src: { homme: "./assets/avatar-tier-20.png", femme: "./assets/avatar-female-tier-20.png" },
    tier: "tier-20"
  }
];

const rpgTitles = [
  { min: 1, name: "Apprenti du Grimoire" },
  { min: 3, name: "Éclaireur des signes" },
  { min: 6, name: "Chevalier du raisonnement" },
  { min: 10, name: "Mage du lexique" },
  { min: 15, name: "Gardien du Wiktionnaire" }
];

const zoneDefinitions = [
  {
    name: "Forêt des Noms",
    sigil: "FN",
    categories: ["Noms communs"]
  },
  {
    name: "Forge des Verbes",
    sigil: "FV",
    categories: ["Verbes"]
  },
  {
    name: "Galerie des Adjectifs",
    sigil: "GA",
    categories: ["Adjectifs"]
  },
  {
    name: "Tour des Adverbes",
    sigil: "TA",
    categories: ["Adverbes"]
  },
  {
    name: "Marché des Locutions",
    sigil: "ML",
    categories: ["Locutions", "Proverbes et expressions"]
  },
  {
    name: "Arène des Interjections",
    sigil: "AI",
    categories: ["Interjections"]
  }
];

const addDays = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const normalize = (value) =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const clone = (value) => JSON.parse(JSON.stringify(value));

function createCards() {
  return Object.fromEntries(
    terms.map((term) => [
      term.term,
      { level: 0, due: todayKey(), correct: 0, wrong: 0, lastSeen: "" }
    ])
  );
}

function createDefaultState() {
  return {
    score: 0,
    xp: 0,
    streak: 0,
    combo: 0,
    bestCombo: 0,
    lastVisit: "",
    daily: { date: todayKey(), correct: 0, comboMax: 0, reviews: 0, themes: {}, claimedQuests: [] },
    rpg: { classId: "scribe", gender: "homme", focus: 100 },
    badges: [],
    hallOfFame: [],
    players: [],
    activePlayerIndex: 0,
    cards: createCards()
  };
}

let state = loadState();
let mode = "daily";
let questionMode = "classic";
let selectedCategory = "all";
let selectedZone = null;
let current = null;
let currentQuestion = null;
let activeChallenge = null;
let locked = false;

const scoreEl = document.querySelector("#score");
const xpEl = document.querySelector("#xp");
const streakEl = document.querySelector("#streak");
const comboEl = document.querySelector("#combo");
const dueCountEl = document.querySelector("#dueCount");
const rankLineEl = document.querySelector("#rankLine");
const dailyGoalTextEl = document.querySelector("#dailyGoalText");
const dailyGoalBarEl = document.querySelector("#dailyGoalBar");
const badgesEl = document.querySelector("#badges");
const categoryEl = document.querySelector("#category");
const levelEl = document.querySelector("#level");
const activePlayerEl = document.querySelector("#activePlayer");
const questionCardEl = document.querySelector(".question-card");
const definitionEl = document.querySelector("#definition");
const hintEl = document.querySelector("#hint");
const feedbackEl = document.querySelector("#feedback");
const answerEl = document.querySelector("#answer");
const answerForm = document.querySelector("#answerForm");
const hintButton = document.querySelector("#hintButton");
const skipButton = document.querySelector("#skipButton");
const saveHallButton = document.querySelector("#saveHallButton");
const modeButtons = document.querySelectorAll(".mode");
const questionModeButtons = document.querySelectorAll(".question-mode");
const optionsPanelEl = document.querySelector("#optionsPanel");
const learningFeedbackEl = document.querySelector("#learningFeedback");
const themeFilterEl = document.querySelector("#themeFilter");
const playerForm = document.querySelector("#playerForm");
const playerNameEl = document.querySelector("#playerName");
const playersListEl = document.querySelector("#playersList");
const hallOfFameEl = document.querySelector("#hallOfFame");
const generateChallengeButton = document.querySelector("#generateChallengeButton");
const challengeCodeEl = document.querySelector("#challengeCode");
const startChallengeButton = document.querySelector("#startChallengeButton");
const exportHallButton = document.querySelector("#exportHallButton");
const importHallInput = document.querySelector("#importHallInput");
const socialFeedbackEl = document.querySelector("#socialFeedback");
const glossarySearchEl = document.querySelector("#glossarySearch");
const glossaryCategoryEl = document.querySelector("#glossaryCategory");
const glossaryCountEl = document.querySelector("#glossaryCount");
const glossaryListEl = document.querySelector("#glossaryList");
const rpgClassEl = document.querySelector("#rpgClass");
const rpgGenderEl = document.querySelector("#rpgGender");
const rpgAvatarFrameEl = document.querySelector("#rpgAvatarFrame");
const rpgAvatarImageEl = document.querySelector("#rpgAvatarImage");
const rpgEvolutionBadgeEl = document.querySelector("#rpgEvolutionBadge");
const rpgTitleEl = document.querySelector("#rpgTitle");
const rpgPerkEl = document.querySelector("#rpgPerk");
const rpgLevelEl = document.querySelector("#rpgLevel");
const rpgXpBarEl = document.querySelector("#rpgXpBar");
const rpgXpTextEl = document.querySelector("#rpgXpText");
const classGradeEl = document.querySelector("#classGrade");
const classGradeBarEl = document.querySelector("#classGradeBar");
const classGradeTextEl = document.querySelector("#classGradeText");
const focusValueEl = document.querySelector("#focusValue");
const focusBarEl = document.querySelector("#focusBar");
const skillPointsEl = document.querySelector("#skillPoints");
const questRewardLineEl = document.querySelector("#questRewardLine");
const questListEl = document.querySelector("#questList");
const zoneSummaryEl = document.querySelector("#zoneSummary");
const zoneMapEl = document.querySelector("#zoneMap");

function loadState() {
  const base = createDefaultState();
  const saved = localStorage.getItem(storageKey);
  if (!saved) return base;

  try {
    const parsed = JSON.parse(saved);
    const cards = { ...base.cards };
    Object.entries(parsed.cards ?? {}).forEach(([term, card]) => {
      if (cards[term]) cards[term] = { ...cards[term], ...card };
    });

    return {
      ...base,
      ...parsed,
      xp: parsed.xp ?? parsed.score ?? 0,
      combo: parsed.combo ?? 0,
      bestCombo: parsed.bestCombo ?? 0,
      daily: {
        ...base.daily,
        ...(parsed.daily ?? {}),
        themes: { ...base.daily.themes, ...(parsed.daily?.themes ?? {}) },
        claimedQuests: Array.isArray(parsed.daily?.claimedQuests) ? parsed.daily.claimedQuests : []
      },
      rpg: { ...base.rpg, ...(parsed.rpg ?? {}) },
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      hallOfFame: Array.isArray(parsed.hallOfFame) ? parsed.hallOfFame : [],
      players: Array.isArray(parsed.players) ? parsed.players : [],
      activePlayerIndex: parsed.activePlayerIndex ?? 0,
      cards
    };
  } catch {
    return base;
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function ensureDailyState() {
  const today = todayKey();
  if (state.daily.date !== today) {
    state.daily = { date: today, correct: 0, comboMax: 0, reviews: 0, themes: {}, claimedQuests: [] };
  }
}

function updateDailyVisit() {
  ensureDailyState();
  const today = todayKey();
  if (state.lastVisit === today) return;

  if (!state.lastVisit) {
    state.streak = 1;
  } else {
    const previous = new Date(state.lastVisit);
    const now = new Date(today);
    const elapsed = Math.round((now - previous) / 86400000);
    state.streak = elapsed === 1 ? state.streak + 1 : 1;
  }

  state.lastVisit = today;
  adjustFocus(25);
  saveState();
}

function totalCorrect() {
  return Object.values(state.cards).reduce((sum, card) => sum + (card.correct ?? 0), 0);
}

function masteredCount() {
  return Object.values(state.cards).filter((card) => card.level >= 4).length;
}

function exploredThemesCount() {
  const explored = new Set(
    terms
      .filter((term) => (state.cards[term.term]?.correct ?? 0) > 0)
      .map((term) => term.category)
  );
  return explored.size;
}

function currentRank() {
  return ranks.reduce((best, rank) => (state.xp >= rank.min ? rank : best), ranks[0]);
}

function nextRank() {
  return ranks.find((rank) => rank.min > state.xp) ?? null;
}

function currentClass() {
  return rpgClasses.find((item) => item.id === state.rpg.classId) ?? rpgClasses[0];
}

function rpgLevel() {
  const level = Math.floor(Math.sqrt(state.xp / 70)) + 1;
  const currentFloor = Math.pow(level - 1, 2) * 70;
  const nextFloor = Math.pow(level, 2) * 70;
  const progress = Math.max(0, Math.min(1, (state.xp - currentFloor) / (nextFloor - currentFloor)));
  return { level, currentFloor, nextFloor, progress };
}

function currentAvatarEvolution() {
  const { level } = rpgLevel();
  return avatarEvolutions.reduce(
    (best, evolution) => (level >= evolution.minLevel ? evolution : best),
    avatarEvolutions[0]
  );
}

function avatarGender() {
  return state.rpg.gender === "femme" ? "femme" : "homme";
}

function rpgTitle() {
  const { level } = rpgLevel();
  return rpgTitles.reduce((best, title) => (level >= title.min ? title : best), rpgTitles[0]).name;
}

function classGrade() {
  const chosenClass = currentClass();
  let index = 0;
  classGradeThresholds.forEach((threshold, thresholdIndex) => {
    if (state.xp >= threshold) index = thresholdIndex;
  });

  const currentFloor = classGradeThresholds[index];
  const nextFloor = classGradeThresholds[index + 1] ?? null;
  const progress = nextFloor ? (state.xp - currentFloor) / (nextFloor - currentFloor) : 1;

  return {
    index,
    name: chosenClass.grades[index] ?? chosenClass.grades.at(-1),
    nextName: nextFloor ? chosenClass.grades[index + 1] : null,
    nextFloor,
    progress: Math.max(0, Math.min(1, progress))
  };
}

function skillPoints() {
  return Math.max(0, rpgLevel().level - 1 + Math.floor(state.badges.length / 3));
}

function adjustFocus(delta) {
  state.rpg.focus = Math.max(0, Math.min(100, (state.rpg.focus ?? 100) + delta));
}

function recordThemeProgress(term) {
  state.daily.themes[term.category] = (state.daily.themes[term.category] ?? 0) + 1;
}

function questDefinitions() {
  const maxThemeRun = Math.max(0, ...Object.values(state.daily.themes ?? {}));
  return [
    {
      id: "daily-correct",
      name: "Patrouille du grimoire",
      description: "Révéler 5 termes aujourd'hui.",
      progress: state.daily.correct,
      target: dailyGoal,
      reward: 25
    },
    {
      id: "combo-three",
      name: "Chaîne de clairvoyance",
      description: "Atteindre une chaîne de 3 révélations.",
      progress: state.daily.comboMax ?? 0,
      target: 3,
      reward: 15
    },
    {
      id: "theme-run",
      name: "Exploration de région",
      description: "Réussir 3 cartes dans une même région lexicale.",
      progress: maxThemeRun,
      target: 3,
      reward: 20
    },
    {
      id: "review-duty",
      name: "Chasse aux ombres",
      description: "Traiter 5 cartes dans les rituels quotidiens.",
      progress: state.daily.reviews ?? 0,
      target: 5,
      reward: 20
    }
  ];
}

function updateQuestRewards() {
  const completed = [];
  questDefinitions().forEach((quest) => {
    const done = quest.progress >= quest.target;
    const alreadyClaimed = state.daily.claimedQuests.includes(quest.id);
    if (done && !alreadyClaimed) {
      state.daily.claimedQuests.push(quest.id);
      awardPoints(quest.reward);
      adjustFocus(8);
      completed.push(`${quest.name} +${quest.reward} XP`);
    }
  });
  return completed;
}

function animateQuestion(outcome) {
  questionCardEl.classList.remove("answer-success", "answer-error");
  window.setTimeout(() => {
    questionCardEl.classList.add(outcome === "success" ? "answer-success" : "answer-error");
  }, 0);
}

function zoneProgress(zone) {
  const zoneTerms = terms.filter((term) => zone.categories.includes(term.category));
  const correct = zoneTerms.filter((term) => (state.cards[term.term]?.correct ?? 0) > 0).length;
  const mastered = zoneTerms.filter((term) => (state.cards[term.term]?.level ?? 0) >= 4).length;
  const total = zoneTerms.length || 1;
  return {
    total,
    correct,
    mastered,
    progress: correct / total,
    masteredProgress: mastered / total
  };
}

function getActivePlayer() {
  if (!state.players.length) return null;
  state.activePlayerIndex = state.activePlayerIndex % state.players.length;
  return state.players[state.activePlayerIndex];
}

function advancePlayer() {
  if (state.players.length > 1) {
    state.activePlayerIndex = (state.activePlayerIndex + 1) % state.players.length;
  }
}

function scheduleNextQuestion(delay = 2600) {
  window.setTimeout(() => {
    if (activeChallenge && activeChallenge.index >= activeChallenge.termNames.length) {
      finishChallenge();
      return;
    }
    if (!activeChallenge) advancePlayer();
    renderQuestion();
  }, delay);
}

function advanceChallengeProgress() {
  if (!activeChallenge) return;
  activeChallenge.index += 1;
}

function finishChallenge() {
  const challenge = activeChallenge;
  const playerIndex = state.players.findIndex((player) => player.id === challenge.playerId);
  if (playerIndex >= 0) state.activePlayerIndex = playerIndex;
  const player = playerIndex >= 0 ? state.players[playerIndex] : getActivePlayer();
  const score = Math.max(0, (player?.score ?? state.score) - challenge.scoreStart);
  socialFeedbackEl.textContent = `Défi terminé : ${score} points marqués sur ${challenge.termNames.length} runes. Tu peux graver ton score au Panthéon.`;
  activeChallenge = null;
  locked = false;
  feedbackEl.textContent = "Défi terminé. Lance un nouveau défi ou reprends l'exploration.";
  feedbackEl.className = "feedback success";
  renderAllExceptQuestion();
}

function encodeChallenge(payload) {
  const json = JSON.stringify(payload);
  return btoa(unescape(encodeURIComponent(json)));
}

function decodeChallenge(code) {
  const json = decodeURIComponent(escape(atob(code.trim())));
  return JSON.parse(json);
}

function generateChallengeCode() {
  const challengeTerms = shuffle(termsForCategory()).slice(0, 10).map((term) => term.term);
  return encodeChallenge({
    type: "codex-wiktionary-challenge",
    version: 1,
    createdAt: todayKey(),
    questionMode,
    termNames: challengeTerms
  });
}

function startChallengeFromCode(code) {
  const payload = decodeChallenge(code);
  if (payload.type !== "codex-wiktionary-challenge" || !Array.isArray(payload.termNames)) {
    throw new Error("Code de défi invalide.");
  }

  const validTerms = payload.termNames.filter((name) => findTermByName(name));
  if (!validTerms.length) throw new Error("Aucun terme valide dans ce défi.");

  const player = getActivePlayer();
  activeChallenge = {
    termNames: validTerms.slice(0, 20),
    index: 0,
    scoreStart: player?.score ?? state.score,
    playerId: player?.id ?? ""
  };
  if (payload.questionMode) {
    questionMode = payload.questionMode;
    questionModeButtons.forEach((item) => item.classList.toggle("active", item.dataset.questionMode === questionMode));
  }
  socialFeedbackEl.textContent = `Défi lancé : ${activeChallenge.termNames.length} runes, mode ${questionMode}.`;
  renderQuestion();
}

function exportHallOfFame() {
  const payload = {
    type: "codex-wiktionary-hall-of-fame",
    version: 1,
    exportedAt: new Date().toISOString(),
    hallOfFame: state.hallOfFame
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `codex-wiktionary-pantheon-${todayKey()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importHallOfFame(file) {
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const payload = JSON.parse(reader.result);
      if (payload.type !== "codex-wiktionary-hall-of-fame" || !Array.isArray(payload.hallOfFame)) {
        throw new Error("Fichier invalide.");
      }
      state.hallOfFame = [...state.hallOfFame, ...payload.hallOfFame]
        .filter((entry) => entry?.name && Number.isFinite(Number(entry.score)))
        .sort((a, b) => b.score - a.score || (b.xp ?? 0) - (a.xp ?? 0))
        .slice(0, 20);
      saveState();
      renderHallOfFame();
      socialFeedbackEl.textContent = "Panthéon importé et fusionné.";
    } catch (error) {
      socialFeedbackEl.textContent = error.message;
    }
  });
  reader.readAsText(file);
}

function categories() {
  return [...new Set(terms.map((term) => term.category))].sort((a, b) => a.localeCompare(b, "fr"));
}

function termsForCategory(source = terms) {
  if (selectedZone) {
    const zone = zoneDefinitions.find((item) => item.name === selectedZone);
    if (zone) return source.filter((term) => zone.categories.includes(term.category));
  }
  if (selectedCategory === "all") return source;
  return source.filter((term) => term.category === selectedCategory);
}

function dueTerms() {
  const today = todayKey();
  return termsForCategory().filter((term) => state.cards[term.term].due <= today);
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function findTermByName(name) {
  const normalized = normalize(name);
  return terms.find((term) => normalize(term.term) === normalized || term.aliases.some((alias) => normalize(alias) === normalized));
}

function termPoolForOptions(term) {
  const sameCategory = terms.filter((item) => item.category === term.category && item.term !== term.term);
  return sameCategory.length >= 3 ? sameCategory : terms.filter((item) => item.term !== term.term);
}

function optionTermsFor(term, preferred = []) {
  const preferredTerms = preferred
    .map((name) => findTermByName(name))
    .filter((item) => item && item.term !== term.term);
  const pool = termPoolForOptions(term).filter((item) => !preferredTerms.some((preferredTerm) => preferredTerm.term === item.term));
  return shuffle([term, ...preferredTerms.slice(0, 3), ...shuffle(pool).slice(0, 3)]).slice(0, 4);
}

function buildQuestion(term) {
  const modeLabel = {
    classic: "Saisie libre",
    qcm: "QCM",
    vignette: "Exemple",
    reverse: "Mode inversé",
    trap: "Piège pédagogique"
  }[questionMode];

  if (questionMode === "reverse") {
    const optionTerms = optionTermsFor(term);
    return {
      term,
      mode: questionMode,
      prompt: `Quel énoncé définit le terme : ${term.term} ?`,
      label: modeLabel,
      options: optionTerms.map((item) => ({ value: item.term, label: item.definition })),
      correctValue: term.term
    };
  }

  if (questionMode === "vignette") {
    const optionTerms = optionTermsFor(term, term.confusions ?? []);
    const vignette = term.example || `Indice lexical : ${term.definition}`;
    return {
      term,
      mode: questionMode,
      prompt: `Exemple : ${vignette} Quel mot correspond le mieux ?`,
      label: modeLabel,
      options: optionTerms.map((item) => ({ value: item.term, label: item.term })),
      correctValue: term.term
    };
  }

  if (questionMode === "trap") {
    const optionTerms = optionTermsFor(term, term.confusions ?? []);
    return {
      term,
      mode: questionMode,
      prompt: `Piège : ${term.definition}`,
      label: modeLabel,
      options: optionTerms.map((item) => ({ value: item.term, label: item.term })),
      correctValue: term.term
    };
  }

  if (questionMode === "qcm") {
    const optionTerms = optionTermsFor(term);
    return {
      term,
      mode: questionMode,
      prompt: term.definition,
      label: modeLabel,
      options: optionTerms.map((item) => ({ value: item.term, label: item.term })),
      correctValue: term.term
    };
  }

  return {
    term,
    mode: "classic",
    prompt: term.definition,
    label: modeLabel,
    options: [],
    correctValue: term.term
  };
}

function pickTerm() {
  if (activeChallenge) {
    const challengeTerm = findTermByName(activeChallenge.termNames[activeChallenge.index]);
    if (challengeTerm) return challengeTerm;
  }

  const themedTerms = termsForCategory();
  const dailyTerms = dueTerms();
  const source = mode === "daily" && dailyTerms.length ? dailyTerms : themedTerms;
  const weighted = source
    .map((term) => ({ term, weight: 1 + Math.max(0, 4 - state.cards[term.term].level) }))
    .flatMap((item) => Array(item.weight).fill(item.term));

  return weighted[Math.floor(Math.random() * weighted.length)] ?? terms[0];
}

function answerIsCorrect(answer) {
  const normalizedAnswer = normalize(answer);
  return current.aliases.some((alias) => normalize(alias) === normalizedAnswer);
}

function selectedTermExplanation(selected) {
  const selectedTerm = findTermByName(selected);
  if (!selectedTerm || selectedTerm.term === current.term) return "";
  return `<p><strong>Pourquoi ce n'était pas ${escapeHtml(selectedTerm.term)} :</strong> ${escapeHtml(selectedTerm.definition)}</p>`;
}

function renderLearningFeedback({ correct, selected = "" }) {
  const confusions = current.confusions?.length
    ? `<p><strong>À distinguer :</strong> ${escapeHtml(current.confusions.join(", "))}</p>`
    : "";
  const example = current.example
    ? `<p><strong>Exemple :</strong> ${escapeHtml(current.example)}</p>`
    : "";
  const selectedExplanation = correct ? "" : selectedTermExplanation(selected);
  const title = correct ? "Rune scellée" : "Correction pédagogique";

  learningFeedbackEl.hidden = false;
  learningFeedbackEl.innerHTML = `
    <h3>${title}</h3>
    <p><strong>Réponse :</strong> ${escapeHtml(current.term)}</p>
    <p><strong>Définition :</strong> ${escapeHtml(current.definition)}</p>
    ${example}
    ${confusions}
    ${selectedExplanation}
  `;
}

function handleOptionAnswer(value) {
  if (locked) return;
  const isCorrect = normalize(value) === normalize(currentQuestion.correctValue);
  if (isCorrect) {
    renderLearningFeedback({ correct: true, selected: value });
    markCorrect();
  } else {
    renderLearningFeedback({ correct: false, selected: value });
    markWrong(`Pas tout à fait. Tu as choisi : ${value}. La rune attendue était : ${current.term}.`);
  }
}

function renderOptions() {
  if (currentQuestion.mode === "classic") {
    optionsPanelEl.hidden = true;
    optionsPanelEl.innerHTML = "";
    answerForm.hidden = false;
    return;
  }

  answerForm.hidden = true;
  optionsPanelEl.hidden = false;
  optionsPanelEl.innerHTML = currentQuestion.options
    .map((option) => `
      <button class="option-button" type="button" data-value="${escapeHtml(option.value)}">
        ${escapeHtml(option.label)}
      </button>
    `)
    .join("");
}

function updateBadges() {
  const unlocked = new Set(state.badges);
  badgeDefinitions.forEach((badge) => {
    if (badge.condition()) unlocked.add(badge.id);
  });
  state.badges = [...unlocked];
}

function awardPoints(points) {
  const player = getActivePlayer();
  state.score = Math.max(0, state.score + points);
  state.xp = Math.max(0, state.xp + Math.max(0, points));

  if (player) {
    player.score = Math.max(0, (player.score ?? 0) + points);
    player.xp = Math.max(0, (player.xp ?? 0) + Math.max(0, points));
  }
}

function markCorrect() {
  if (locked) return;
  locked = true;

  const card = state.cards[current.term];
  const player = getActivePlayer();
  const nextLevel = Math.min(card.level + 1, intervals.length - 1);
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const comboBonus = state.combo >= 3 ? Math.min(10, state.combo) : 0;
  const classBonus = currentClass().bonus();
  const gained = 10 + card.level * 2 + comboBonus + classBonus;
  const example = current.example ? ` Exemple : ${current.example}` : "";

  card.level = nextLevel;
  card.correct += 1;
  card.lastSeen = todayKey();
  card.due = addDays(intervals[nextLevel]);
  state.daily.correct += 1;
  state.daily.comboMax = Math.max(state.daily.comboMax ?? 0, state.combo);
  if (mode === "daily") state.daily.reviews = (state.daily.reviews ?? 0) + 1;
  recordThemeProgress(current);
  adjustFocus(4);

  if (player) {
    player.correct = (player.correct ?? 0) + 1;
    player.combo = (player.combo ?? 0) + 1;
    player.bestCombo = Math.max(player.bestCombo ?? 0, player.combo);
  }

  awardPoints(gained);
  const questRewards = updateQuestRewards();
  updateBadges();

  animateQuestion("success");
  const playerText = player ? `${player.name} révèle une rune : ` : "Rune révélée : ";
  const comboText = comboBonus ? ` Chaîne de clairvoyance +${comboBonus}.` : "";
  const classText = classBonus ? ` Sceau ${currentClass().name} +${classBonus}.` : "";
  const questText = questRewards.length ? ` Contrat honoré : ${questRewards.join(", ")}.` : "";
  feedbackEl.textContent = `${playerText}${current.term}. +${gained} XP.${comboText}${classText}${questText} Le terme reviendra dans ${intervals[nextLevel]} jour(s).${example}`;
  feedbackEl.className = "feedback success";
  saveState();
  renderAllExceptQuestion();
  advanceChallengeProgress();
  scheduleNextQuestion();
}

function markWrong(message, shouldAdvance = true) {
  if (locked) return;
  locked = true;

  const card = state.cards[current.term];
  const player = getActivePlayer();
  const confusions = current.confusions?.length
    ? ` À distinguer de : ${current.confusions.join(", ")}.`
    : "";

  card.level = Math.max(0, card.level - 1);
  card.wrong += 1;
  card.lastSeen = todayKey();
  card.due = addDays(1);
  state.combo = 0;
  if (mode === "daily") state.daily.reviews = (state.daily.reviews ?? 0) + 1;
  adjustFocus(-12);

  if (player) {
    player.wrong = (player.wrong ?? 0) + 1;
    player.combo = 0;
  }

  awardPoints(-2);
  const questRewards = updateQuestRewards();
  updateBadges();

  animateQuestion("error");
  const playerText = player ? `${player.name} affronte la brume : ` : "La brume persiste : ";
  const questText = questRewards.length ? ` Quête terminée : ${questRewards.join(", ")}.` : "";
  feedbackEl.textContent = `${playerText}${message}${confusions}${questText}`;
  feedbackEl.className = "feedback error";
  saveState();
  renderAllExceptQuestion();
  if (shouldAdvance) {
    advanceChallengeProgress();
    scheduleNextQuestion(3200);
  }
}

function saveCurrentScoreToHallOfFame() {
  const player = getActivePlayer();
  const entry = {
    name: player?.name || "Solo",
    score: player?.score ?? state.score,
    xp: player?.xp ?? state.xp,
    date: todayKey()
  };

  state.hallOfFame = [...state.hallOfFame, entry]
    .sort((a, b) => b.score - a.score || b.xp - a.xp)
    .slice(0, 10);
  saveState();
  renderHallOfFame();
  feedbackEl.textContent = `${entry.name} est gravé au Panthéon avec ${entry.score} écus.`;
  feedbackEl.className = "feedback success";
}

function renderStats() {
  const rank = currentRank();
  const next = nextRank();
  scoreEl.textContent = state.score;
  xpEl.textContent = state.xp;
  streakEl.textContent = state.streak;
  comboEl.textContent = state.combo;
  dueCountEl.textContent = dueTerms().length;
  rankLineEl.textContent = next
    ? `${rank.name} • ${next.min - state.xp} XP avant ${next.name}`
    : `${rank.name} • rang légendaire`;
}

function renderDailyGoal() {
  const progress = Math.min(1, state.daily.correct / dailyGoal);
  dailyGoalTextEl.textContent = `${Math.min(state.daily.correct, dailyGoal)} / ${dailyGoal} révélations`;
  dailyGoalBarEl.style.width = `${progress * 100}%`;
}

function renderBadges() {
  badgesEl.innerHTML = badgeDefinitions
    .map((badge) => {
      const unlocked = state.badges.includes(badge.id);
      return `<span class="badge ${unlocked ? "unlocked" : ""}">${escapeHtml(badge.name)}</span>`;
    })
    .join("");
}

function renderRpg() {
  const level = rpgLevel();
  const xpToNext = Math.max(0, Math.ceil(level.nextFloor - state.xp));
  const chosenClass = currentClass();
  const grade = classGrade();
  const avatar = currentAvatarEvolution();
  const gender = avatarGender();
  const focus = state.rpg.focus ?? 100;

  rpgGenderEl.value = gender;
  rpgAvatarImageEl.src = avatar.src[gender];
  rpgAvatarFrameEl.className = `rpg-avatar ${avatar.tier}`;
  rpgEvolutionBadgeEl.textContent = avatar.name;
  rpgTitleEl.textContent = rpgTitle();
  rpgClassEl.value = chosenClass.id;
  rpgPerkEl.textContent = chosenClass.perk;
  rpgLevelEl.textContent = `Niveau ${level.level} • ${avatar.title[gender]}`;
  rpgXpBarEl.style.width = `${level.progress * 100}%`;
  rpgXpTextEl.textContent = `${xpToNext} XP avant le prochain niveau`;
  classGradeEl.textContent = `${chosenClass.name} • ${grade.name}`;
  classGradeBarEl.style.width = `${grade.progress * 100}%`;
  classGradeTextEl.textContent = grade.nextFloor
    ? `${Math.max(0, grade.nextFloor - state.xp)} XP avant ${grade.nextName}`
    : "Grade légendaire atteint";
  focusValueEl.textContent = `Mana mental ${focus}%`;
  focusBarEl.style.width = `${focus}%`;
  skillPointsEl.textContent = `${skillPoints()} rune${skillPoints() > 1 ? "s" : ""} de compétence`;
}

function renderQuests() {
  const quests = questDefinitions();
  questRewardLineEl.textContent = `${state.daily.claimedQuests.length} / ${quests.length} contrat${state.daily.claimedQuests.length > 1 ? "s" : ""} honoré${state.daily.claimedQuests.length > 1 ? "s" : ""}`;
  questListEl.innerHTML = quests
    .map((quest) => {
      const done = quest.progress >= quest.target;
      const claimed = state.daily.claimedQuests.includes(quest.id);
      const progress = Math.min(1, quest.progress / quest.target);
      return `
        <div class="quest ${done ? "done" : ""}">
          <div>
            <strong>${escapeHtml(quest.name)}</strong>
            <span>${escapeHtml(quest.description)}</span>
          </div>
          <small>${Math.min(quest.progress, quest.target)} / ${quest.target} • +${quest.reward} XP ${claimed ? "obtenus" : ""}</small>
          <div class="progress-track" aria-hidden="true"><span style="width: ${progress * 100}%"></span></div>
        </div>
      `;
    })
    .join("");
}

function renderZones() {
  const exploredZones = zoneDefinitions.filter((zone) => zoneProgress(zone).correct > 0).length;
  zoneSummaryEl.textContent = `${exploredZones} / ${zoneDefinitions.length} contrée${exploredZones > 1 ? "s" : ""} explorée${exploredZones > 1 ? "s" : ""}`;
  zoneMapEl.innerHTML = zoneDefinitions
    .map((zone) => {
      const progress = zoneProgress(zone);
      const active = selectedZone === zone.name ? "active" : "";
      return `
        <button class="zone ${active}" type="button" data-zone="${escapeHtml(zone.name)}">
          <span class="zone-sigil">${escapeHtml(zone.sigil)}</span>
          <span class="zone-text">
            <strong>${escapeHtml(zone.name)}</strong>
            <span>${progress.correct} / ${progress.total} runes vues • ${progress.mastered} scellées</span>
          </span>
          <div class="progress-track" aria-hidden="true"><span style="width: ${progress.progress * 100}%"></span></div>
        </button>
      `;
    })
    .join("");
}

function renderQuestion() {
  locked = false;
  current = pickTerm();
  currentQuestion = buildQuestion(current);
  const card = state.cards[current.term];
  const player = getActivePlayer();

  questionCardEl.classList.remove("answer-success", "answer-error");
  categoryEl.textContent = `${current.category} • ${currentQuestion.label}`;
  levelEl.textContent = `Cercle ${card.level + 1}`;
  activePlayerEl.textContent = player
    ? `Tour de ${player.name} • ${player.score ?? 0} écus`
    : "Aventurier solo";
  definitionEl.textContent = currentQuestion.prompt;
  hintEl.hidden = true;
  hintEl.textContent = current.hint;
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";
  learningFeedbackEl.hidden = true;
  learningFeedbackEl.innerHTML = "";
  answerEl.value = "";
  renderOptions();
  if (!answerForm.hidden) answerEl.focus();
  renderAllExceptQuestion();
}

function renderPlayers() {
  if (!state.players.length) {
    playersListEl.innerHTML = `<p class="empty">Aventurier solo actif. Recrute une compagnie pour jouer chacun son tour.</p>`;
    activePlayerEl.textContent = "Aventurier solo";
    return;
  }

  playersListEl.innerHTML = state.players
    .map((player, index) => {
      const active = index === state.activePlayerIndex ? "active" : "";
      return `
        <div class="player ${active}">
          <button type="button" data-action="activate" data-id="${player.id}">
            <strong>${escapeHtml(player.name)}</strong>
            <span>${player.score ?? 0} écus • chaîne ${player.combo ?? 0}</span>
          </button>
          <button class="remove-player" type="button" data-action="remove" data-id="${player.id}">×</button>
        </div>
      `;
    })
    .join("");
}

function renderHallOfFame() {
  if (!state.hallOfFame.length) {
    hallOfFameEl.innerHTML = `<li class="empty">Aucune légende gravée.</li>`;
    return;
  }

  hallOfFameEl.innerHTML = state.hallOfFame
    .map((entry) => `
      <li>
        <strong>${escapeHtml(entry.name)}</strong>
        <span>${entry.score} écus • ${entry.date}</span>
      </li>
    `)
    .join("");
}

function renderGlossary() {
  const search = normalize(glossarySearchEl.value);
  const category = glossaryCategoryEl.value;
  const filtered = terms.filter((term) => {
    const inCategory = category === "all" || term.category === category;
    const haystack = normalize([
      term.term,
      term.category,
      term.definition,
      term.hint,
      term.example,
      ...(term.aliases ?? []),
      ...(term.confusions ?? [])
    ].join(" "));
    return inCategory && (!search || haystack.includes(search));
  });

  glossaryCountEl.textContent = `${filtered.length} terme${filtered.length > 1 ? "s" : ""}`;
  glossaryListEl.innerHTML = filtered
    .map((term) => {
      const confusions = term.confusions?.length
        ? `<p><strong>À distinguer :</strong> ${escapeHtml(term.confusions.join(", "))}</p>`
        : "";
      const example = term.example ? `<p><strong>Exemple :</strong> ${escapeHtml(term.example)}</p>` : "";
      return `
        <article class="glossary-item">
          <div>
            <h3>${escapeHtml(term.term)}</h3>
            <span>${escapeHtml(term.category)}</span>
          </div>
          <p>${escapeHtml(term.definition)}</p>
          ${example}
          ${confusions}
        </article>
      `;
    })
    .join("");
}

function renderAllExceptQuestion() {
  renderStats();
  renderDailyGoal();
  renderBadges();
  renderRpg();
  renderQuests();
  renderZones();
  renderPlayers();
  renderHallOfFame();
}

function populateCategorySelects() {
  const categoryOptions = categories()
    .map((category) => {
      const count = terms.filter((term) => term.category === category).length;
      return `<option value="${escapeHtml(category)}">${escapeHtml(category)} (${count})</option>`;
    })
    .join("");

  const allOption = `<option value="all">Toutes les régions (${terms.length})</option>`;
  themeFilterEl.innerHTML = allOption + categoryOptions;
  glossaryCategoryEl.innerHTML = allOption + categoryOptions;
}

function populateRpgClassSelect() {
  rpgClassEl.innerHTML = rpgClasses
    .map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`)
    .join("");
  rpgClassEl.value = state.rpg.classId;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

answerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (locked) return;

  const answer = answerEl.value;
  if (!answer.trim()) {
    feedbackEl.textContent = "Inscris un terme dans le grimoire avant de révéler la rune.";
    feedbackEl.className = "feedback error";
    return;
  }

  if (answerIsCorrect(answer)) {
    renderLearningFeedback({ correct: true, selected: answer });
    markCorrect();
  } else {
    renderLearningFeedback({ correct: false, selected: answer });
    markWrong(`Pas tout à fait. La rune attendue était : ${current.term}. Le terme reviendra demain.`);
  }
});

optionsPanelEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-value]");
  if (!button) return;
  handleOptionAnswer(button.dataset.value);
});

hintButton.addEventListener("click", () => {
  if (locked) return;
  const player = getActivePlayer();
  hintEl.hidden = false;
  adjustFocus(-3);
  awardPoints(-1);
  saveState();
  renderAllExceptQuestion();
  feedbackEl.textContent = player ? `${player.name} consulte l'oracle : -1 écu.` : "Oracle consulté : -1 écu.";
  feedbackEl.className = "feedback";
});

skipButton.addEventListener("click", () => {
  markWrong(`La rune était : ${current.term}. Elle retourne dans les ombres et reviendra demain.`);
});

saveHallButton.addEventListener("click", saveCurrentScoreToHallOfFame);

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    mode = button.dataset.mode;
    activeChallenge = null;
    modeButtons.forEach((item) => item.classList.toggle("active", item === button));
    renderQuestion();
  });
});

questionModeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    questionMode = button.dataset.questionMode;
    activeChallenge = null;
    questionModeButtons.forEach((item) => item.classList.toggle("active", item === button));
    renderQuestion();
  });
});

generateChallengeButton.addEventListener("click", () => {
  challengeCodeEl.value = generateChallengeCode();
  socialFeedbackEl.textContent = "Défi créé : envoie ce code à ton pote pour jouer les mêmes 10 runes.";
});

startChallengeButton.addEventListener("click", () => {
  try {
    startChallengeFromCode(challengeCodeEl.value);
  } catch (error) {
    socialFeedbackEl.textContent = error.message || "Impossible de lancer ce défi.";
  }
});

exportHallButton.addEventListener("click", exportHallOfFame);

importHallInput.addEventListener("change", () => {
  const file = importHallInput.files?.[0];
  if (file) importHallOfFame(file);
  importHallInput.value = "";
});

themeFilterEl.addEventListener("change", () => {
  selectedCategory = themeFilterEl.value;
  selectedZone = null;
  activeChallenge = null;
  renderQuestion();
});

glossarySearchEl.addEventListener("input", renderGlossary);
glossaryCategoryEl.addEventListener("change", renderGlossary);

rpgClassEl.addEventListener("change", () => {
  state.rpg.classId = rpgClassEl.value;
  saveState();
  renderRpg();
});

rpgGenderEl.addEventListener("change", () => {
  state.rpg.gender = rpgGenderEl.value;
  saveState();
  renderRpg();
});

zoneMapEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-zone]");
  if (!button) return;
  selectedZone = selectedZone === button.dataset.zone ? null : button.dataset.zone;
  selectedCategory = "all";
  activeChallenge = null;
  themeFilterEl.value = "all";
  renderQuestion();
});

playerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = playerNameEl.value.trim();
  if (!name) return;

  state.players.push({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name,
    score: 0,
    xp: 0,
    correct: 0,
    wrong: 0,
    combo: 0,
    bestCombo: 0
  });
  if (state.players.length === 1) state.activePlayerIndex = 0;
  playerNameEl.value = "";
  saveState();
  renderQuestion();
});

playersListEl.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const { action, id } = button.dataset;
  const index = state.players.findIndex((player) => player.id === id);
  if (index < 0) return;

  if (action === "activate") {
    state.activePlayerIndex = index;
  }

  if (action === "remove") {
    state.players.splice(index, 1);
    state.activePlayerIndex = Math.min(state.activePlayerIndex, Math.max(0, state.players.length - 1));
  }

  saveState();
  renderQuestion();
});

updateDailyVisit();
populateCategorySelects();
populateRpgClassSelect();
updateBadges();
renderQuestion();
renderGlossary();
