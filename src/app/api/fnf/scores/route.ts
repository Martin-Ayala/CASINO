import { NextResponse } from "next/server";
import { getCasinoSettings } from "@/lib/casino-settings";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export interface FnfScoreEntry {
  id: string;
  songId: string;
  playerId: string;
  playerName: string;
  playerAvatar: string;
  score: number;
  accuracy: number;
  maxCombo: number;
  grade: string;
  createdAt: string;
}

const memStore = globalThis as unknown as {
  __fnfMemoryScores?: FnfScoreEntry[];
};

function getMemScores(): FnfScoreEntry[] {
  if (!memStore.__fnfMemoryScores) memStore.__fnfMemoryScores = [];
  return memStore.__fnfMemoryScores;
}

export async function GET(request: Request) {
  try {
    const cfg = await getCasinoSettings();
    if (!cfg.isActive) {
      return NextResponse.json(
        { error: cfg.maintenanceMessage, disabled: true },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const songId = searchParams.get("songId") || "pochutla-groove";
    const supabase = getSupabaseAdminClient();

    if (!supabase) {
      const scores = getMemScores()
        .filter((s) => s.songId === songId)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      return NextResponse.json({ scores });
    }

    const { data, error } = await supabase
      .from("fnf_scores")
      .select(
        "id, song_id, player_id, player_name, player_avatar, score, accuracy, max_combo, grade, created_at"
      )
      .eq("song_id", songId)
      .order("score", { ascending: false })
      .limit(10);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const scores: FnfScoreEntry[] = (data || []).map((row) => ({
      id: row.id,
      songId: row.song_id,
      playerId: row.player_id,
      playerName: row.player_name,
      playerAvatar: row.player_avatar,
      score: row.score,
      accuracy: Number(row.accuracy),
      maxCombo: row.max_combo,
      grade: row.grade,
      createdAt: row.created_at,
    }));

    return NextResponse.json({ scores });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando puntajes." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const cfg = await getCasinoSettings();
    if (!cfg.isActive) {
      return NextResponse.json(
        { error: cfg.maintenanceMessage, disabled: true },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      songId?: string;
      playerId?: string;
      playerName?: string;
      playerAvatar?: string;
      score?: number;
      accuracy?: number;
      maxCombo?: number;
      grade?: string;
    };

    const songId = (body.songId || "").slice(0, 40);
    const playerId = (body.playerId || "").slice(0, 40);
    const playerName = (body.playerName || "Jugador").trim().slice(0, 24);
    const playerAvatar = (body.playerAvatar || "🎤").slice(0, 4);
    const score = Math.max(0, Math.min(500000, Math.round(Number(body.score ?? 0))));
    const accuracy = Math.max(0, Math.min(100, Number(body.accuracy ?? 0)));
    const maxCombo = Math.max(0, Math.min(5000, Math.round(Number(body.maxCombo ?? 0))));
    const grade = (body.grade || "B").slice(0, 4);

    if (!songId || !playerId) {
      return NextResponse.json({ error: "Datos incompletos." }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const entry: FnfScoreEntry = {
        id: `mem_${Date.now().toString(36)}`,
        songId,
        playerId,
        playerName,
        playerAvatar,
        score,
        accuracy,
        maxCombo,
        grade,
        createdAt: new Date().toISOString(),
      };
      getMemScores().push(entry);
      return NextResponse.json({ ok: true, entry }, { status: 201 });
    }

    const { error } = await supabase.from("fnf_scores").insert({
      song_id: songId,
      player_id: playerId,
      player_name: playerName,
      player_avatar: playerAvatar,
      score,
      accuracy,
      max_combo: maxCombo,
      grade,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error guardando puntaje." },
      { status: 500 }
    );
  }
}
