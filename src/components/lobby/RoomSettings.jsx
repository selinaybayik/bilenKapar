import React, { useState } from "react";
import { EMOJI_CATEGORIES } from "../../data/emojiQuestions";
import { updatePlayer, updateRoom } from "../../services/roomService";
import StudioBackdrop from "../common/StudioBackdrop";

const TARGET_SCORES = [5, 7, 10, 15];

export default function RoomSettings({
  room,
  players,
  myPlayer,
  soundEnabled = true,
  onToggleSound,
  onBackToLobby,
  onStartGame,
}) {
  const [copied, setCopied] = useState(false);

  const isHost = myPlayer.role === "p1";
  const p1 = players.find((p) => p.role === "p1");
  const p2 = players.find((p) => p.role === "p2");

  const opponentJoined = Boolean(p1 && p2);
  const canStart = isHost && opponentJoined && p1.is_ready && p2.is_ready;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleCategoryChange = (catId) => {
    if (!isHost) return;
    updateRoom(room.id, { category: catId }).catch(console.error);
  };

  const handleTargetScoreChange = (score) => {
    if (!isHost) return;
    updateRoom(room.id, { target_score: score }).catch(console.error);
  };

  const handleToggleReady = () => {
    updatePlayer(myPlayer.id, { is_ready: !myPlayer.is_ready }).catch(
      console.error
    );
  };

  const neseMessage = !opponentJoined
    ? `Oda hazır! "${room.code}" kodunu paylaş, rakibin gelince ayarları kilitleyip başlıyoruz.`
    : canStart
    ? "İkiniz de hazırsınız! Butona bastığınız an stüdyonun ışıkları yanıyor!"
    : "Süper, ikiniz de sahnedesiniz! Kategoriyi ve hedef puanı seçin, hazır olunca başlayalım.";

  return (
    <div className="lobby-page">
        <StudioBackdrop />
      <header className="lobby-topbar">
        <button type="button" className="lobby-icon-btn" onClick={onBackToLobby}>
          ← Lobiye Dön
        </button>

        <div className="room-code-pill">
          <span className="room-code-label">ODA KODU</span>
          <strong>{room.code}</strong>
          <button type="button" className="copy-code-btn" onClick={handleCopyCode}>
            {copied ? "✓ Kopyalandı" : "Kopyala"}
          </button>
        </div>

        <button
          type="button"
          className="lobby-icon-btn"
          onClick={onToggleSound}
          aria-label="Sesi aç veya kapat"
        >
          {soundEnabled ? "🔊 Ses Açık" : "🔇 Sessiz"}
        </button>
      </header>

      <main className="lobby-stage settings-stage">
        <section className="lobby-panel settings-panel">
          <div className="settings-header">
            <span className="lobby-logo-kicker">STÜDYO HAZIRLIK</span>
            <h1 className="settings-title">Yarışmayı Ayarla</h1>
            <p className="lobby-subtitle settings-sub">
              {isHost
                ? "Oda sahibi olarak kategori ve hedef puanı belirleyebilirsin."
                : "Oda sahibi ayarları yapıyor. Hazır olduğunda onay vermen yeterli."}
            </p>
          </div>

          <div className="players-status-grid">
            <div className={`player-slot ${isHost ? "is-me" : ""}`}>
              <div className="player-slot-top">
                <span className="player-role-tag">ODA SAHİBİ</span>
                <span className={`ready-dot ${p1?.is_ready ? "ready" : ""}`}>
                  {p1?.is_ready ? "Hazır" : "Bekliyor"}
                </span>
              </div>
              <div className="player-slot-name">{p1?.nickname || "Bekleniyor..."}</div>
            </div>

            <div className={`player-slot ${!isHost ? "is-me" : ""} ${!p2 ? "waiting" : ""}`}>
              <div className="player-slot-top">
                <span className="player-role-tag">RAKİP</span>
                <span className={`ready-dot ${p2?.is_ready ? "ready" : ""}`}>
                  {!p2 ? "Bekleniyor..." : p2.is_ready ? "Hazır" : "Bağlandı"}
                </span>
              </div>
              <div className="player-slot-name">
                {p2 ? p2.nickname : "Katılması bekleniyor..."}
              </div>
            </div>
          </div>

          <div className="settings-group">
            <h2 className="settings-label">Kategori</h2>
            <div className="category-grid">
              {EMOJI_CATEGORIES.map((cat) => {
                const active = room.category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`category-card ${active ? "active" : ""}`}
                  >
                    <span className="cat-emoji">{cat.icon}</span>
                    <div className="cat-text">
                      <strong>{cat.name}</strong>
                      <span>{cat.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="settings-group">
            <h2 className="settings-label">Hedef Puan</h2>
            <div className="score-pills">
              {TARGET_SCORES.map((score) => (
                <button
                  key={score}
                  type="button"
                  disabled={!isHost}
                  onClick={() => handleTargetScoreChange(score)}
                  className={`score-pill ${room.target_score === score ? "active" : ""}`}
                >
                  {score} Puan
                </button>
              ))}
            </div>
          </div>

          <div className="settings-actions">
            <button
              type="button"
              className={myPlayer.is_ready ? "btn-ghost" : "btn-secondary"}
              onClick={handleToggleReady}
            >
              {myPlayer.is_ready ? "✓ Hazırım (İptal Et)" : "Hazırım!"}
            </button>

            {isHost && (
              <button
                type="button"
                className="btn-primary start-btn"
                disabled={!canStart}
                onClick={onStartGame}
              >
                🚀 Yarışmayı Başlat
              </button>
            )}
          </div>
        </section>

        <aside className="lobby-host">
          <div className="host-speech-bubble">
            <span className="host-name">NEŞE</span>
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