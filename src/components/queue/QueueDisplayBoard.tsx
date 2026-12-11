"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Activity, Clock, Volume2, VolumeX } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getTodayWibDateString } from "@/lib/format";
import type { AppointmentStatus } from "@/types/database";

export interface PublicQueueItem {
  id: string;
  queue_number: string;
  appointment_date: string;
  slot_time: string;
  status: AppointmentStatus;
  doctor_name: string;
  specialization: string;
}

function speakQueueCall(queueNumber: string, specialization: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const text = `Nomor antrean ${queueNumber.replace("-", " ")}, silakan menuju ${specialization}.`;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "id-ID";
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

export function QueueDisplayBoard({
  initialItems,
}: {
  initialItems: PublicQueueItem[];
}) {
  const [items, setItems] = useState<PublicQueueItem[]>(initialItems);
  const [nowText, setNowText] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const voiceEnabledRef = useRef(false);
  const seenCallingIdsRef = useRef<Set<string>>(
    new Set(
      initialItems
        .filter((i) => i.status === "IN_CONSULTATION")
        .map((i) => i.id)
    )
  );

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    const updateClock = () =>
      setNowText(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    const refreshQueue = async () => {
      const todayStr = getTodayWibDateString();
      const { data } = await supabase
        .from("public_queue_display")
        .select("*")
        .eq("appointment_date", todayStr)
        .order("slot_time", { ascending: true });
      if (data) {
        const nextItems = data as PublicQueueItem[];
        const newlyCalled = nextItems.filter(
          (i) =>
            i.status === "IN_CONSULTATION" &&
            !seenCallingIdsRef.current.has(i.id)
        );

        seenCallingIdsRef.current = new Set(
          nextItems
            .filter((i) => i.status === "IN_CONSULTATION")
            .map((i) => i.id)
        );

        if (voiceEnabledRef.current && newlyCalled.length > 0) {
          const first = newlyCalled[0];
          speakQueueCall(first.queue_number, first.specialization);
        }

        setItems(nextItems);
      }
    };

    const channel = supabase
      .channel("public-queue-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "appointments" },
        () => {
          void refreshQueue();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const calling = items.filter((i) => i.status === "IN_CONSULTATION");
  const waiting = items.filter((i) => i.status === "WAITING");
  const pharmacy = items.filter((i) => i.status === "PHARMACY");
  const payment = items.filter((i) => i.status === "PAYMENT");

  function toggleVoice() {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (next && calling.length > 0) {
      speakQueueCall(calling[0].queue_number, calling[0].specialization);
    } else if (next) {
      speakQueueCall("A-001", "Ruang Uji Suara");
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  return (
    <main className="min-h-screen bg-canvas p-6 md:p-10 space-y-6">
      {/* Top Banner */}
      <header className="flex flex-col gap-4 rounded-2xl border border-border-hairline bg-surface-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-mint text-white">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-ink-primary">
              Papan Antrean Klinik MediCore
            </h1>
            <p className="text-sm text-ink-secondary">
              Pembaruan otomatis secara real-time &bull; Mohon menunggu panggilan poli
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleVoice}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              voiceEnabled
                ? "bg-brand-mint text-white"
                : "border border-border-hairline bg-surface-card text-ink-secondary hover:bg-surface-mint-subtle"
            }`}
          >
            {voiceEnabled ? (
              <>
                <Volume2 className="h-4 w-4" />
                Suara Panggilan Aktif
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4" />
                Aktifkan Suara
              </>
            )}
          </button>

          <div className="flex items-center gap-2 rounded-xl bg-surface-mint-subtle px-4 py-2 font-mono text-lg font-bold tabular-nums text-brand-forest">
            <Clock className="h-5 w-5 text-brand-mint" />
            {nowText || "--:--:--"}
          </div>
          <Link
            href="/login"
            className="text-xs font-medium text-ink-secondary hover:text-ink-primary"
          >
            Login Staf
          </Link>
        </div>
      </header>

      {/* Main Split: Calling Now vs Waiting List */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sedang Dipanggil */}
        <section className="lg:col-span-7 rounded-2xl border border-border-hairline bg-surface-lime p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-brand-forest">
            <Volume2 className="h-5 w-5 text-brand-mint" />
            Sedang Dipanggil ke Ruang Poli
          </div>

          {calling.length === 0 ? (
            <div className="rounded-2xl bg-surface-card/70 p-10 text-center text-ink-secondary">
              Belum ada panggilan pasien saat ini.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {calling.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-brand-mint/30 bg-surface-card p-6 shadow-xs space-y-2"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-forest">
                    {item.specialization}
                  </p>
                  <p className="font-mono text-4xl font-bold tracking-tight text-brand-mint">
                    {item.queue_number}
                  </p>
                  <p className="text-sm font-medium text-ink-primary">
                    {item.doctor_name}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Antrean Berikutnya + Farmasi + Kasir */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-ink-primary">
              Menunggu Poli ({waiting.length})
            </h2>
            {waiting.length === 0 ? (
              <p className="text-sm text-ink-secondary">Tidak ada antrean tunggu.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {waiting.slice(0, 9).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border-hairline bg-canvas p-3 text-center"
                  >
                    <p className="font-mono text-lg font-bold text-ink-primary">
                      {item.queue_number}
                    </p>
                    <p className="truncate text-[11px] text-ink-secondary">
                      {item.specialization}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Antrean Farmasi ({pharmacy.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {pharmacy.length === 0 ? (
                  <span className="text-xs text-ink-secondary">-</span>
                ) : (
                  pharmacy.map((p) => (
                    <span
                      key={p.id}
                      className="rounded-lg bg-surface-lime px-2.5 py-1 font-mono text-xs font-bold text-brand-forest"
                    >
                      {p.queue_number}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Antrean Kasir ({payment.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {payment.length === 0 ? (
                  <span className="text-xs text-ink-secondary">-</span>
                ) : (
                  payment.map((p) => (
                    <span
                      key={p.id}
                      className="rounded-lg bg-surface-mint-subtle px-2.5 py-1 font-mono text-xs font-bold text-brand-forest"
                    >
                      {p.queue_number}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
