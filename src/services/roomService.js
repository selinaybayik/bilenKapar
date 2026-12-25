import { supabase } from "../lib/supabase";

function generateRoomCode(length = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createRoomWithHost(nickname) {
  let code = generateRoomCode(6);
  let room = null;

  // Çakışma ihtimaline karşı en fazla 3 deneme
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
      .from("rooms")
      .insert({
        code,
        status: "waiting",
        category: "karisik",
        target_score: 10,
        nese_text: `Oda hazır! "${code}" kodunu paylaş, rakibin gelince başlıyoruz.`,
      })
      .select()
      .single();

    if (!error) {
      room = data;
      break;
    }
    code = generateRoomCode(6);
  }

  if (!room) {
    throw new Error("Oda oluşturulamadı. Supabase bağlantını kontrol et.");
  }

  const { data: player, error: playerErr } = await supabase
    .from("players")
    .insert({
      room_id: room.id,
      nickname,
      role: "p1",
      is_ready: false,
    })
    .select()
    .single();

  if (playerErr) throw playerErr;

  return { room, player };
}

export async function joinRoomByCode(rawCode, nickname) {
  const code = rawCode.trim().toUpperCase();

  const { data: room, error: roomErr } = await supabase
    .from("rooms")
    .select("*")
    .eq("code", code)
    .maybeSingle();

  if (roomErr) throw roomErr;
  if (!room) throw new Error("Bu koda ait bir oda bulunamadı.");

  const { data: existingPlayers, error: listErr } = await supabase
    .from("players")
    .select("*")
    .eq("room_id", room.id);

  if (listErr) throw listErr;
  if (existingPlayers.length >= 2) {
    throw new Error("Bu oda dolu! (Maksimum 2 oyuncu)");
  }

  const role = existingPlayers.some((p) => p.role === "p1") ? "p2" : "p1";

  const { data: player, error: joinErr } = await supabase
    .from("players")
    .insert({
      room_id: room.id,
      nickname,
      role,
      is_ready: false,
    })
    .select()
    .single();

  if (joinErr) throw joinErr;

  // İkinci oyuncu geldiğinde Neşe'nin mesajını güncelle
  await supabase
    .from("rooms")
    .update({
      nese_text:
        "Süper, ikiniz de sahnedesiniz! Kategoriyi ve hedef puanı seçin, hazır olunca başlayalım.",
      updated_at: new Date().toISOString(),
    })
    .eq("id", room.id);

  return { room, player };
}

export async function fetchRoomState(roomId) {
  const [roomRes, playersRes] = await Promise.all([
    supabase.from("rooms").select("*").eq("id", roomId).single(),
    supabase
      .from("players")
      .select("*")
      .eq("room_id", roomId)
      .order("role", { ascending: true }),
  ]);

  if (roomRes.error) throw roomRes.error;
  if (playersRes.error) throw playersRes.error;

  return { room: roomRes.data, players: playersRes.data };
}

export function subscribeToRoom(roomId, onChange) {
  const channel = supabase
    .channel(`room-live-${roomId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "rooms",
        filter: `id=eq.${roomId}`,
      },
      () => onChange()
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "players",
        filter: `room_id=eq.${roomId}`,
      },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function updateRoom(roomId, patch) {
  const { error } = await supabase
    .from("rooms")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", roomId);

  if (error) throw error;
}

export async function updatePlayer(playerId, patch) {
  const { error } = await supabase
    .from("players")
    .update(patch)
    .eq("id", playerId);

  if (error) throw error;
}

export async function claimBuzzerRpc(roomId, playerId, playerName) {
  const { data, error } = await supabase.rpc("claim_buzzer", {
    p_room_id: roomId,
    p_player_id: playerId,
    p_player_name: playerName,
  });

  if (error) throw error;
  return Boolean(data);
}

export async function resetPlayersForRematch(roomId) {
  const { error } = await supabase
    .from("players")
    .update({
      score: 0,
      correct_count: 0,
      wrong_count: 0,
      hints_used: 0,
      is_ready: true,
    })
    .eq("room_id", roomId);

  if (error) throw error;
}