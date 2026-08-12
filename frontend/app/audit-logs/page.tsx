"use client";
import React, { useEffect, useState } from "react";
import { ActivityIcon, CloseIcon, SearchIcon } from "../components/Icons";

const EVENT_TYPE_COLORS: Record<string, string> = {
  import: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
  export: "bg-purple-500/10 text-purple-400 border border-purple-500/20",
  sync: "bg-[#10b981]/10 text-[#34d399] border border-[#10b981]/20",
  error: "bg-[#ef4444]/10 text-[#f87171] border border-[#ef4444]/20",
  modification: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  // Filter states
  const [eventType, setEventType] = useState("");
  const [entityType, setEntityType] = useState("");
  const [performedBy, setPerformedBy] = useState("");
  const [success, setSuccess] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  
  // Pagination
  const [skip, setSkip] = useState(0);
  const limit = 50;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("skip", skip.toString());
      params.set("limit", limit.toString());
      
      if (eventType) params.set("event_type", eventType);
      if (entityType) params.set("entity_type", entityType);
      if (performedBy) params.set("performed_by", performedBy);
      if (success !== "") params.set("success", success);
      if (startDate) params.set("start_date", new Date(startDate).toISOString());
      if (endDate) params.set("end_date", new Date(endDate).toISOString());

      const res = await fetch(`/api/audit-logs?${params.toString()}`);
      if (res.ok) {
        setLogs(await res.json());
      }
    } catch (err) {
      console.error("Error loading audit logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [skip, eventType, entityType, performedBy, success, startDate, endDate]);

  const handleResetFilters = () => {
    setEventType("");
    setEntityType("");
    setPerformedBy("");
    setSuccess("");
    setStartDate("");
    setEndDate("");
    setSkip(0);
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto flex h-full relative">
      {/* MAIN LAYOUT */}
      <div className="flex-1 space-y-6 overflow-hidden flex flex-col">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Journal d'Audit & Logs</h1>
          <p className="text-xs text-gray-400">
            Consultez la traçabilité complète et immuable de toutes les actions, modifications et erreurs système.
          </p>
        </div>

        {/* FILTERS PANEL */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 grid grid-cols-2 md:grid-cols-6 gap-4 text-xs">
          {/* Event type */}
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-gray-500 uppercase">Catégorie</label>
            <select
              className="px-2.5 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none"
              value={eventType}
              onChange={(e) => { setEventType(e.target.value); setSkip(0); }}
            >
              <option value="">Toutes</option>
              <option value="import">Importations</option>
              <option value="export">Exportations</option>
              <option value="sync">Synchronisations</option>
              <option value="modification">Modifications</option>
              <option value="error">Erreurs</option>
            </select>
          </div>

          {/* Entity Type */}
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-gray-500 uppercase">Type d'entité</label>
            <select
              className="px-2.5 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none"
              value={entityType}
              onChange={(e) => { setEntityType(e.target.value); setSkip(0); }}
            >
              <option value="">Tous</option>
              <option value="Patient">Patient</option>
              <option value="Connector">Connecteur</option>
              <option value="ImportJob">ImportJob</option>
              <option value="ExportJob">ExportJob</option>
              <option value="Consent">Consentement</option>
              <option value="OcrDocument">Document OCR</option>
            </select>
          </div>

          {/* Performed By */}
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-gray-500 uppercase">Opérateur</label>
            <input
              type="text"
              placeholder="ex: admin, system"
              className="px-2.5 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none placeholder-gray-700"
              value={performedBy}
              onChange={(e) => { setPerformedBy(e.target.value); setSkip(0); }}
            />
          </div>

          {/* Success status */}
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-gray-500 uppercase">Statut</label>
            <select
              className="px-2.5 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none"
              value={success}
              onChange={(e) => { setSuccess(e.target.value); setSkip(0); }}
            >
              <option value="">Tous</option>
              <option value="true">Succès</option>
              <option value="false">Échecs</option>
            </select>
          </div>

          {/* Start date */}
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-gray-500 uppercase">Date Début</label>
            <input
              type="date"
              className="px-2.5 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setSkip(0); }}
            />
          </div>

          {/* Reset button */}
          <div className="flex items-end">
            <button
              onClick={handleResetFilters}
              className="w-full py-1.5 bg-[#131b2e] border border-[#1f2937] text-gray-300 hover:text-white rounded-lg hover:border-gray-700 transition"
            >
              Réinitialiser
            </button>
          </div>
        </div>

        {/* LOGS TABLE CONTAINER */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl flex-1 flex flex-col justify-between overflow-hidden shadow-sm">
          <div className="overflow-y-auto grow">
            {loading ? (
              <div className="p-10 space-y-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="bg-[#131b2e] h-10 animate-pulse rounded-lg" />
                ))}
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#1f2937] text-gray-500 font-bold sticky top-0 bg-[#141b2d] z-10">
                    <th className="p-4">Catégorie</th>
                    <th className="p-4">Action</th>
                    <th className="p-4">Entité</th>
                    <th className="p-4">Opérateur</th>
                    <th className="p-4">Résultat</th>
                    <th className="p-4">Date & Heure</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className={`border-b border-[#1f2937]/50 hover:bg-[#111827]/40 transition cursor-pointer ${
                        selectedLog?.id === log.id ? "bg-[#111827]/60" : ""
                      }`}
                    >
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${EVENT_TYPE_COLORS[log.event_type] || "bg-gray-500/10 text-gray-400"}`}>
                          {log.event_type}
                        </span>
                      </td>
                      <td className="p-4 text-white font-semibold">{log.action}</td>
                      <td className="p-4 text-gray-400 font-mono text-[10px]">
                        {log.entity_type} {log.entity_id ? `(${log.entity_id.slice(0, 8)})` : ""}
                      </td>
                      <td className="p-4 text-gray-300 font-medium">{log.performed_by || "system"}</td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold ${log.success ? "text-[#10b981]" : "text-[#ef4444]"}`}>
                          {log.success ? "SUCCÈS" : "ÉCHEC"}
                        </span>
                      </td>
                      <td className="p-4 text-gray-500">{new Date(log.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-16 text-gray-500 font-medium">
                        Aucun log d'audit ne correspond aux filtres sélectionnés.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* PAGINATION PANEL */}
          <div className="border-t border-[#1f2937] p-4 flex justify-between items-center bg-[#111827]/20 text-xs">
            <span className="text-gray-500">
              Affichage des logs {skip + 1} à {skip + logs.length}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setSkip(Math.max(0, skip - limit))}
                disabled={skip === 0 || loading}
                className="px-3 py-1.5 bg-[#131b2e] border border-[#1f2937] text-gray-300 rounded-lg hover:text-white disabled:opacity-50 transition"
              >
                Précédent
              </button>
              <button
                onClick={() => setSkip(skip + limit)}
                disabled={logs.length < limit || loading}
                className="px-3 py-1.5 bg-[#131b2e] border border-[#1f2937] text-gray-300 rounded-lg hover:text-white disabled:opacity-50 transition"
              >
                Suivant
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* AUDIT LOG DETAIL DRAWER */}
      {selectedLog && (
        <aside className="w-[500px] bg-[#111827] border-l border-[#1f2937] p-6 h-full flex flex-col justify-between absolute right-0 top-0 bottom-0 shadow-2xl z-20 overflow-y-auto">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${EVENT_TYPE_COLORS[selectedLog.event_type]}`}>
                    {selectedLog.event_type}
                  </span>
                  <h3 className="text-sm font-bold text-white">{selectedLog.action}</h3>
                </div>
                <p className="text-[10px] text-gray-500">Log ID: {selectedLog.id}</p>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-gray-500 hover:text-white p-1 rounded-lg hover:bg-[#1f2937] transition"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* General Log details */}
            <div className="bg-[#131b2e] border border-[#1f2937] rounded-xl p-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Cible :</span>
                <span className="text-white font-mono">{selectedLog.entity_type} ({selectedLog.entity_id || "global"})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Opérateur :</span>
                <span className="text-white">{selectedLog.performed_by || "system"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Date & Heure :</span>
                <span className="text-white">{new Date(selectedLog.created_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Résultat :</span>
                <span className={`font-bold ${selectedLog.success ? "text-[#10b981]" : "text-[#ef4444]"}`}>
                  {selectedLog.success ? "SUCCÈS" : "ÉCHEC"}
                </span>
              </div>
            </div>

            {/* Description detail */}
            {selectedLog.description && (
              <div className="space-y-1.5 text-xs">
                <h5 className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Description</h5>
                <p className="p-3 bg-[#131b2e] border border-[#1f2937] rounded-lg text-gray-300 leading-relaxed">
                  {selectedLog.description}
                </p>
              </div>
            )}

            {/* Metadata JSON detail */}
            <div className="space-y-1.5 text-xs">
              <h5 className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Métadonnées Contextuelles (JSON)</h5>
              <pre className="p-3 bg-[#131b2e] border border-[#1f2937] rounded-lg text-[10px] text-gray-400 overflow-x-auto font-mono max-h-[300px] overflow-y-auto">
                {selectedLog.metadata_json 
                  ? JSON.stringify(selectedLog.metadata_json, null, 2)
                  : "{}"}
              </pre>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
