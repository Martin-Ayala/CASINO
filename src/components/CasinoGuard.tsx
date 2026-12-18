"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Lock, MessageCircle, Spade, Sparkles } from "lucide-react";
import type { CasinoGlobalSettings } from "@/lib/casino-settings";
import {
  loadPlayerProfile,
  savePlayerProfile,
  type LocalPlayerProfile,
} from "@/lib/storage";
import { AVATAR_OPTIONS } from "@/lib/utils";

export function CasinoGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");

  const [status, setStatus] = useState<CasinoGlobalSettings | null>(null);
  const [checkedStatus, setCheckedStatus] = useState(false);

  // Nickname onboarding gate
  const [needsNickname, setNeedsNickname] = useState(false);
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftAvatar, setDraftAvatar] = useState("🎩");
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as CasinoGlobalSettings;
          if (active) setStatus(data);
        }
      } catch {
        // Keep accessible if status check fails transiently
      } finally {
        if (active) setCheckedStatus(true);
      }
    };
    check();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (isAdminRoute) return;
    const p = loadPlayerProfile();
    setProfile(p);
    setDraftAvatar(p.avatar || "🎩");
    if (!p.hasChosenNickname) {
      setDraftName("");
      setNeedsNickname(true);
    }
  }, [isAdminRoute]);

  const handleConfirmNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim().slice(0, 20);
    if (cleaned.length < 2) {
      setNameError("Escribe un apodo de al menos 2 letras.");
      return;
    }
    const base = profile || loadPlayerProfile();
    const updated: LocalPlayerProfile = {
      ...base,
      name: cleaned,
      avatar: draftAvatar,
      hasChosenNickname: true,
    };
    savePlayerProfile(updated);
    setProfile(updated);
    setNeedsNickname(false);
    setNameError(null);
    // Notify any mounted Navbar/Table to refresh profile cleanly
    window.dispatchEvent(new CustomEvent("casino-profile-updated", { detail: updated }));
  };

  // Never block /admin so the owner can always turn the casino back ON!
  if (isAdminRoute) {
    return <>{children}</>;
  }

  // Wait briefly on initial load so we don't spin up Realtime if the casino is OFF
  if (!checkedStatus) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070b0a] text-zinc-300">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  // Global Kill-Switch Active -> Show Maintenance Screen & mount ZERO game/Realtime components
  if (status && !status.isActive) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070b0a] px-4 py-12 text-center text-zinc-100">
        <div className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(244,63,94,0.12),transparent_65%)]" />
        <div className="relative w-full max-w-lg rounded-3xl border border-amber-500/25 bg-[#0c1412] p-8 shadow-2xl">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/10 text-amber-300 shadow-lg">
            <Lock className="h-8 w-8" />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-rose-300">
            Club en Pausa
          </span>

          <h1 className="font-display mt-4 text-3xl font-bold text-white">
            {status.maintenanceTitle}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-zinc-300">
            {status.maintenanceMessage}
          </p>

          <div className="mt-6 flex items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3.5 text-sm font-semibold text-emerald-200">
            <MessageCircle className="h-5 w-5 shrink-0 text-emerald-400" />
            <span>{status.contactInfo}</span>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-zinc-500">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-semibold text-amber-300/80 transition hover:text-amber-200"
            >
              Reintentar conexión
            </button>
            <Link
              href="/admin"
              className="text-zinc-600 transition hover:text-zinc-300"
            >
              Panel Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {children}

      {/* First-visit Nickname Welcome Modal */}
      {needsNickname && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#101c18] to-[#0a100e] p-7 shadow-2xl">
            <div className="mb-5 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 text-zinc-950 shadow-lg shadow-amber-500/25">
                <Spade className="h-7 w-7 fill-zinc-950" />
              </div>
              <h2 className="font-display text-2xl font-bold text-amber-100">
                Bienvenido a Casino Royale
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Elige tu apodo y avatar para sentarte en las mesas con tus
                amigos.
              </p>
            </div>

            <form onSubmit={handleConfirmNickname} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-amber-200/80">
                  Tu Nickname
                </label>
                <input
                  type="text"
                  autoFocus
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setNameError(null);
                  }}
                  maxLength={20}
                  placeholder="Ej. Pochutla, ElPro, Sofía..."
                  className="w-full rounded-xl border border-white/15 bg-black/55 px-4 py-3 text-sm font-semibold text-white placeholder:font-normal placeholder:text-zinc-500 outline-none focus:border-amber-400"
                />
                {nameError && (
                  <p className="mt-1 text-xs text-rose-400">{nameError}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-amber-200/80">
                  Elige tu Avatar
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {AVATAR_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setDraftAvatar(emoji)}
                      className={`flex h-11 items-center justify-center rounded-xl border text-xl transition ${
                        draftAvatar === emoji
                          ? "scale-105 border-amber-400 bg-amber-400/20 shadow-md shadow-amber-400/20"
                          : "border-white/10 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-5 py-3 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 active:scale-95"
              >
                <Sparkles className="h-4 w-4" />
                Entrar al Club
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
