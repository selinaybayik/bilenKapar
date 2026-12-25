import { EMOJI_QUESTIONS } from "../data/emojiQuestions";

// Her kategorideki 40 soru için V1.0 dağılımı: 10 kolay, 15 orta, 10 zor, 5 çok zor
export function getQuestionDifficulty(question) {
  if (question.difficulty) return question.difficulty;
  const catQuestions = EMOJI_QUESTIONS.filter(
    (q) => q.category === question.category
  );
  const idx = catQuestions.findIndex((q) => q.id === question.id);
  const ratio = catQuestions.length ? idx / catQuestions.length : 0;

  if (ratio < 0.25) return "easy";
  if (ratio < 0.625) return "medium";
  if (ratio < 0.875) return "hard";
  return "very_hard";
}

// Hedef puana göre tur aşamaları
const STAGE_PLANS = {
  5: { easy: 1, medium: 2, hard: 1, very_hard: 1 },
  7: { easy: 2, medium: 2, hard: 2, very_hard: 1 },
  10: { easy: 2, medium: 3, hard: 3, very_hard: 2 },
  15: { easy: 3, medium: 4, hard: 5, very_hard: 3 },
};

export function getDifficultyForRound(targetScore, roundIndex) {
  const plan = STAGE_PLANS[targetScore] || STAGE_PLANS[10];
  const easyEnd = plan.easy;
  const mediumEnd = easyEnd + plan.medium;
  const hardEnd = mediumEnd + plan.hard;

  if (roundIndex < easyEnd) return "easy";
  if (roundIndex < mediumEnd) return "medium";
  if (roundIndex < hardEnd) return "hard";
  return "very_hard";
}

// Nadir sürpriz soru seçimi (son 3 soruda bonus çıktıysa bekleme uygulanır)
const BONUS_TYPES = ["golden", "lightning", "mystery", "hint_hunt"];

export function rollBonusType(roundIndex, lastBonusRound) {
  // İlk soru normal olsun
  if (roundIndex === 0) return null;
  // Son 3 soruda bonus çıktıysa yeni bonus çıkmasın
  if (lastBonusRound !== null && roundIndex - lastBonusRound <= 3) {
    return null;
  }
  // Yaklaşık 5–7 soruda bir (%18 olasılık)
  if (Math.random() < 0.18) {
    return BONUS_TYPES[Math.floor(Math.random() * BONUS_TYPES.length)];
  }
  return null;
}

const CATEGORY_PROMPTS = {
  "film-dizi": "Bu hangi film veya dizi?",
  sehir: "Bu hangi şehir?",
  deyim: "Bu hangi deyim veya atasözü?",
  yemek: "Bu hangi yemek veya tatlı?",
  sarki: "Bu hangi şarkı?",
};

export function pickNextRoundQuestion({
  categoryId = "karisik",
  targetScore = 10,
  roundIndex = 0,
  usedIds = [],
  lastBonusRound = null,
}) {
  const difficulty = getDifficultyForRound(targetScore, roundIndex);

  const byCategory =
    categoryId === "karisik"
      ? EMOJI_QUESTIONS
      : EMOJI_QUESTIONS.filter((q) => q.category === categoryId);

  const unusedInCategory = byCategory.filter((q) => !usedIds.includes(q.id));
  const poolBase = unusedInCategory.length > 0 ? unusedInCategory : byCategory;

  const sameDifficulty = poolBase.filter(
    (q) => getQuestionDifficulty(q) === difficulty
  );
  const finalPool = sameDifficulty.length > 0 ? sameDifficulty : poolBase;

  const selected = finalPool[Math.floor(Math.random() * finalPool.length)];
  const bonusType = rollBonusType(roundIndex, lastBonusRound);

  return {
    ...selected,
    difficulty,
    bonusType,
    prompt: CATEGORY_PROMPTS[selected.category] || "Bu ne?",
  };
}