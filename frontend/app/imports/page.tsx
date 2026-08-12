"use client";
import React, { useEffect, useState } from "react";
import {
  ClockIcon,
  TrashIcon,
  CheckIcon,
  PlusIcon,
  HistoryIcon,
  ActivityIcon,
} from "../components/Icons";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/20",
  draft: "bg-[#9ca3af]/15 text-[#9ca3af] border border-[#9ca3af]/20",
  paused: "bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/20",
  disabled: "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/20",
};

const RUN_STATUS_COLORS: Record<string, string> = {
  success: "text-[#10b981] font-semibold",
  partial: "text-[#f59e0b] font-semibold",
  failed: "text-[#ef4444] font-semibold",
  running: "text-[#3b82f6] font-semibold animate-pulse",
  pending: "text-gray-500",
};

export default function ImportsPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [runningJobId, setRunningJobId] = useState<string | null>(null);
  
  // Details data for expanded job
  const [runs, setRuns] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [showAddRuleForm, setShowAddRuleForm] = useState(false);
  const [newRule, setNewRule] = useState({
    field: "",
    rule_type: "required",
    rule_config: "{}",
    is_active: true,
  });

  const fetchJobs = async () => {
    try {
      const res = await fetch("/api/imports");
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
      const res = await fetch(`/api/imports/${jobId}/runs`);
      if (res.ok) {
        setRuns(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchRules = async (jobId: string) => {
    try {
      const res = await fetch(`/api/imports/${jobId}/validation-rules`);
      if (res.ok) {
        setRules(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleExpand = async (jobId: string) => {
    if (expandedJobId === jobId) {
      setExpandedJobId(null);
      setRuns([]);
      setRules([]);
      setShowAddRuleForm(false);
    } else {
      setExpandedJobId(jobId);
      setShowAddRuleForm(false);
      fetchRuns(jobId);
      fetchRules(jobId);
    }
  };

  const toggleActive = async (id: string, currentStatus: string) => {
    try {
      const action = currentStatus === "active" ? "deactivate" : "activate";
      await fetch(`/api/imports/${id}/${action}`, { method: "POST" });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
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
      alert(`Importation finalisée !\nStatut: ${data.status}\nImportés: ${data.records_imported} | Échoués: ${data.records_failed}`);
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
    if (!confirm("Supprimer ce job d'importation ?")) return;
    try {
      await fetch(`/api/imports/${id}`, { method: "DELETE" });
      if (expandedJobId === id) setExpandedJobId(null);
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddRule = async (e: React.FormEvent, jobId: string) => {
    e.preventDefault();
    if (!newRule.field.trim()) {
      alert("Le champ est obligatoire.");
      return;
    }
    let parsedConfig = {};
    try {
      parsedConfig = JSON.parse(newRule.rule_config);
    } catch {
      alert("Config JSON invalide.");
      return;
    }

    try {
      const res = await fetch(`/api/imports/${jobId}/validation-rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field: newRule.field,
          rule_type: newRule.rule_type,
          rule_config: parsedConfig,
          is_active: newRule.is_active,
        }),
      });

      if (res.ok) {
        setShowAddRuleForm(false);
        setNewRule({ field: "", rule_type: "required", rule_config: "{}", is_active: true });
        fetchRules(jobId);
      } else {
        alert("Échec de l'ajout de la règle.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Gestion des Imports</h1>
          <p className="text-xs text-gray-400 font-medium">
            Planifiez des tâches automatiques pour importer des données cliniques et valider leur intégrité.
          </p>
        </div>
        <a
          href="/imports/new"
          className="flex items-center gap-1.5 bg-[#3b82f6] text-white px-4 py-2 rounded-lg text-xs font-semibold hover:bg-blue-600 transition shadow"
        >
          <PlusIcon size={14} />
          Nouveau Job d'Import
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
                      <span className="w-6 h-6 rounded bg-[#f59e0b]/10 text-[#f59e0b] flex items-center justify-center">
                        <ClockIcon size={14} />
                      </span>
                      <h3 className="text-sm font-bold text-white">{job.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${STATUS_COLORS[job.status] || STATUS_COLORS.draft}`}>
                        {job.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400">
                      Table cible : <span className="font-mono text-gray-300">{job.target_table}</span> · Mode :{" "}
                      <span className="font-semibold text-gray-300">{job.mode}</span>
                      {job.schedule_cron && ` (${job.schedule_cron})`}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end md:self-center">
                    <button
                      onClick={() => triggerRun(job.id)}
                      disabled={runningJobId === job.id}
                      className="px-3 py-1.5 bg-[#3b82f6]/20 border border-[#3b82f6]/30 text-xs font-semibold text-[#60a5fa] rounded-lg hover:bg-[#3b82f6]/30 transition disabled:opacity-50"
                    >
                      {runningJobId === job.id ? "Import en cours..." : "Lancer"}
                    </button>
                    <button
                      onClick={() => toggleExpand(job.id)}
                      className="px-3 py-1.5 bg-[#131b2e] border border-[#1f2937] text-xs font-semibold text-gray-300 rounded-lg hover:text-white hover:border-[#3b82f6] transition"
                    >
                      {isExpanded ? "Fermer" : "Détails & Règles"}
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
                  <div className="border-t border-[#1f2937] p-5 bg-[#111827]/40 grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Execution History */}
                    <div className="space-y-4">
                      <div className="flex items-center gap-1.5 border-b border-[#1f2937] pb-2">
                        <HistoryIcon className="text-[#3b82f6]" size={16} />
                        <h4 className="text-xs font-bold text-white">Historique d'exécution</h4>
                      </div>
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                        {runs.map((run: any) => (
                          <div
                            key={run.id}
                            className="bg-[#131b2e] border border-[#1f2937] rounded-lg p-3 text-xs space-y-1"
                          >
                            <div className="flex justify-between items-center">
                              <span className={RUN_STATUS_COLORS[run.status] || "text-gray-400"}>
                                {run.status.toUpperCase()}
                              </span>
                              <span className="text-[10px] text-gray-500">
                                {run.started_at ? new Date(run.started_at).toLocaleString() : "—"}
                              </span>
                            </div>
                            <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                              <span>Lus : <strong className="text-white">{run.records_read}</strong></span>
                              <span>Importés : <strong className="text-[#10b981]">{run.records_imported}</strong></span>
                              <span>Échoués : <strong className="text-[#ef4444]">{run.records_failed}</strong></span>
                            </div>
                            {run.error_log && run.error_log.length > 0 && (
                              <div className="mt-2 text-[9px] text-red-400 bg-red-950/20 border border-red-900/30 p-2 rounded max-h-24 overflow-y-auto font-mono">
                                {run.error_log.map((log: any, idx: number) => (
                                  <div key={idx} className="border-b border-red-950/30 pb-1 mb-1 last:border-0 last:pb-0 last:mb-0">
                                    Ligne {log.line}: {log.message}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                        {runs.length === 0 && (
                          <p className="text-xs text-gray-500 py-6 text-center">Aucune exécution enregistrée.</p>
                        )}
                      </div>
                    </div>

                    {/* Validation Rules */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-[#1f2937] pb-2">
                        <div className="flex items-center gap-1.5">
                          <ActivityIcon className="text-[#f59e0b]" size={16} />
                          <h4 className="text-xs font-bold text-white">Règles de validation</h4>
                        </div>
                        <button
                          onClick={() => setShowAddRuleForm(!showAddRuleForm)}
                          className="px-2 py-0.5 bg-[#f59e0b]/20 hover:bg-[#f59e0b]/35 border border-[#f59e0b]/30 text-[10px] font-bold text-[#fbbf24] rounded transition"
                        >
                          {showAddRuleForm ? "Annuler" : "+ Règle"}
                        </button>
                      </div>

                      {showAddRuleForm && (
                        <form
                          onSubmit={(e) => handleAddRule(e, job.id)}
                          className="bg-[#131b2e] border border-[#1f2937] rounded-lg p-4 space-y-3"
                        >
                          <div className="grid grid-cols-2 gap-3">
                            <div className="flex flex-col gap-1">
                              <label className="text-[9px] font-bold text-gray-500 uppercase">Nom du champ</label>
                              <input
                                type="text"
                                className="px-2.5 py-1.5 bg-[#0b0f19] border border-[#1f2937] rounded text-xs text-white"
                                placeholder="ex: cin, email"
                                value={newRule.field}
                                onChange={(e) => setNewRule({ ...newRule, field: e.target.value })}
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[9px] font-bold text-gray-500 uppercase">Type de règle</label>
                              <select
                                className="px-2.5 py-1.5 bg-[#0b0f19] border border-[#1f2937] rounded text-xs text-white"
                                value={newRule.rule_type}
                                onChange={(e) => setNewRule({ ...newRule, rule_type: e.target.value })}
                              >
                                <option value="required">Requis (Required)</option>
                                <option value="type">Type de données</option>
                                <option value="regex">Validation Regex</option>
                                <option value="range">Intervalle (Range)</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] font-bold text-gray-500 uppercase">Configuration de la règle (JSON)</label>
                            <textarea
                              rows={2}
                              className="px-2.5 py-1.5 bg-[#0b0f19] border border-[#1f2937] rounded text-xs text-white font-mono"
                              placeholder='ex: {"regex": "^[0-9]{8}$"}'
                              value={newRule.rule_config}
                              onChange={(e) => setNewRule({ ...newRule, rule_config: e.target.value })}
                            />
                          </div>

                          <button
                            type="submit"
                            className="w-full py-1.5 bg-[#f59e0b] hover:bg-[#d97706] text-white text-xs font-bold rounded transition"
                          >
                            Ajouter la règle
                          </button>
                        </form>
                      )}

                      <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                        {rules.map((rule: any) => (
                          <div
                            key={rule.id}
                            className="bg-[#131b2e] border border-[#1f2937] rounded-lg p-3 text-xs flex justify-between items-start"
                          >
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-white">{rule.field}</span>
                                <span className="bg-[#f59e0b]/15 text-[#fbbf24] px-1 py-0.2 rounded text-[8px] font-bold capitalize">
                                  {rule.rule_type}
                                </span>
                              </div>
                              {Object.keys(rule.rule_config).length > 0 && (
                                <pre className="text-[9px] text-gray-400 font-mono mt-1 bg-[#0b0f19] p-1.5 rounded">
                                  {JSON.stringify(rule.rule_config)}
                                </pre>
                              )}
                            </div>
                            <span
                              className={`w-2 h-2 rounded-full ${rule.is_active ? "bg-[#10b981]" : "bg-gray-500"}`}
                              title={rule.is_active ? "Active" : "Inactive"}
                            />
                          </div>
                        ))}
                        {rules.length === 0 && (
                          <p className="text-xs text-gray-500 py-6 text-center">Aucune règle de validation configurée.</p>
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
              Aucun job d'importation configuré.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
