"use client";

import type { AuditLogRow } from "@/lib/types";
import { formatDateTime } from "@/lib/datetime";

export function AuditPanel({ initialLogs }: { initialLogs: AuditLogRow[] }) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[15px] font-bold">Jejak audit</h2>
        <p className="text-[11px] text-muted">Perubahan penting oleh staf, terbaru di atas.</p>
      </div>

      <ul className="card divide-y divide-line-soft px-3">
        {initialLogs.map((log) => (
          <li key={log.id} className="py-2 text-[11px]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{log.action}</p>
                <p className="text-[10px] text-muted">
                  {log.actor}
                  {log.entity ? ` · ${log.entity}${log.entityId ? ` #${log.entityId}` : ""}` : ""}
                </p>
                {log.meta ? <p className="mt-0.5 break-all text-[10px] text-muted">{log.meta}</p> : null}
              </div>
              <span className="shrink-0 text-[10px] text-muted">{formatDateTime(log.createdAt)}</span>
            </div>
          </li>
        ))}
        {initialLogs.length === 0 ? (
          <li className="py-6 text-center text-[11.5px] text-muted">Belum ada catatan audit.</li>
        ) : null}
      </ul>
    </div>
  );
}
