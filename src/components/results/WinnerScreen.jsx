import React, { useEffect } from "react";
import { speakNese, stopNese } from "../../lib/voice";
import StudioBackdrop from "../common/StudioBackdrop";

const CONFETTI_COLORS = [
  "#fde047",
  "#f43f5e",
  "#38bdf8",
  "#a855f7",
  "#4ade80",
  "#fb923c",
];

export default function WinnerScreen({
  results,
  soundEnabled = true,
  onToggleSound,
  onPlayAgain,
  onNewRoom,
}) {
  const { scores, stats, players, targetScore } = results;

  const isTie = scores.p1 === scores.p2;
  const winnerKey = isTie ? null : scores.p1 > scores.p2 ? "p1" : "p2";
  const loserKey = winnerKey === "p1" ? "p2" : "p1";

  const neseMessage = isTie
    ? `İnanılmaz bir maçtı! ${scores.p1} - ${scores.p2} ile skorlar eşit, kazanan dostluk oldu!`
    : `Tebrikler! Bugünün Bilen Kapar şampiyonu ${players[winnerKey]}!`;

  useEffect(() => {
    if (soundEnabled) {
      speakNese(neseMessage, { enabled: true });
    }
    return () => stopNese();
  }, [neseMessage, soundEnabled]);

  return (
    <div className="lobby-page winner-page">
      <StudioBackdrop />

      {/* Final Altın Spot Işığı & Konfeti Yağmuru */}
      <div className="winner-spotlight" aria-hidden="true" />
      {!isTie && (
        <div className="confetti-layer" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => (
            <span
              key={i}
              className="confetti-piece winner-confetti"
              style={{
                left: `${(i * 3.6 + 2) % 98}%`,
                background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                animationDelay: `${(i % 7) * 0.28}s`,
                animationDuration: `${2.2 + (i % 5) * 0.42}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Üst Bar */}
      <header className="lobby-topbar">
        <div className="lobby-badge">YARIŞMA BİTTİ</div>
        <button
          type="button"
          className="lobby-icon-btn"
          onClick={onToggleSound}
        >
          {soundEnabled ? "🔊 Ses Açık" : "🔇 Sessiz"}
        </button>
      </header>

      {/* Ana Sahne */}
      <main className="lobby-stage winner-stage">
        <section className="lobby-panel winner-panel">
          <div className="winner-hero">
            <span className={`winner-trophy ${isTie ? "" : "trophy-bounce"}`}>
              {isTie ? "🤝" : "🏆"}
            </span>
            <span className="lobby-logo-kicker">
              {isTie ? "BERABERE BİTTİ" : "ŞAMPİYON BELLİ!"}
            </span>
            <h1 className="winner-title">
              {isTie ? "DOSTLUK KAZANDI" : players[winnerKey]}
            </h1>
            <p className="winner-subtitle">
              {isTie
                ? `İki oyuncu da ${scores.p1} puanda bitirdi.`
                : `${scores[winnerKey]} puanla hedefe ulaştı! (${players[loserKey]}: ${scores[loserKey]} puan)`}
            </p>
          </div>

          {/* İstatistik Kartları */}
          <div className="winner-stats-grid">
            {["p1", "p2"].map((key) => {
              const isWinner = winnerKey === key;
              return (
                <div
                  key={key}
                  className={`winner-stat-card ${isWinner ? "is-winner winner-card-shine" : ""}`}
                >
                  <div className="winner-stat-head">
                    <strong>{players[key]}</strong>
                    {isWinner && <span className="winner-crown">👑 Şampiyon</span>}
                  </div>

                  <div className="winner-score-big">
                    {scores[key]} <span>/ {targetScore} puan</span>
                  </div>

                  <ul className="winner-stat-list">
                    <li>
                      <span>Doğru cevap</span>
                      <strong>{stats[key]?.correct ?? 0}</strong>
                    </li>
                    <li>
                      <span>Yanlış cevap</span>
                      <strong>{stats[key]?.wrong ?? 0}</strong>
                    </li>
                    <li>
                      <span>Kullanılan ipucu</span>
                      <strong>{stats[key]?.hints ?? 0}</strong>
                    </li>
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="winner-actions">
            <button type="button" className="btn-primary" onClick={onPlayAgain}>
              🔁 Yeniden Oyna
            </button>
            <button type="button" className="btn-secondary" onClick={onNewRoom}>
              🚪 Yeni Oda Oluştur
            </button>
          </div>
        </section>

        {/* Sağ Sütun: Neşe */}
        <aside className="lobby-host">
          <div className="host-speech-bubble">
            <span className="host-name">NEŞE · SUNUCU</span>
            <p>“{neseMessage}”</p>
          </div>

          <div className="host-avatar-wrap">
            <img src="/nese.png" alt="Sunucu Neşe" className="host-avatar" />
          </div>
        </aside>
      </main>
    </div>
  );
}