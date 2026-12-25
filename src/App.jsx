import { useCallback, useEffect, useState } from "react";
import Lobby from "./components/lobby/Lobby";
import RoomSettings from "./components/lobby/RoomSettings";
import GameScreen from "./components/game/GameScreen";
import WinnerScreen from "./components/results/WinnerScreen";
import { speakNese, stopNese, warmUpVoices } from "./lib/voice";
import { pickNextRoundQuestion } from "./services/questionService";
import {
  createRoomWithHost,
  fetchRoomState,
  joinRoomByCode,
  resetPlayersForRematch,
  subscribeToRoom,
  updateRoom,
} from "./services/roomService";

const DIFFICULTY_TIMES = {
  easy: 25,
  medium: 30,
  hard: 35,
  very_hard: 40,
};

export default function App() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [session, setSession] = useState(null); // { roomId, playerId }
  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lobbyError, setLobbyError] = useState("");

  useEffect(() => {
    warmUpVoices();
    return () => stopNese();
  }, []);

  const refreshRoom = useCallback(async (roomId) => {
    try {
      const data = await fetchRoomState(roomId);
      setRoom(data.room);
      setPlayers(data.players);
    } catch (err) {
      console.error("Oda yenileme hatası:", err);
    }
  }, []);

  useEffect(() => {
    if (!session?.roomId) return;
    refreshRoom(session.roomId);
    const unsubscribe = subscribeToRoom(session.roomId, () => {
      refreshRoom(session.roomId);
    });
    return () => unsubscribe();
  }, [session?.roomId, refreshRoom]);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        warmUpVoices();
        speakNese("Ses açık! Hazırsan yarışma başlıyor.", { enabled: true });
      } else {
        stopNese();
      }
      return next;
    });
  };

  const handleCreateRoom = async ({ playerName }) => {
    setLoading(true);
    setLobbyError("");
    try {
      const { room: createdRoom, player } = await createRoomWithHost(playerName);
      setRoom(createdRoom);
      setPlayers([player]);
      setSession({ roomId: createdRoom.id, playerId: player.id });
      speakNese("Hoş geldiniz! Oda hazır, kodu paylaşın rakibinizi bekliyoruz.", {
        enabled: soundEnabled,
      });
    } catch (err) {
      setLobbyError(err.message || "Oda oluşturulamadı.");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async ({ playerName, roomCode }) => {
    setLoading(true);
    setLobbyError("");
    try {
      const { room: joinedRoom, player } = await joinRoomByCode(
        roomCode,
        playerName
      );
      setRoom(joinedRoom);
      setSession({ roomId: joinedRoom.id, playerId: player.id });
      await refreshRoom(joinedRoom.id);
      speakNese("Odaya hoş geldin! Hazır olduğunda yarışma başlıyor.", {
        enabled: soundEnabled,
      });
    } catch (err) {
      setLobbyError(err.message || "Odaya katılınamadı.");
    } finally {
      setLoading(false);
    }
  };

  const handleStartGame = async () => {
    if (!room) return;
    const firstQ = pickNextRoundQuestion({
      categoryId: room.category,
      targetScore: room.target_score,
      roundIndex: 0,
      usedIds: [],
      lastBonusRound: null,
    });
    const duration = DIFFICULTY_TIMES[firstQ.difficulty] || 25;

    speakNese("Işıklar yandı, Bilen Kapar başlıyor! İlk soru geliyor!", {
      enabled: soundEnabled,
    });

    await updateRoom(room.id, {
      status: "playing",
      round_index: 0,
      current_question_id: firstQ.id,
      current_difficulty: firstQ.difficulty,
      current_bonus_type: firstQ.bonusType,
      used_question_ids: [firstQ.id],
      hint_player_ids: [],
      tried_player_ids: [],
      last_bonus_round: firstQ.bonusType ? 0 : null,
      phase: "open",
      active_player_id: null,
      winner_id: null,
      feedback_type: null,
      feedback_text: null,
      question_deadline: new Date(Date.now() + duration * 1000).toISOString(),
      nese_text: "Işıklar yandı, Bilen Kapar başlıyor! İlk soru geliyor!",
    });
  };

  const handlePlayAgain = async () => {
    if (!room) return;
    await resetPlayersForRematch(room.id);
    await handleStartGame();
  };

  const handleNewRoom = () => {
    stopNese();
    setSession(null);
    setRoom(null);
    setPlayers([]);
    setLobbyError("");
  };

  const myPlayer = players.find((p) => p.id === session?.playerId);

  let screen = null;

  if (!session || !room || !myPlayer) {
    screen = (
      <Lobby
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        loading={loading}
        externalError={lobbyError}
      />
    );
  } else if (room.status === "waiting") {
    screen = (
      <RoomSettings
        room={room}
        players={players}
        myPlayer={myPlayer}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onBackToLobby={handleNewRoom}
        onStartGame={handleStartGame}
      />
    );
  } else if (room.status === "finished") {
    const p1 = players.find((p) => p.role === "p1");
    const p2 = players.find((p) => p.role === "p2");
    const results = {
      targetScore: room.target_score,
      players: {
        p1: p1?.nickname || "Oyuncu 1",
        p2: p2?.nickname || "Oyuncu 2",
      },
      scores: {
        p1: p1?.score ?? 0,
        p2: p2?.score ?? 0,
      },
      stats: {
        p1: {
          correct: p1?.correct_count ?? 0,
          wrong: p1?.wrong_count ?? 0,
          hints: p1?.hints_used ?? 0,
        },
        p2: {
          correct: p2?.correct_count ?? 0,
          wrong: p2?.wrong_count ?? 0,
          hints: p2?.hints_used ?? 0,
        },
      },
    };

    screen = (
      <WinnerScreen
        results={results}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onPlayAgain={handlePlayAgain}
        onNewRoom={handleNewRoom}
      />
    );
  } else {
    screen = (
      <GameScreen
        room={room}
        players={players}
        myPlayer={myPlayer}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
      />
    );
  }

  return (
    <>
      <div className="rotate-overlay" aria-live="polite">
        <span className="rotate-icon">📱</span>
        <h2>Cihazını Yatay Çevir</h2>
        <p>Bilen Kapar stüdyosu yatay ekranda en iyi şekilde çalışır!</p>
      </div>
      {screen}
    </>
  );
}