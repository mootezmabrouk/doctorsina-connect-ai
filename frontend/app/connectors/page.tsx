"use client";
import React, { useEffect, useState } from "react";
import {
  FlaskIcon,
  TrashIcon,
  CheckIcon,
  PlusIcon,
  CloseIcon,
  HistoryIcon,
  ActivityIcon,
} from "../components/Icons";

export default function ConnectorsPage() {
  const [connectors, setConnectors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConnector, setSelectedConnector] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<"config" | "logs" | "versions">("config");
  const [logs, setLogs] = useState<any[]>([]);
  const [versions, setVersions] = useState<any[]>([]);
  const [supervising, setSupervising] = useState(false);

  const fetchConnectors = async () => {
    try {
      const res = await fetch("/api/connectors");
      if (res.ok) {
        const data = await res.json();
        setConnectors(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConnectors();
  }, []);

  const toggleStatus = async (id: string, enabled: boolean) => {
    try {
      const action = enabled ? "deactivate" : "activate";
      await fetch(`/api/connectors/${id}/${action}`, { method: "PATCH" });
      fetchConnectors();
      if (selectedConnector?.id === id) {
        setSelectedConnector((prev: any) => ({ ...prev, is_enabled: !enabled }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const testConnection = async (id: string) => {
    try {
      const res = await fetch(`/api/connectors/${id}/test`, { method: "POST" });
      const data = await res.json();
      alert(`Résultat du test: ${data.status} — ${data.message || "Aucun message"}`);
      if (selectedConnector?.id === id) fetchLogs(id);
    } catch (err) {
      console.error(err);
    }
  };

  const runSupervision = async (id: string) => {
    setSupervising(true);
    try {
      const res = await fetch(`/api/connectors/${id}/supervise`, { method: "POST" });
      const data = await res.json();
      alert(`Supervision exécutée: ${data.status} — ${data.message || "Vérifié"}`);
      if (selectedConnector?.id === id) fetchLogs(id);
    } catch (err) {
      console.error(err);
    } finally {
      setSupervising(false);
    }
  };

  const deleteConnector = async (id: string) => {
    if (!confirm("Supprimer ce connecteur définitivement ?")) return;
    try {
      await fetch(`/api/connectors/${id}`, { method: "DELETE" });
      setSelectedConnector(null);
      fetchConnectors();
    } catch (err) {
      console.error(err);
    }
  };

  const fetchLogs = async (id: string) => {
    try {
      const res = await fetch(`/api/connectors/${id}/logs`);
      if (res.ok) {
        setLogs(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchVersions = async (id: string) => {
    try {
      const res = await fetch(`/api/connectors/${id}/versions`);
      if (res.ok) {
        setVersions(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRollback = async (connectorId: string, versionNum: number) => {
    if (!confirm(`Rétablir le connecteur à la version ${versionNum} ?`)) return;
    try {
      const res = await fetch(
        `/api/connectors/${connectorId}/versions/${versionNum}/rollback?changed_by=admin`,
        { method: "POST" }
      );
      if (res.ok) {
        alert("Connecteur restauré avec succès !");
        fetchConnectors();
        setSelectedConnector(await res.json());
        fetchVersions(connectorId);
      } else {
        alert("Le rollback a échoué.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openDetails = (connector: any) => {
    setSelectedConnector(connector);
    setActiveTab("config");
    fetchLogs(connector.id);
    fetchVersions(connector.id);
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto flex h-full relative">
      <div className="flex-1 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Gestion des Connecteurs</h1>
            <p className="text-xs text-gray-400">
              Configurez, testez, supervisez et versionnez vos liaisons de données externes.
            </p>
          </div>
          <a
            href="/connectors/new"
            className="flex items-center gap-1.5 bg-[#3b82f6] text-white px-4 py-2 rounded-lg text-xs font-semibold hover:bg-blue-600 transition shadow"
          >
            <PlusIcon size={14} />
            Nouveau Connecteur
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-[#141b2d] border border-[#1f2937] rounded-xl h-44 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {connectors.map((c: any) => {
              const isSelected = selectedConnector?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => openDetails(c)}
                  className={`bg-[#141b2d] border rounded-xl p-5 shadow-sm hover:border-[#3b82f6]/50 transition duration-300 cursor-pointer flex flex-col justify-between h-48 relative ${
                    isSelected ? "border-[#3b82f6] ring-1 ring-[#3b82f6]" : "border-[#1f2937]"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-[#3b82f6]/10 text-[#3b82f6] flex items-center justify-center">
                          <FlaskIcon size={16} />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-white truncate max-w-[150px]">{c.name}</h3>
                          <p className="text-[10px] text-gray-500 font-mono">{c.type}</p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          c.is_enabled
                            ? "bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/20"
                            : "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/20"
                        }`}
                      >
                        {c.is_enabled ? "Actif" : "Inactif"}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 line-clamp-2 mt-2">{c.description || "Aucune description."}</p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#1f2937] pt-3 mt-4">
                    <span className="text-[10px] text-gray-500">v{c.version || 1}</span>
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => testConnection(c.id)}
                        className="px-2 py-1 bg-[#131b2e] border border-[#1f2937] text-xs text-gray-300 rounded hover:text-white hover:border-[#3b82f6] transition"
                      >
                        Tester
                      </button>
                      <button
                        onClick={() => toggleStatus(c.id, c.is_enabled)}
                        className={`px-2 py-1 rounded text-xs text-white transition ${
                          c.is_enabled ? "bg-[#ef4444]/20 hover:bg-[#ef4444]/35 text-[#f87171]" : "bg-[#10b981]/20 hover:bg-[#10b981]/35 text-[#34d399]"
                        }`}
                      >
                        {c.is_enabled ? "Désactiver" : "Activer"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {connectors.length === 0 && (
              <div className="col-span-3 text-center py-16 bg-[#141b2d] border border-[#1f2937] rounded-xl text-gray-500">
                Aucun connecteur configuré pour le moment.
              </div>
            )}
          </div>
        )}
      </div>

      {/* DETAILS SLIDEOUT DRAWER */}
      {selectedConnector && (
        <aside className="w-96 bg-[#111827] border-l border-[#1f2937] p-6 h-full flex flex-col justify-between absolute right-0 top-0 bottom-0 shadow-2xl z-20 overflow-y-auto">
          <div>
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-base font-bold text-white">{selectedConnector.name}</h3>
                <p className="text-xs text-gray-400 font-mono">{selectedConnector.type}</p>
              </div>
              <button
                onClick={() => setSelectedConnector(null)}
                className="text-gray-500 hover:text-white p-1 rounded-lg hover:bg-[#1f2937] transition"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* TAB BUTTONS */}
            <div className="flex border-b border-[#1f2937] mb-6 text-xs font-semibold">
              <button
                onClick={() => setActiveTab("config")}
                className={`pb-2.5 px-3 border-b-2 transition ${
                  activeTab === "config" ? "border-[#3b82f6] text-white" : "border-transparent text-gray-500 hover:text-gray-300"
                }`}
              >
                Configuration
              </button>
              <button
                onClick={() => setActiveTab("logs")}
                className={`pb-2.5 px-3 border-b-2 transition ${
                  activeTab === "logs" ? "border-[#3b82f6] text-white" : "border-transparent text-gray-500 hover:text-gray-300"
                }`}
              >
                Logs
              </button>
              <button
                onClick={() => setActiveTab("versions")}
                className={`pb-2.5 px-3 border-b-2 transition ${
                  activeTab === "versions" ? "border-[#3b82f6] text-white" : "border-transparent text-gray-500 hover:text-gray-300"
                }`}
              >
                Versions
              </button>
            </div>

            {/* TAB CONTENT: CONFIG */}
            {activeTab === "config" && (
              <div className="space-y-4">
                <div>
                  <h5 className="text-[10px] font-bold text-gray-500 uppercase mb-1">Description</h5>
                  <p className="text-xs text-gray-300 bg-[#131b2e] p-3 rounded-lg border border-[#1f2937]">
                    {selectedConnector.description || "Aucune description fournie."}
                  </p>
                </div>
                <div>
                  <h5 className="text-[10px] font-bold text-gray-500 uppercase mb-1">Configuration Technique</h5>
                  <pre className="text-[10px] text-gray-300 bg-[#131b2e] p-3 rounded-lg border border-[#1f2937] overflow-x-auto font-mono">
                    {JSON.stringify(selectedConnector.config, null, 2)}
                  </pre>
                </div>
                <div className="pt-4 border-t border-[#1f2937] flex gap-3">
                  <button
                    onClick={() => runSupervision(selectedConnector.id)}
                    disabled={supervising}
                    className="flex-1 py-2 bg-[#3b82f6]/20 text-[#60a5fa] hover:bg-[#3b82f6]/30 text-xs font-semibold rounded-lg transition border border-[#3b82f6]/30 disabled:opacity-50"
                  >
                    Superviser
                  </button>
                  <button
                    onClick={() => deleteConnector(selectedConnector.id)}
                    className="p-2 bg-[#ef4444]/20 text-[#f87171] hover:bg-[#ef4444]/30 rounded-lg transition border border-[#ef4444]/30"
                  >
                    <TrashIcon size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* TAB CONTENT: LOGS */}
            {activeTab === "logs" && (
              <div className="space-y-3">
                <h5 className="text-[10px] font-bold text-gray-500 uppercase">Historique de Supervision</h5>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {logs.map((log: any) => (
                    <div key={log.id} className="bg-[#131b2e] border border-[#1f2937] rounded-lg p-3 text-xs space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-gray-300">{log.event_type}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            log.status === "SUCCESS" ? "bg-[#10b981]/15 text-[#10b981]" : "bg-[#ef4444]/15 text-[#ef4444]"
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>
                      {log.latency_ms && <p className="text-[10px] text-gray-500">Temps de réponse: {log.latency_ms}ms</p>}
                      {log.message && <p className="text-[10px] text-gray-400 font-mono break-all">{log.message}</p>}
                      <p className="text-[9px] text-gray-600">{new Date(log.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                  {logs.length === 0 && (
                    <p className="text-center text-xs text-gray-500 py-6">Aucun log de supervision enregistré.</p>
                  )}
                </div>
              </div>
            )}

            {/* TAB CONTENT: VERSIONS */}
            {activeTab === "versions" && (
              <div className="space-y-3">
                <h5 className="text-[10px] font-bold text-gray-500 uppercase">Historique des modifications</h5>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {versions.map((v: any) => (
                    <div key={v.id} className="bg-[#131b2e] border border-[#1f2937] rounded-lg p-3 text-xs flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-white">Version {v.version_number}</span>
                          {selectedConnector.version === v.version_number && (
                            <span className="bg-[#3b82f6]/15 text-[#3070d6] px-1 py-0.2 rounded text-[8px] font-extrabold">Active</span>
                          )}
                        </div>
                        <p className="text-[9px] text-gray-500 mt-1">{new Date(v.created_at).toLocaleString()}</p>
                      </div>
                      {selectedConnector.version !== v.version_number && (
                        <button
                          onClick={() => handleRollback(selectedConnector.id, v.version_number)}
                          className="px-2 py-1 bg-[#8b5cf6]/20 hover:bg-[#8b5cf6]/35 border border-[#8b5cf6]/30 text-[10px] text-[#a78bfa] rounded transition"
                        >
                          Restaurer
                        </button>
                      )}
                    </div>
                  ))}
                  {versions.length === 0 && (
                    <p className="text-center text-xs text-gray-500 py-6">Aucune version enregistrée.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}