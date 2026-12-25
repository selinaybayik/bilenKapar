import React, { useState } from "react";
import StudioBackdrop from "../common/StudioBackdrop";

export default function Lobby({
  onCreateRoom,
  onJoinRoom,
  soundEnabled = true,
  onToggleSound,
  loading = false,
  externalError = "",
}) {
  const [playerName, setPlayerName] = useState("Ben");
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState("menu");
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [error, setError] = useState("");

  const shownError = error || externalError;

  const handleCreate = () => {
    const cleanName = playerName.trim() || "Ben";
    setError("");
    if (onCreateRoom) {
      onCreateRoom({ playerName: cleanName });
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const cleanName = playerName.trim() || "Baran";
    const cleanCode = joinCode.trim().toUpperCase();

    if (cleanCode.length < 4) {
      setError("Lütfen geçerli bir oda kodu girin (en az 4 karakter).");
      return;
    }

    setError("");
    if (onJoinRoom) {
      onJoinRoom({ playerName: cleanName, roomCode: cleanCode });
    }
  };

  return (
    <div className="lobby-page">
      <StudioBackdrop />

      <header className="lobby-topbar">
        <div className="lobby-badge">CANLI YARIŞMA</div>
        <div className="lobby-top-actions">
          <button
            type="button"
            className="lobby-icon-btn"
            onClick={() => setShowHowToPlay(true)}
          >
            ❓ Nasıl Oynanır?
          </button>
          <button
            type="button"
            className="lobby-icon-btn"
            onClick={onToggleSound}
            aria-label="Sesi aç veya kapat"
          >
            {soundEnabled ? "🔊 Ses Açık" : "🔇 Sessiz"}
          </button>
        </div>
      </header>

      <main className="lobby-stage">
        <section className="lobby-panel">
          <div className="lobby-logo-wrap">
            <span className="lobby-logo-kicker">TV YARIŞMASI</span>
            <h1 className="lobby-logo">BİLEN KAPAR</h1>
            <p className="lobby-subtitle">
              Emojileri en hızlı çöz, butona ilk sen bas, puanı kap!
            </p>
          </div>

          <div className="lobby-field">
            <label htmlFor="player-name">Yarışmacı Adın</label>
            <input
              id="player-name"
              type="text"
              maxLength={20}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Adını yaz (örn: Ben / Baran)"
            />
          </div>

          {shownError && <p className="lobby-error">{shownError}</p>}

          {mode === "menu" ? (
            <div className="lobby-actions">
              <button
                type="button"
                className="btn-primary"
                disabled={loading}
                onClick={handleCreate}
              >
                {loading ? "Oda Oluşturuluyor..." : "🎬 Oda Oluştur"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={loading}
                onClick={() => {
                  setError("");
                  setMode("join");
                }}
              >
                🔑 Odaya Katıl
              </button>
            </div>
          ) : (
            <form className="lobby-join-form" onSubmit={handleJoin}>
              <div className="lobby-field">
                <label htmlFor="room-code">Oda Kodu</label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(e.target.value.toUpperCase().replace(/\s/g, ""))
                  }
                  placeholder="Örn: K4M9P2"
                  className="code-input"
                  autoFocus
                />
              </div>

              <div className="lobby-actions">
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? "Bağlanıyor..." : "🚀 Yarışmaya Bağlan"}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={loading}
                  onClick={() => {
                    setError("");
                    setMode("menu");
                  }}
                >
                  ← Geri Dön
                </button>
              </div>
            </form>
          )}
        </section>

        <aside className="lobby-host">
          <div className="host-speech-bubble">
            <span className="host-name">NEŞE</span>
            <p>
              “Hoş geldiniz! Bugün bakalım kim emojilerin dilinden daha iyi
              anlayacak. Hazırsanız yarışma başlıyor!”
            </p>
          </div>

          <div className="host-avatar-wrap">
            <img src="/nese.png" alt="Sunucu Neşe" className="host-avatar" />
          </div>
        </aside>
      </main>

      {showHowToPlay && (
        <div
          className="modal-backdrop"
          onClick={() => setShowHowToPlay(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Nasıl Oynanır?</h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowHowToPlay(false)}
              >
                ✕
              </button>
            </div>
            <ul className="how-to-list">
              <li>
                <strong>1. Oda Kur veya Katıl:</strong> Biri oda oluşturup kodu
                paylaşır, diğer oyuncu kendi cihazından kodla bağlanır.
              </li>
              <li>
                <strong>2. İlk Bilen Kapar:</strong> Aynı emojiler iki ekranda
                da aynı anda açılır. Önce <em>Bildim!</em> butonuna basan söz
                hakkını alır.
              </li>
              <li>
                <strong>3. Süreye Dikkat:</strong> Söz hakkı alınca 10 saniye
                cevaplama süren başlar. Yanlış bilirsen veya süren biterse sıra
                rakibine geçer.
              </li>
              <li>
                <strong>4. İpucu ve Sürprizler:</strong> Her soruda oyuncu
                başına 1 ipucu hakkı vardır. Nadir gelen bonus soruları ekstra
                puan kazandırır!
              </li>
            </ul>
            <button
              type="button"
              className="btn-primary modal-ok"
              onClick={() => setShowHowToPlay(false)}
            >
              Anladım, Hazırım!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}