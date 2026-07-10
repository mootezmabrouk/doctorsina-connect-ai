"use client";
import { useEffect, useState } from "react";

const STATUS_STYLES: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  draft: "bg-gray-100 text-gray-600",
  paused: "bg-yellow-100 text-yellow-700",
  disabled: "bg-red-100 text-red-700",
};

const RUN_STATUS_STYLES: Record<string, string> = {
  success: "text-green-600",
  partial: "text-yellow-600",
  failed: "text-red-600",
  running: "text-blue-600",
  pending: "text-gray-500",
};

export default function ImportsPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [runsByJob, setRunsByJob] = useState<Record<string, any[]>>({});
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [runningJobId, setRunningJobId] = useState<string | null>(null);

  const fetchJobs = () => {
    fetch("/api/imports")
      .then((res) => res.json())
      .then((data) => setJobs(data));
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const toggleActive = async (id: string, status: string) => {
    const action = status === "active" ? "deactivate" : "activate";
    await fetch(`/api/imports/${id}/${action}`, { method: "POST" });
    fetchJobs();
  };

  const triggerRun = async (id: string) => {
    setRunningJobId(id);
    try {
      const res = await fetch(`/api/imports/${id}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ triggered_by: "manual" }),
      });
      const data = await res.json();
      alert(`Run ${data.status} — ${data.records_imported} imported, ${data.records_failed} failed`);
      if (expandedJob === id) fetchRuns(id);
    } finally {
      setRunningJobId(null);
    }
  };

  const deleteJob = async (id: string) => {
    if (!confirm("Supprimer ce job d'import ?")) return;
    await fetch(`/api/imports/${id}`, { method: "DELETE" });
    fetchJobs();
  };

  const fetchRuns = (id: string) => {
    fetch(`/api/imports/${id}/runs`)
      .then((res) => res.json())
      .then((data) => setRunsByJob((prev) => ({ ...prev, [id]: data })));
  };

  const toggleHistory = (id: string) => {
    if (expandedJob === id) {
      setExpandedJob(null);
      return;
    }
    setExpandedJob(id);
    fetchRuns(id);
  };

  return (
    <main className="p-8">
      <h1 className="text-3xl font-bold mb-6">Imports</h1>
      <a
        href="/imports/new"
        className="mb-6 inline-block bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
      >
        + Nouveau Job d'Import
      </a>

      <div className="grid gap-4">
        {jobs.map((job: any) => (
          <div key={job.id} className="border rounded-lg p-4 shadow">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold">{job.name}</h2>
                <p className="text-gray-500">
                  {job.mode} — table cible : {job.target_table}
                </p>
                {job.description && (
                  <p className="text-sm text-gray-400">{job.description}</p>
                )}
              </div>
              <div className="flex gap-2 items-center">
                <button
                  onClick={() => triggerRun(job.id)}
                  disabled={runningJobId === job.id}
                  className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm disabled:opacity-50"
                >
                  {runningJobId === job.id ? "En cours..." : "Lancer"}
                </button>
                <button
                  onClick={() => toggleHistory(job.id)}
                  className="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700 text-sm"
                >
                  Historique
                </button>
                <button
                  onClick={() => deleteJob(job.id)}
                  className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
                >
                  Supprimer
                </button>
                <button
                  onClick={() => toggleActive(job.id, job.status)}
                  className={`px-3 py-1 rounded text-sm text-white ${
                    job.status === "active"
                      ? "bg-red-500 hover:bg-red-600"
                      : "bg-green-600 hover:bg-green-700"
                  }`}
                >
                  {job.status === "active" ? "Désactiver" : "Activer"}
                </button>
                <span
                  className={`px-3 py-1 rounded-full text-sm font-medium ${
                    STATUS_STYLES[job.status] ?? "bg-gray-100 text-gray-600"
                  }`}
                >
                  {job.status}
                </span>
              </div>
            </div>

            {expandedJob === job.id && (
              <div className="mt-4 border-t pt-3">
                <h3 className="text-sm font-semibold text-gray-500 mb-2">
                  Historique des exécutions
                </h3>
                {(runsByJob[job.id] ?? []).length === 0 && (
                  <p className="text-sm text-gray-400">Aucune exécution pour le moment.</p>
                )}
                <div className="flex flex-col gap-2">
                  {(runsByJob[job.id] ?? []).map((run: any) => (
                    <div
                      key={run.id}
                      className="flex justify-between items-center text-sm bg-gray-50 rounded p-2"
                    >
                      <span className={RUN_STATUS_STYLES[run.status] ?? "text-gray-600"}>
                        {run.status}
                      </span>
                      <span className="text-gray-500">
                        lus: {run.records_read} · importés: {run.records_imported} · échoués: {run.records_failed}
                      </span>
                      <span className="text-gray-400">
                        {run.started_at ? new Date(run.started_at).toLocaleString() : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}

        {jobs.length === 0 && (
          <p className="text-gray-400">Aucun job d'import pour le moment.</p>
        )}
      </div>
    </main>
  );
}
