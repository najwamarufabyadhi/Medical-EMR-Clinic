import { Suspense } from "react";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { getTodayWibDateString } from "@/lib/format";
import {
  QueueDisplayBoard,
  type PublicQueueItem,
} from "@/components/queue/QueueDisplayBoard";

async function QueueDisplayContent() {
  let items: PublicQueueItem[] = [];

  if (isSupabaseServerConfigured()) {
    const supabase = await createClient();
    const todayStr = getTodayWibDateString();
    const { data } = await supabase
      .from("public_queue_display")
      .select("*")
      .eq("appointment_date", todayStr)
      .order("slot_time", { ascending: true });
    items = (data ?? []) as PublicQueueItem[];
  }

  return <QueueDisplayBoard initialItems={items} />;
}

export default function QueueDisplayPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-secondary">
          Memuat papan antrean real-time...
        </div>
      }
    >
      <QueueDisplayContent />
    </Suspense>
  );
}
