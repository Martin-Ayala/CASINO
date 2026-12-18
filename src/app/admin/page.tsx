"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Lock,
  Power,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { CasinoGlobalSettings } from "@/lib/casino-settings";

export default function AdminPanelPage() {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [settings, setSettings] = useState<CasinoGlobalSettings | null>(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, verifyOnly: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "PIN incorrecto.");
        return;
      }
      const s = data.settings as CasinoGlobalSettings;
      setSettings(s);
      setTitle(s.maintenanceTitle);
      setMessage(s.maintenanceMessage);
      setContact(s.contactInfo);
      setUnlocked(true);
    } catch {
      setAuthError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (nextActive: boolean) => {
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/admin/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin,
          isActive: nextActive,
          maintenanceTitle: title,
          maintenanceMessage: message,
          contactInfo: contact,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "No se pudo guardar.");
        return;
      }
      setSettings(data.settings);
      setSavedMsg(
        nextActive
          ? "✅ Casino ENCENDIDO. Tus amigos ya pueden entrar."
          : "🔒 Casino APAGADO. Nadie podrá consumir tu base de datos."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b0a] px-4 py-12 text-zinc-100">
      <div className="mx-auto max-w-xl">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 transition hover:text-amber-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al Casino
        </Link>

        {!unlocked ? (
          <div className="rounded-3xl border border-amber-500/25 bg-[#0c1412] p-8 shadow-2xl">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
                <Lock className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Control Maestro
                </h1>
                <p className="text-xs text-zinc-400">
                  Solo el dueño puede encender o apagar el casino.
                </p>
              </div>
            </div>

            <form onSubmit={handleUnlock} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  PIN de Administrador
                </label>
                <input
                  type="password"
                  autoFocus
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Ingresa tu PIN secreto"
                  className="w-full rounded-xl border border-white/15 bg-black/55 px-4 py-3 font-mono text-base tracking-widest text-white outline-none focus:border-amber-400"
                />
                {authError && (
                  <p className="mt-2 text-xs text-rose-400">{authError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || pin.trim().length === 0}
                className="w-full rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-40"
              >
                {loading ? "Verificando..." : "Desbloquear Panel"}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6 rounded-3xl border border-amber-500/25 bg-[#0c1412] p-8 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Interruptor del Casino
                </h1>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Cuando lo apagas, toda la app bloquea el acceso y detiene las
                  conexiones a Supabase.
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider ${
                  settings?.isActive
                    ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                    : "border border-rose-500/40 bg-rose-500/20 text-rose-300"
                }`}
              >
                {settings?.isActive ? (
                  <>
                    <ShieldCheck className="h-4 w-4" /> Activo
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-4 w-4" /> Apagado
                  </>
                )}
              </span>
            </div>

            {/* Giant Master Kill-Switch Button */}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdate(!settings?.isActive)}
              className={`flex w-full items-center justify-center gap-3 rounded-2xl py-4 text-base font-extrabold shadow-xl transition active:scale-[0.98] disabled:opacity-50 ${
                settings?.isActive
                  ? "bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-rose-600/25 hover:brightness-110"
                  : "bg-gradient-to-r from-emerald-400 to-emerald-500 text-zinc-950 shadow-emerald-500/25 hover:brightness-110"
              }`}
            >
              <Power className="h-5 w-5" />
              {settings?.isActive
                ? "APAGAR CASINO AHORA (Proteger BD)"
                : "ENCENDER CASINO AHORA"}
            </button>

            {savedMsg && (
              <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-200">
                {savedMsg}
              </div>
            )}

            {/* Customize Maintenance Screen Text */}
            <div className="space-y-4 border-t border-white/10 pt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300/90">
                Mensaje cuando esté apagado
              </p>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Título
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Explicación
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={300}
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Cómo contactarte (WhatsApp, Discord, Instagram...)
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  maxLength={160}
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleUpdate(Boolean(settings?.isActive))}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-40"
              >
                <Check className="h-4 w-4" />
                Guardar textos
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
