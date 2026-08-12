"use client";
import React, { useEffect, useState } from "react";
import {
  DatabaseIcon,
  TrashIcon,
  CheckIcon,
  PlusIcon,
  HistoryIcon,
  ActivityIcon,
} from "../components/Icons";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/20",
  draft: "bg-[#9ca3af]/15 text-[#9ca3af] border border-[#9ca3af]/20",
  disabled: "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/20",
};

const RUN_STATUS_COLORS: Record<string, string> = {
  success: "text-[#10b981] font-semibold",
  partial: "text-[#f59e0b] font-semibold",
  failed: "text-[#ef4444] font-semibold",
  running: "text-[#3b82f6] font-semibold animate-pulse",
  pending: "text-gray-500",
};

export default function ExportsPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [runningJobId, setRunningJobId] = useState<string | null>(null);
  const [runs, setRuns] = useState<any[]>([]);

  const fetchJobs = async () => {
    try {
      const res = await fetch("/api/exports");
      if (res.ok) {
        setJobs(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchRuns = async (jobId: string) => {
    try {
      const res = await fetch(`/api/exports/${jobId}/runs`);
      if (res.ok) {
        setRuns(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleExpand = async (jobId: string) => {
    if (expandedJobId === jobId) {
      setExpandedJobId(null);
      setRuns([]);
    } else {
      setExpandedJobId(jobId);
      fetchRuns(jobId);
    }
  };

  const toggleActive = async (id: string, currentStatus: string) => {
    try {
      const action = currentStatus === "active" ? "deactivate" : "activate";
      await fetch(`/api/exports/${id}/${action}`, { method: "POST" });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const triggerRun = async (id: string) => {
    setRunningJobId(id);
    try {
      const res = await fetch(`/api/exports/${id}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ triggered_by: "manual" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(
          `Export terminé avec succès !\nStatut: ${data.status}\nExportés: ${data.records_exported}\nDestination: ${data.output_location || "Connecteur cible"}`
        );
      } else {
        alert(`Échec de l'export: ${data.detail || "Erreur interne"}`);
      }
      if (expandedJobId === id) {
        fetchRuns(id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setRunningJobId(null);
    }
  };

  const deleteJob = async (id: string) => {
    if (!confirm("Supprimer ce job d'exportation ?")) return;
    try {
      await fetch(`/api/exports/${id}`, { method: "DELETE" });
      if (expandedJobId === id) setExpandedJobId(null);
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Gestion des Exports</h1>
          <p className="text-xs text-gray-400 font-medium">
            Extrayez les données cliniques traitées et envoyez-les aux dossiers médicaux externes.
          </p>
        </div>
        <a
          href="/exports/new"
          className="flex items-center gap-1.5 bg-[#3b82f6] text-white px-4 py-2 rounded-lg text-xs font-semibold hover:bg-blue-600 transition shadow"
        >
          <PlusIcon size={14} />
          Nouveau Job d'Export
        </a>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="bg-[#141b2d] border border-[#1f2937] rounded-xl h-20 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job: any) => {
            const isExpanded = expandedJobId === job.id;
            return (
              <div
                key={job.id}
                className="bg-[#141b2d] border border-[#1f2937] rounded-xl overflow-hidden shadow-sm"
              >
                {/* Header Row */}
                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-6 h-6 rounded bg-[#8b5cf6]/10 text-[#8b5cf6] flex items-center justify-center">
                        <DatabaseIcon size={14} />
                      </span>
                      <h3 className="text-sm font-bold text-white">{job.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${STATUS_COLORS[job.status] || STATUS_COLORS.draft}`}>
                        {job.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400">
                      Destination : <span className="font-semibold text-gray-300">{job.destination_type}</span> · Format :{" "}
                      <span className="font-semibold text-gray-300">{job.format}</span>
                      {job.connector_id && " (via connecteur)"}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end md:self-center">
                    <button
                      onClick={() => triggerRun(job.id)}
                      disabled={runningJobId === job.id}
                      className="px-3 py-1.5 bg-[#3b82f6]/20 border border-[#3b82f6]/30 text-xs font-semibold text-[#60a5fa] rounded-lg hover:bg-[#3b82f6]/30 transition disabled:opacity-50"
                    >
                      {runningJobId === job.id ? "Export en cours..." : "Lancer"}
                    </button>
                    <button
                      onClick={() => toggleExpand(job.id)}
                      className="px-3 py-1.5 bg-[#131b2e] border border-[#1f2937] text-xs font-semibold text-gray-300 rounded-lg hover:text-white hover:border-[#3b82f6] transition"
                    >
                      {isExpanded ? "Fermer" : "Historique"}
                    </button>
                    <button
                      onClick={() => toggleActive(job.id, job.status)}
                      className={`px-3 py-1.5 border text-xs font-semibold rounded-lg transition ${
                        job.status === "active"
                          ? "bg-[#ef4444]/15 border-[#ef4444]/35 text-[#f87171] hover:bg-[#ef4444]/25"
                          : "bg-[#10b981]/15 border-[#10b981]/35 text-[#34d399] hover:bg-[#10b981]/25"
                      }`}
                    >
                      {job.status === "active" ? "Pause" : "Activer"}
                    </button>
                    <button
                      onClick={() => deleteJob(job.id)}
                      className="p-1.5 bg-[#ef4444]/10 text-[#f87171] hover:bg-[#ef4444]/25 border border-[#ef4444]/20 rounded-lg transition"
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>

                {/* Expanded Details Pane */}
                {isExpanded && (
                  <div className="border-t border-[#1f2937] p-5 bg-[#111827]/40">
                    {/* Execution History */}
                    <div className="space-y-4 max-w-3xl">
                      <div className="flex items-center gap-1.5 border-b border-[#1f2937] pb-2">
                        <HistoryIcon className="text-[#3b82f6]" size={16} />
                        <h4 className="text-xs font-bold text-white">Historique d'exécution</h4>
                      </div>
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                        {runs.map((run: any) => (
                          <div
                            key={run.id}
                            className="bg-[#131b2e] border border-[#1f2937] rounded-lg p-3 text-xs flex flex-col md:flex-row justify-between md:items-center gap-2"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={RUN_STATUS_COLORS[run.status] || "text-gray-400"}>
                                  {run.status.toUpperCase()}
                                </span>
                                <span className="text-[10px] text-gray-500">
                                  {run.started_at ? new Date(run.started_at).toLocaleString() : "—"}
                                </span>
                              </div>
                              <div className="flex gap-4 text-[10px] text-gray-400 mt-1">
                                <span>Lus : <strong className="text-white">{run.records_read}</strong></span>
                                <span>Exportés : <strong className="text-[#10b981]">{run.records_exported}</strong></span>
                                <span>Échoués : <strong className="text-[#ef4444]">{run.records_failed}</strong></span>
                              </div>
                            </div>
                            {run.output_location && (
                              <div className="text-[10px] bg-[#0b0f19] px-2 py-1 rounded border border-[#1f2937] text-gray-400 font-mono truncate max-w-xs md:max-w-sm" title={run.output_location}>
                                {run.output_location}
                              </div>
                            )}
                          </div>
                        ))}
                        {runs.length === 0 && (
                          <p className="text-xs text-gray-500 py-6 text-center">Aucun historique disponible.</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {jobs.length === 0 && (
            <div className="text-center py-16 bg-[#141b2d] border border-[#1f2937] rounded-xl text-gray-500">
              Aucun job d'exportation configuré.
            </div>
          )}
        </div>
      )}
    </div>
  );
}