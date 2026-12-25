import React, { useEffect, useMemo, useRef, useState } from "react";
import { speakNese, stopNese, warmUpVoices } from "../../lib/voice";
import {
  playBuzzSfx,
  playCorrectSfx,
  playTickSfx,
  playWrongSfx,
} from "../../lib/sfx";
import { EMOJI_QUESTIONS, isCorrectGuess } from "../../data/emojiQuestions";
import { pickNextRoundQuestion } from "../../services/questionService";
import {
  claimBuzzerRpc,
  updatePlayer,
  updateRoom,
} from "../../services/roomService";
import StudioBackdrop from "../common/StudioBackdrop";

const DIFFICULTY_META = {
  easy: { label: "KOLAY SEVİYE", time: 60, cls: "easy" },
  medium: { label: "ORTA SEVİYE", time: 60, cls: "medium" },
  hard: { label: "ZOR SEVİYE", time: 60, cls: "hard" },
  very_hard: { label: "ÇOK ZOR SEVİYE", time: 60, cls: "very-hard" },
};

const BONUS_META = {
  golden: { label: "ALTIN SORU · +2 PUAN", points: 2, time: null },
  lightning: { label: "ŞİMŞEK SORUSU · 20 SN · +2 PUAN", points: 2, time: 20 },
  mystery: { label: "GİZEMLİ BONUS · +1 PUAN", points: 1, time: null },
  hint_hunt: { label: "İPUCU AVI · +1 PUAN", points: 1, time: null },
};

const CATEGORY_PROMPTS = {
  "film-dizi": "Bu hangi film veya dizi?",
  sehir: "Bu hangi şehir?",
  deyim: "Bu hangi deyim veya atasözü?",
  yemek: "Bu hangi yemek veya tatlı?",
  sarki: "Bu hangi şarkı?",
  kitap: "Bu hangi roman, kitap veya masal?",
  meslek: "Bu hangi meslek?",
  spor: "Bu hangi spor veya terim?",
};

const NESE_LINES = {
  next: [
    "Yeni soru indi! Bakalım parmaklar ne kadar hızlı?",
    "Sahne sizin, emojileri ilk kapan puanı alır!",
    "Dikkat! Bu sefer biraz daha terletebilirim.",
  ],
  correct: [
    "Işık hızında bildin! Helal olsun!",
    "Şov yaptın resmen, puanı kaptın!",
    "İşte bu! Stüdyo alkıştan yıkılıyor!",
  ],
  wrong: [
    "Eee o kadar da değildi sanki… Sıra rakibinde!",
    "Az kaldı ama olmadı! Fırsat diğer tarafa geçti!",
    "Olmadı bee, bakalım rakibin kurtaracak mı?",
  ],
  hint: [
    "Tamam tamam, kıyamadım… minicik bir ipucu verdim!",
    "Biraz yardım ettim ama benden bu kadar!",
  ],
  last5: ["Son beş saniye! Panik başlasın!"],
  bonus: [
    "Oooo sürpriz soru geldi! Puanlar havada uçuşuyor!",
    "Dikkat! Bu soruyu kapan öne fırlar!",
  ],
  reveal: [
    "İkiniz de baktınız kaldınız, doğru cevap ekranda!",
    "Bu tur kimseye yok, doğru cevabı açıyorum!",
  ],
  tie: [
    "Skorlar eşit! Stüdyoda tansiyon yükseliyor!",
    "Kafa kafaya gidiyorsunuz, nefesler tutuldu!",
  ],
};

function pickLine(key) {
  const list = NESE_LINES[key] || NESE_LINES.next;
  return list[Math.floor(Math.random() * list.length)];
}

// Emoji stringini düzgün karakter dizisine böler
function splitEmojis(emojiStr = "") {
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter("tr", { granularity: "grapheme" });
    return [...segmenter.segment(emojiStr)]
      .map((s) => s.segment.trim())
      .filter(Boolean);
  }
  return Array.from(emojiStr).filter((ch) => ch.trim());
}

const CONFETTI_COLORS = ["#fde047", "#f43f5e", "#38bdf8", "#a855f7", "#4ade80", "#fb923c"];

export default function GameScreen({
  room,
  players,
  myPlayer,
  soundEnabled = true,
  onToggleSound,
}) {
  const isHost = myPlayer.role === "p1";
  const p1 = players.find((p) => p.role === "p1");
  const p2 = players.find((p) => p.role === "p2");
  const oppPlayer = players.find((p) => p.id !== myPlayer.id);

  const [guess, setGuess] = useState("");
  const [buzzing, setBuzzing] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [neseTyped, setNeseTyped] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [shakeStage, setShakeStage] = useState(false);
  const [buzzFlash, setBuzzFlash] = useState(false);
  const [streaks, setStreaks] = useState({});

  const lastSpokenRef = useRef("");
  const timeoutHandledRef = useRef(null);
  const lastTickSecRef = useRef(null);
  const lastFeedbackKeyRef = useRef("");
  const inputRef = useRef(null);
  const prevScoresRef = useRef({});

  const baseQuestion = useMemo(() => {
    return (
      EMOJI_QUESTIONS.find((q) => q.id === room.current_question_id) ||
      EMOJI_QUESTIONS[0]
    );
  }, [room.current_question_id]);

  const emojiTokens = useMemo(
    () => splitEmojis(baseQuestion.emojis),
    [baseQuestion.emojis]
  );

  const diffMeta =
    DIFFICULTY_META[room.current_difficulty] || DIFFICULTY_META.medium;
  const bonusMeta = room.current_bonus_type
    ? BONUS_META[room.current_bonus_type]
    : null;
  const totalDuration =
    room.phase === "buzzed" ? 10 : bonusMeta?.time || diffMeta.time;
  const timePercent = Math.max(0, Math.min(100, (timeLeft / totalDuration) * 100));
  const pointsValue = bonusMeta?.points || 1;
  const promptText = CATEGORY_PROMPTS[baseQuestion.category] || "Bu ne?";

  const triedIds = room.tried_player_ids || [];
  const hintIds = room.hint_player_ids || [];
  const isMyTurn =
    room.phase === "buzzed" && room.active_player_id === myPlayer.id;
  const activePlayerObj = players.find((p) => p.id === room.active_player_id);
  const canIBuzz = room.phase === "open" && !triedIds.includes(myPlayer.id);
  const iUsedHint = hintIds.includes(myPlayer.id);
  const autoHintActive = room.current_bonus_type === "hint_hunt";

  const p1Score = p1?.score ?? 0;
  const p2Score = p2?.score ?? 0;
  const leaderId = p1Score === p2Score ? null : p1Score > p2Score ? p1?.id : p2?.id;

  const neseFullText =
    room.nese_text || "Işıklar yandı, Bilen Kapar başlıyor!";

  // Konfeti parçacıkları
  const confettiPieces = useMemo(() => {
    return Array.from({ length: 24 }, (_, idx) => ({
      id: idx,
      left: `${Math.random() * 96 + 2}%`,
      delay: `${Math.random() * 0.25}s`,
      duration: `${1.1 + Math.random() * 0.7}s`,
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      rotate: `${Math.floor(Math.random() * 360)}deg`,
    }));
  }, [showConfetti]);

  useEffect(() => {
    warmUpVoices();
    return () => stopNese();
  }, []);

  // Skor artışından seri (combo) takibi
  useEffect(() => {
    const prev = prevScoresRef.current;
    if (Object.keys(prev).length > 0) {
      const gainedPlayer = players.find((p) => p.score > (prev[p.id] ?? 0));
      if (gainedPlayer) {
        setStreaks((s) => ({
          [gainedPlayer.id]: (s[gainedPlayer.id] || 0) + 1,
        }));
      }
    }
    const nextMap = {};
    players.forEach((p) => {
      nextMap[p.id] = p.score;
    });
    prevScoresRef.current = nextMap;
  }, [p1Score, p2Score]);

  // Doğru/yanlış geri bildirimine göre konfeti, titreme ve SFX
  useEffect(() => {
    if (!room.feedback_text) return;
    const key = `${room.round_index}-${room.phase}-${room.feedback_type}-${room.feedback_text}`;
    if (lastFeedbackKeyRef.current === key) return;
    lastFeedbackKeyRef.current = key;

    if (room.feedback_type === "correct") {
      playCorrectSfx(soundEnabled);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 1800);
    } else if (room.feedback_type === "wrong") {
      playWrongSfx(soundEnabled);
      setShakeStage(true);
      setTimeout(() => setShakeStage(false), 450);
    }
  }, [room.feedback_type, room.feedback_text, room.round_index, room.phase, soundEnabled]);

  // Neşe konuşma balonu daktilo + seslendirme
  useEffect(() => {
    setNeseTyped("");
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setNeseTyped(neseFullText.slice(0, i));
      if (i >= neseFullText.length) clearInterval(timer);
    }, 22);

    if (soundEnabled && neseFullText && lastSpokenRef.current !== neseFullText) {
      lastSpokenRef.current = neseFullText;
      speakNese(neseFullText, { enabled: true });
    }

    return () => clearInterval(timer);
  }, [neseFullText, soundEnabled]);

  useEffect(() => {
    if (isMyTurn && inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
    }
  }, [isMyTurn]);

  // Ortak question_deadline'a göre geri sayım + son 5 sn tık-tık sesi
  useEffect(() => {
    if (room.phase === "reveal" || !room.question_deadline) return;

    lastTickSecRef.current = null;
    const deadlineKey = `${room.round_index}-${room.phase}-${room.question_deadline}`;

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(room.question_deadline).getTime() - Date.now()) / 1000)
      );
      setTimeLeft(remaining);

      if (remaining > 0 && remaining <= 5 && lastTickSecRef.current !== remaining) {
        lastTickSecRef.current = remaining;
        playTickSfx(soundEnabled);
        if (remaining === 5 && soundEnabled) {
          speakNese(pickLine("last5"), { enabled: true });
        }
      }

      if (remaining === 0 && isHost && timeoutHandledRef.current !== deadlineKey) {
        timeoutHandledRef.current = deadlineKey;
        handleTimeout();
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [room.phase, room.question_deadline, room.round_index, isHost, soundEnabled]);

  // Space kısayolu
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === "Space" && canIBuzz && e.target.tagName !== "INPUT") {
        e.preventDefault();
        handleBuzz();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canIBuzz, myPlayer.id]);

  const formattedTime = `00:${String(Math.max(0, timeLeft)).padStart(2, "0")}`;

  async function handleBuzz() {
    if (!canIBuzz || buzzing) return;
    setBuzzing(true);
    playBuzzSfx(soundEnabled);
    setBuzzFlash(true);
    setTimeout(() => setBuzzFlash(false), 320);

    try {
      await claimBuzzerRpc(room.id, myPlayer.id, myPlayer.nickname);
    } catch (err) {
      console.error("Buzz hatası:", err);
    } finally {
      setBuzzing(false);
    }
  }

  async function handleWrongOrTimeout(targetPlayer, reasonText) {
    const nextTried = triedIds.includes(targetPlayer.id)
      ? triedIds
      : [...triedIds, targetPlayer.id];

    await updatePlayer(targetPlayer.id, {
      wrong_count: (targetPlayer.wrong_count || 0) + 1,
    });

    const other = players.find((p) => p.id !== targetPlayer.id);
    if (other && !nextTried.includes(other.id)) {
      await updateRoom(room.id, {
        phase: "buzzed",
        active_player_id: other.id,
        tried_player_ids: nextTried,
        question_deadline: new Date(Date.now() + 10000).toISOString(),
        feedback_type: "wrong",
        feedback_text: `${reasonText} Söz hakkı ${other.nickname} oyuncusuna geçti!`,
        nese_text: pickLine("wrong"),
      });
    } else {
      await updateRoom(room.id, {
        phase: "reveal",
        active_player_id: null,
        tried_player_ids: nextTried,
        question_deadline: null,
        feedback_type: "wrong",
        feedback_text: `İki oyuncu da bilemedi. Doğru cevap: ${baseQuestion.answer}`,
        nese_text: pickLine("reveal"),
      });
    }
  }

  async function handleTimeout() {
    if (room.phase === "open") {
      await updateRoom(room.id, {
        phase: "reveal",
        active_player_id: null,
        question_deadline: null,
        feedback_type: "wrong",
        feedback_text: `Süre doldu! Doğru cevap: ${baseQuestion.answer}`,
        nese_text: pickLine("reveal"),
      });
    } else if (room.phase === "buzzed" && activePlayerObj) {
      await handleWrongOrTimeout(
        activePlayerObj,
        `${activePlayerObj.nickname} süresini doldurdu.`
      );
    }
  }

  async function handleSubmitGuess(e) {
    e.preventDefault();
    if (!isMyTurn || !guess.trim()) return;

    const currentGuess = guess;
    setGuess("");

    if (isCorrectGuess(currentGuess, baseQuestion)) {
      const newScore = (myPlayer.score || 0) + pointsValue;
      await updatePlayer(myPlayer.id, {
        score: newScore,
        correct_count: (myPlayer.correct_count || 0) + 1,
      });

      const oppScore = oppPlayer?.score || 0;
      if (newScore >= room.target_score) {
        await updateRoom(room.id, {
          status: "finished",
          phase: "reveal",
          winner_id: myPlayer.id,
          question_deadline: null,
          feedback_type: "correct",
          feedback_text: `Doğru cevap! ${myPlayer.nickname} +${pointsValue} puan kazandı!`,
        });
      } else {
        await updateRoom(room.id, {
          phase: "reveal",
          active_player_id: null,
          question_deadline: null,
          feedback_type: "correct",
          feedback_text: `Doğru cevap! ${myPlayer.nickname} +${pointsValue} puan kazandı! (${baseQuestion.answer})`,
          nese_text: newScore === oppScore ? pickLine("tie") : pickLine("correct"),
        });
      }
    } else {
      await handleWrongOrTimeout(
        myPlayer,
        `${myPlayer.nickname} yanlış tahmin yaptı.`
      );
    }
  }

  async function handleUseHint() {
    if (iUsedHint || room.phase === "reveal") return;
    await Promise.all([
      updatePlayer(myPlayer.id, { hints_used: (myPlayer.hints_used || 0) + 1 }),
      updateRoom(room.id, {
        hint_player_ids: [...hintIds, myPlayer.id],
        nese_text: pickLine("hint"),
      }),
    ]);
  }

  async function handlePassReveal() {
    if (room.phase === "reveal") return;
    await updateRoom(room.id, {
      phase: "reveal",
      active_player_id: null,
      question_deadline: null,
      feedback_type: "info",
      feedback_text: `Tur geçildi. Doğru cevap: ${baseQuestion.answer}`,
      nese_text: pickLine("reveal"),
    });
  }

  async function handleNextRound() {
    const nextRound = (room.round_index || 0) + 1;
    const usedIds = room.used_question_ids || [];
    const nextQ = pickNextRoundQuestion({
      categoryId: room.category,
      targetScore: room.target_score,
      roundIndex: nextRound,
      usedIds,
      lastBonusRound: room.last_bonus_round,
    });
    const nextDiff = DIFFICULTY_META[nextQ.difficulty] || DIFFICULTY_META.medium;
    const nextBonus = nextQ.bonusType ? BONUS_META[nextQ.bonusType] : null;
    const duration = nextBonus?.time || nextDiff.time;

    await updateRoom(room.id, {
      round_index: nextRound,
      current_question_id: nextQ.id,
      current_difficulty: nextQ.difficulty,
      current_bonus_type: nextQ.bonusType,
      used_question_ids: [...usedIds, nextQ.id],
      last_bonus_round: nextQ.bonusType ? nextRound : room.last_bonus_round,
      phase: "open",
      active_player_id: null,
      tried_player_ids: [],
      hint_player_ids: [],
      question_deadline: new Date(Date.now() + duration * 1000).toISOString(),
      feedback_type: null,
      feedback_text: null,
      nese_text: nextBonus ? pickLine("bonus") : pickLine("next"),
    });
  }

  async function handleFinishNow() {
    stopNese();
    const s1 = p1?.score || 0;
    const s2 = p2?.score || 0;
    const winnerId = s1 === s2 ? null : s1 > s2 ? p1?.id : p2?.id;
    await updateRoom(room.id, {
      status: "finished",
      winner_id: winnerId,
      question_deadline: null,
    });
  }

  const showHintBox = iUsedHint || autoHintActive;
  const firstLetter = baseQuestion.answer
    .trim()
    .charAt(0)
    .toLocaleUpperCase("tr-TR");
  const isUrgent = room.phase !== "reveal" && timeLeft <= 5;

  return (
    <div
      className={`game-page ${isUrgent ? "urgent-stage" : ""} ${buzzFlash ? "buzz-flash" : ""} ${isMyTurn ? "my-typing-turn" : ""}`}
    >
      <StudioBackdrop />

      {/* Konfeti Katmanı */}
      {showConfetti && (
        <div className="confetti-layer" aria-hidden="true">
          {confettiPieces.map((c) => (
            <span
              key={c.id}
              className="confetti-piece"
              style={{
                left: c.left,
                background: c.color,
                animationDelay: c.delay,
                animationDuration: c.duration,
                transform: `rotate(${c.rotate})`,
              }}
            />
          ))}
        </div>
      )}

      <header className="game-topbar">
        <div className="game-top-left">
          <div className="room-code-pill compact">
            <span className="room-code-label">ODA</span>
            <strong>{room.code}</strong>
          </div>
          <span className="conn-badge">● Canlı Bağlı</span>
        </div>

        <div className="game-top-right">
          <button type="button" className="lobby-icon-btn" onClick={onToggleSound}>
            {soundEnabled ? "🔊 Ses Açık" : "🔇 Sessiz"}
          </button>
          <button
            type="button"
            className="lobby-icon-btn danger-btn"
            onClick={handleFinishNow}
          >
            Oyunu Bitir
          </button>
        </div>
      </header>

      <main className="game-layout">
        <section className={`game-arena ${shakeStage ? "shake-card" : ""}`}>
          <div className="scoreboard">
            {[p1, p2].map((player, idx) => {
              const isActive = player && room.active_player_id === player.id;
              const isLeader = player && leaderId === player.id;
              const streak = player ? streaks[player.id] || 0 : 0;

              return (
                <React.Fragment key={player?.id || idx}>
                  {idx === 1 && (
                    <div className="round-center-meta">
                      <span className="round-number">{(room.round_index || 0) + 1}. TUR</span>
                      <span className={`diff-badge ${diffMeta.cls}`}>{diffMeta.label}</span>
                    </div>
                  )}
                  <div className={`score-card ${isActive ? "active" : ""} ${isLeader ? "is-leader" : ""}`}>
                    <div className="score-badges-row">
                      {isLeader && <span className="leader-crown" title="Lider">👑</span>}
                      {streak >= 2 && (
                        <span className="streak-badge" title="Seri">
                          🔥 {streak}
                        </span>
                      )}
                    </div>
                    <span className="score-player-name">{player?.nickname || `Oyuncu ${idx + 1}`}</span>
                    <strong className="score-value">{player?.score ?? 0}</strong>
                    <span className="score-target">/ {room.target_score} puan</span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          {bonusMeta && (
            <div className="bonus-banner">✨ {bonusMeta.label}</div>
          )}

          <div className={`emoji-stage-card ${bonusMeta ? "is-bonus" : ""}`}>
            <div className="emoji-display" key={`${room.round_index}-${baseQuestion.id}`}>
              {emojiTokens.map((em, i) => (
                <span
                  key={`${baseQuestion.id}-${i}`}
                  className={`emoji-pop ${bonusMeta ? "bonus-wiggle" : ""}`}
                  style={{ animationDelay: `${i * 110}ms` }}
                >
                  {em}
                </span>
              ))}
            </div>
            <p className="emoji-prompt">{promptText}</p>

            <div className={`timer-pill ${isUrgent ? "urgent" : ""}`}>
              {room.phase === "buzzed" ? "CEVAP SÜRESİ · " : "SÜRE · "}
              <span>{formattedTime}</span>
            </div>

            {room.phase !== "reveal" && (
              <div className="timer-bar-track">
                <div
                  className={`timer-bar-fill ${isUrgent ? "urgent" : ""}`}
                  style={{ width: `${timePercent}%` }}
                />
              </div>
            )}
          </div>

          {showHintBox && (
            <div className="hint-box">
              <span className="hint-tag">
                {autoHintActive ? "İPUCU AVI (OTOMATİK)" : "İPUCU KULLANILDI"}
              </span>
              <p>{baseQuestion.hint}</p>
              <strong>Cevabın ilk harfi: {firstLetter}</strong>
            </div>
          )}

          {room.feedback_text && (
            <div className={`feedback-banner ${room.feedback_type || "info"}`}>
              {room.feedback_text}
            </div>
          )}

          {room.phase === "open" && (
            <button
              type="button"
              className="buzz-btn arcade-buzz"
              disabled={!canIBuzz || buzzing}
              onClick={handleBuzz}
            >
              {buzzing ? "BAĞLANIYOR..." : "⚡ BİLDİM!"}
              <span>Söz hakkını almak için bas (Space)</span>
            </button>
          )}

          {room.phase === "buzzed" && isMyTurn && (
            <form className="answer-form" onSubmit={handleSubmitGuess}>
              <input
                ref={inputRef}
                type="text"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                placeholder="Tahminini yaz..."
                autoComplete="off"
              />
              <button type="submit" className="btn-primary">
                Gönder
              </button>
            </form>
          )}

          {room.phase === "buzzed" && !isMyTurn && (
            <div className="waiting-turn-box">
              ⏳ <strong>{activePlayerObj?.nickname || "Rakip"}</strong> cevap yazıyor...
            </div>
          )}

          {room.phase === "reveal" && (
            <div className="reveal-box">
              <span className="reveal-label">DOĞRU CEVAP</span>
              <strong className="reveal-answer">{baseQuestion.answer}</strong>
              <button type="button" className="btn-primary" onClick={handleNextRound}>
                Sonraki Soru →
              </button>
            </div>
          )}

          <div className="game-sub-actions">
            <button
              type="button"
              className="lobby-icon-btn"
              disabled={iUsedHint || room.phase === "reveal"}
              onClick={handleUseHint}
            >
              💡 {iUsedHint ? "İpucu Kullanıldı" : "İpucu Al"}
            </button>

            <button
              type="button"
              className="lobby-icon-btn"
              disabled={room.phase === "reveal"}
              onClick={handlePassReveal}
            >
              ⏭️ Pas / Cevabı Gör
            </button>
          </div>
        </section>

        <aside className="game-host-panel">
          <div className="host-speech-bubble">
            <span className="host-name">NEŞE · SUNUCU</span>
            <p>“{neseTyped}”</p>
          </div>

          <div className="host-avatar-wrap">
            <img src="/nese.png" alt="Sunucu Neşe" className="host-avatar game-host-img" />
          </div>
        </aside>
      </main>
    </div>
  );
}