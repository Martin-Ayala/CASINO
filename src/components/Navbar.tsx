"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Volume2, VolumeX, Spade, Pencil, Check, Shield } from "lucide-react";
import { casinoSound } from "@/games/blackjack/sound";
import {
  loadPlayerProfile,
  savePlayerProfile,
  type LocalPlayerProfile,
} from "@/lib/storage";
import { AVATAR_OPTIONS } from "@/lib/utils";

interface NavbarProps {
  onProfileChange?: (profile: LocalPlayerProfile) => void;
}

export function Navbar({ onProfileChange }: NavbarProps) {
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftAvatar, setDraftAvatar] = useState("🎩");

  useEffect(() => {
    const sync = () => {
      const p = loadPlayerProfile();
      setProfile(p);
      setDraftName(p.name);
      setDraftAvatar(p.avatar);
      casinoSound.setMuted(p.soundMuted);
      onProfileChange?.(p);
    };
    sync();
    window.addEventListener("casino-profile-updated", sync);
    return () => window.removeEventListener("casino-profile-updated", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMute = () => {
    if (!profile) return;
    const updated = { ...profile, soundMuted: !profile.soundMuted };
    setProfile(updated);
    savePlayerProfile(updated);
    casinoSound.setMuted(updated.soundMuted);
    onProfileChange?.(updated);
  };

  const handleSaveProfile = () => {
    if (!profile) return;
    const cleanName = draftName.trim().slice(0, 20) || profile.name;
    const updated: LocalPlayerProfile = {
      ...profile,
      name: cleanName,
      avatar: draftAvatar,
      hasChosenNickname: true,
    };
    setProfile(updated);
    savePlayerProfile(updated);
    onProfileChange?.(updated);
    setEditing(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-amber-500/15 bg-[#070b0a]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 text-zinc-950 shadow-lg shadow-amber-500/20 transition-transform group-hover:scale-105">
            <Spade className="h-5 w-5 fill-zinc-950" />
          </div>
          <div>
            <span className="font-display block text-lg font-bold tracking-wide text-amber-100">
              CASINO ROYALE
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.22em] text-emerald-400/80">
              Club Privado · Amigos
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-300 md:flex">
          <Link
            href="/"
            className="transition-colors hover:text-amber-300"
          >
            Lobby
          </Link>
          <Link
            href="/games/blackjack"
            className="transition-colors hover:text-amber-300"
          >
            Blackjack 21
          </Link>
          <Link
            href="/games/monopoly"
            className="transition-colors hover:text-amber-300"
          >
            Monopoly Royale
          </Link>
          <Link
            href="/games/fnf"
            className="transition-colors hover:text-fuchsia-300"
          >
            Funkin&apos; 4K
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin"
            title="Panel de Control (Admin)"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-500 transition hover:border-amber-400/40 hover:text-amber-300"
          >
            <Shield className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={toggleMute}
            title={profile?.soundMuted ? "Activar sonido" : "Silenciar sonido"}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:border-amber-400/40 hover:text-amber-200"
          >
            {profile?.soundMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          {profile && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-white/5 px-3 py-1.5 text-sm transition hover:border-amber-400/50 hover:bg-white/10"
              >
                <span className="text-lg leading-none">{profile.avatar}</span>
                <span className="max-w-[110px] truncate font-semibold text-zinc-100">
                  {profile.name}
                </span>
                <Pencil className="h-3.5 w-3.5 text-amber-300/70" />
              </button>

              {editing && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-amber-500/25 bg-[#0e1513] p-4 shadow-2xl">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                    Tu perfil de jugador
                  </p>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={20}
                    placeholder="Tu apodo"
                    className="mb-3 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                  />
                  <div className="mb-3 grid grid-cols-5 gap-1.5">
                    {AVATAR_OPTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setDraftAvatar(emoji)}
                        className={`flex h-10 items-center justify-center rounded-lg border text-lg transition ${
                          draftAvatar === emoji
                            ? "border-amber-400 bg-amber-400/20"
                            : "border-white/10 bg-white/5 hover:bg-white/10"
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-sm font-bold text-zinc-950 transition hover:bg-amber-300"
                  >
                    <Check className="h-4 w-4" />
                    Guardar perfil
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
