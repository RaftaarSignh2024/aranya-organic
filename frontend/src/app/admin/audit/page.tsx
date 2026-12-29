"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, History, Search } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { apiJson } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  createdAt: string;
}

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [q, setQ] = useState("");
  const [entityType, setEntityType] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (entityType) params.set("entityType", entityType);
    if (q) params.set("q", q);
    const { ok, data } = await apiJson<{ logs?: AuditLogRow[] }>(
      `/api/admin/audit-logs?${params.toString()}`
    );
    if (ok) setLogs(data.logs || []);
  }, [entityType, q]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    const rows = [
      ["Timestamp", "Actor", "Role", "Action", "Entity Type", "Entity ID", "Details"],
      ...logs.map((l) => [
        l.createdAt,
        `"${l.actorName}"`,
        l.actorRole,
        l.action,
        l.entityType,
        l.entityId,
        `"${(l.details || "").replace(/"/g, '""')}"`,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aranya-admin-audit-logs.csv";
    a.click();
  };

  return (
    <AdminShell
      title="Admin Activity & Audit Logs"
      subtitle="Immutable trail of order updates, stock movements, GST changes, and catalog edits"
      actions={
        <button
          onClick={exportCsv}
          className="flex items-center gap-1.5 rounded-xl border border-[#285943] px-4 py-2 text-xs font-semibold text-[#285943] hover:bg-[#285943] hover:text-white"
        >
          <Download className="h-4 w-4" /> Export Audit CSV
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search action, entity, or details..."
            className="w-full rounded-xl border border-[#E9DDC5] bg-white py-2 pl-9 pr-3 text-xs outline-none"
          />
        </div>

        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs outline-none"
        >
          <option value="">All Entities</option>
          <option value="Order">Order</option>
          <option value="Product">Product</option>
          <option value="ReturnRequest">ReturnRequest</option>
          <option value="StoreSetting">StoreSetting</option>
          <option value="PurchaseOrder">PurchaseOrder</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F7F1] text-[#26352B]/70">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9DDC5]/70">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#26352B]/60">
                  No activity logs recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-[#26352B]/65">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{l.actorName}</p>
                    <p className="text-[10px] text-[#26352B]/55">{l.actorRole}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E9DDC5]/60 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#285943]">
                      <History className="h-3 w-3" /> {l.action}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{l.entityType}</span>
                    {l.entityId && (
                      <span className="ml-1.5 font-mono text-[10px] text-[#26352B]/55">
                        #{l.entityId.slice(-6)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#26352B]/80">{l.details || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
