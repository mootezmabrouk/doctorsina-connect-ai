"use client";
import React, { useEffect, useState } from "react";
import {
  RefreshIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
} from "../components/Icons";

export default function SyncPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"events" | "conflicts">("conflicts");
  const [selectedConflict, setSelectedConflict] = useState<any | null>(null);
  
  // Manual merge state
  const [resolutionNote, setResolutionNote] = useState("");
  const [manualPayload, setManualPayload] = useState<Record<string, any>>({});

  const fetchData = async () => {
    try {
      const eventsRes = await fetch("/api/sync/events");
      const conflictsRes = await fetch("/api/sync/conflicts?status=open");
      
      if (eventsRes.ok) setEvents(await eventsRes.ok ? await eventsRes.json() : []);
      if (conflictsRes.ok) setConflicts(await conflictsRes.ok ? await conflictsRes.json() : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openConflictResolver = (c: any) => {
    setSelectedConflict(c);
    setResolutionNote("");
    
    // Pre-populate manual payload with a union of both payloads
    const union = { ...(c.local_payload || {}), ...(c.incoming_payload || {}) };
    setManualPayload(union);
  };

  const handleResolve = async (
    resolutionType: "resolved_keep_local" | "resolved_keep_incoming" | "resolved_manual"
  ) => {
    if (!selectedConflict) return;
    try {
      const payload: Record<string, any> = {
        resolution: resolutionType,
        resolved_by: "admin",
        resolution_note: resolutionNote || "Résolu via dashboard Connect AI",
      };

      if (resolutionType === "resolved_manual") {
        payload.manual_payload = manualPayload;
      }

      const res = await fetch(`/api/sync/conflicts/${selectedConflict.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        alert("Conflit résolu avec succès !");
        setSelectedConflict(null);
        fetchData();
      } else {
        const err = await res.json().catch(() => null);
        alert(`Échec de la résolution: ${err?.detail || "Erreur"}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Helper to handle field value selection for manual merge
  const selectFieldSource = (key: string, value: any) => {
    setManualPayload((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto flex h-full relative">
      <div className="flex-1 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Synchronisation Temps Réel</h1>
          <p className="text-xs text-gray-400">
            Supervisez les webhooks entrants et résolvez les conflits de données cliniques.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-[#1f2937] text-xs font-semibold">
          <button
            onClick={() => setActiveTab("conflicts")}
            className={`pb-2.5 px-4 border-b-2 transition ${
              activeTab === "conflicts" ? "border-[#3b82f6] text-white" : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            Gestion des Conflits ({conflicts.length})
          </button>
          <button
            onClick={() => setActiveTab("events")}
            className={`pb-2.5 px-4 border-b-2 transition ${
              activeTab === "events" ? "border-[#3b82f6] text-white" : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            Événements de Synchro ({events.length})
          </button>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl h-24 animate-pulse" />
            <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl h-24 animate-pulse" />
          </div>
        ) : activeTab === "conflicts" ? (
          /* CONFLICTS LIST */
          <div className="space-y-4">
            {conflicts.map((c) => (
              <div
                key={c.id}
                onClick={() => openConflictResolver(c)}
                className={`bg-[#141b2d] border rounded-xl p-5 shadow-sm hover:border-[#ef4444]/50 transition cursor-pointer flex flex-col md:flex-row justify-between md:items-center gap-4 ${
                  selectedConflict?.id === c.id ? "border-[#ef4444] ring-1 ring-[#ef4444]" : "border-[#1f2937]"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-5 h-5 rounded bg-[#ef4444]/10 text-[#ef4444] flex items-center justify-center">
                      <AlertCircleIcon size={12} />
                    </span>
                    <h3 className="text-sm font-bold text-white">Conflit sur {c.entity_type}</h3>
                    <span className="text-[10px] text-gray-500 font-mono">ID Ext: {c.entity_external_id}</span>
                  </div>
                  <p className="text-xs text-gray-400">Raison: {c.reason || "Différence détectée lors de l'intégration"}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[10px] text-gray-500">
                    Détecté le {new Date(c.created_at).toLocaleString()}
                  </span>
                  <button className="px-3 py-1 bg-[#ef4444]/20 border border-[#ef4444]/30 hover:bg-[#ef4444]/35 text-xs text-[#f87171] rounded-lg transition">
                    Résoudre
                  </button>
                </div>
              </div>
            ))}
            {conflicts.length === 0 && (
              <div className="text-center py-16 bg-[#141b2d] border border-[#1f2937] rounded-xl text-gray-500">
                Aucun conflit de synchronisation en suspens.
              </div>
            )}
          </div>
        ) : (
          /* EVENTS LIST */
          <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#1f2937] text-gray-500 font-bold pb-2">
                    <th className="pb-3 pr-4">Type</th>
                    <th className="pb-3 pr-4">Entité</th>
                    <th className="pb-3 pr-4">ID Externe</th>
                    <th className="pb-3 pr-4 font-mono">Payload</th>
                    <th className="pb-3 pr-4">Reçu le</th>
                    <th className="pb-3">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id} className="border-b border-[#1f2937]/50 hover:bg-[#0b0f19]/30 transition">
                      <td className="py-3 pr-4 font-semibold text-white uppercase">{e.event_type}</td>
                      <td className="py-3 pr-4 text-gray-300 font-semibold">{e.entity_type}</td>
                      <td className="py-3 pr-4 text-gray-400 font-mono">{e.entity_external_id}</td>
                      <td className="py-3 pr-4 text-gray-400 max-w-xs truncate font-mono text-[10px]">
                        {JSON.stringify(e.payload)}
                      </td>
                      <td className="py-3 pr-4 text-gray-500">
                        {new Date(e.received_at).toLocaleString()}
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            e.status === "processed"
                              ? "bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/20"
                              : e.status === "conflict"
                              ? "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/20"
                              : "bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/20"
                          }`}
                        >
                          {e.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {events.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-gray-500">
                        Aucun événement de synchronisation reçu pour le moment.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* RESOLUTION DRAWER */}
      {selectedConflict && (
        <aside className="w-[500px] bg-[#111827] border-l border-[#1f2937] p-6 h-full flex flex-col justify-between absolute right-0 top-0 bottom-0 shadow-2xl z-20 overflow-y-auto">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-white">Résolution de Conflit</h3>
                <p className="text-xs text-gray-400">
                  {selectedConflict.entity_type} · ID Ext : {selectedConflict.entity_external_id}
                </p>
              </div>
              <button
                onClick={() => setSelectedConflict(null)}
                className="text-gray-500 hover:text-white p-1 rounded-lg hover:bg-[#1f2937]"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleResolve("resolved_keep_local")}
                className="py-2.5 bg-[#141b2d] border border-[#1f2937] hover:border-[#3b82f6] text-xs font-semibold rounded-lg text-gray-300 hover:text-white transition"
              >
                Garder Local
              </button>
              <button
                onClick={() => handleResolve("resolved_keep_incoming")}
                className="py-2.5 bg-[#3b82f6]/20 border border-[#3b82f6]/30 hover:bg-[#3b82f6]/30 text-xs font-semibold rounded-lg text-[#60a5fa] transition"
              >
                Garder Entrant (Écraser)
              </button>
            </div>

            {/* Field Comparison and Selection */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                FUSION PAR CHAMP (MANUAL MERGE)
              </h4>
              <div className="space-y-3 bg-[#131b2e] border border-[#1f2937] rounded-xl p-4 max-h-[300px] overflow-y-auto">
                {Object.keys({
                  ...(selectedConflict.local_payload || {}),
                  ...(selectedConflict.incoming_payload || {}),
                }).map((key) => {
                  const localVal = selectedConflict.local_payload?.[key];
                  const incomingVal = selectedConflict.incoming_payload?.[key];
                  const chosenVal = manualPayload[key];

                  return (
                    <div key={key} className="border-b border-[#1f2937]/50 pb-3 last:border-0 last:pb-0">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-white">{key}</span>
                        <span className="text-[9px] text-gray-500 font-mono">Sélectionné: {String(chosenVal)}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                        {/* Local Source Selection */}
                        <div
                          onClick={() => selectFieldSource(key, localVal)}
                          className={`p-2 border rounded-lg cursor-pointer transition ${
                            chosenVal === localVal && localVal !== undefined
                              ? "bg-[#3b82f6]/10 border-[#3b82f6] text-white"
                              : "border-[#1f2937] text-gray-500 hover:border-gray-700"
                          }`}
                        >
                          <span className="block font-bold text-gray-400">Local :</span>
                          <span className="break-all">{localVal !== undefined ? String(localVal) : "—"}</span>
                        </div>
                        {/* Incoming Source Selection */}
                        <div
                          onClick={() => selectFieldSource(key, incomingVal)}
                          className={`p-2 border rounded-lg cursor-pointer transition ${
                            chosenVal === incomingVal && incomingVal !== undefined
                              ? "bg-[#3b82f6]/10 border-[#3b82f6] text-white"
                              : "border-[#1f2937] text-gray-500 hover:border-gray-700"
                          }`}
                        >
                          <span className="block font-bold text-gray-400">Entrant :</span>
                          <span className="break-all">{incomingVal !== undefined ? String(incomingVal) : "—"}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Note & Custom Resolve Button */}
            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-500 uppercase">Note de Résolution</label>
                <input
                  type="text"
                  placeholder="Décrivez la raison de votre choix..."
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                />
              </div>
              <button
                onClick={() => handleResolve("resolved_manual")}
                className="w-full py-2.5 bg-[#8b5cf6] text-white hover:bg-purple-600 text-xs font-semibold rounded-lg transition"
              >
                Appliquer la fusion manuelle
              </button>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
