"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function NewImportJobPage() {
  const router = useRouter();
  const [connectors, setConnectors] = useState<any[]>([]);
  const [loadingConnectors, setLoadingConnectors] = useState(true);

  const [form, setForm] = useState({
    name: "",
    description: "",
    connector_id: "",
    mode: "manual",
    target_table: "patients",
    source_config: "{}",
    schedule_cron: "",
    incremental_field: "",
    created_by: "admin",
  });

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchConnectors = async () => {
      try {
        const res = await fetch("/api/connectors");
        if (res.ok) {
          const data = await res.json();
          // Filter only enabled ones or all? Usually all, but show type.
          setConnectors(data);
          if (data.length > 0) {
            setForm((f) => ({ ...f, connector_id: data[0].id }));
          }
        }
      } catch (err) {
        console.error("Error loading connectors:", err);
      } finally {
        setLoadingConnectors(false);
      }
    };
    fetchConnectors();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    if (!form.name.trim()) {
      setError("Le nom de la tâche d'importation est obligatoire.");
      setSubmitting(false);
      return;
    }

    if (!form.connector_id) {
      setError("Veuillez sélectionner un connecteur source.");
      setSubmitting(false);
      return;
    }

    let parsedSourceConfig = {};
    try {
      parsedSourceConfig = JSON.parse(form.source_config || "{}");
    } catch {
      setError("Source config invalide - doit être un JSON valide (ex: {})");
      setSubmitting(false);
      return;
    }

    const payload = {
      name: form.name,
      description: form.description,
      connector_id: form.connector_id,
      mode: form.mode,
      target_table: form.target_table,
      source_config: parsedSourceConfig,
      schedule_cron: form.mode === "scheduled" ? form.schedule_cron || null : null,
      incremental_field: form.mode === "incremental" ? form.incremental_field || null : null,
      created_by: form.created_by,
    };

    try {
      const res = await fetch("/api/imports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        router.push("/imports");
      } else {
        const errData = await res.json().catch(() => null);
        setError(errData?.detail || "La création de la tâche d'importation a échoué.");
      }
    } catch (err) {
      setError("Erreur réseau lors de la création de l'import.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleModeChange = (newMode: string) => {
    let sourceConfDefault = "{}";
    if (newMode === "scheduled") {
      sourceConfDefault = '{\n  "endpoint": "/patients",\n  "params": {}\n}';
    } else if (newMode === "incremental") {
      sourceConfDefault = '{\n  "table": "patients",\n  "batch_size": 100\n}';
    } else {
      sourceConfDefault = '{\n  "endpoint": "/patients"\n}';
    }
    setForm((f) => ({
      ...f,
      mode: newMode,
      source_config: sourceConfDefault,
    }));
  };

  return (
    <div className="p-8 space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Nouveau Job d'Import</h1>
        <p className="text-xs text-gray-400">
          Configurez un flux d'intégration de données depuis une source externe vers votre base locale.
        </p>
      </div>

      {error && (
        <div className="bg-[#ef4444]/15 border border-[#ef4444]/20 text-[#f87171] p-3 rounded-lg text-xs font-semibold">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 space-y-5 shadow">
        {/* Nom */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Nom du Job</label>
          <input
            type="text"
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
            placeholder="Ex: Sync Patients Clinique A, Import Hebdo CSV"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>

        {/* Description */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Description</label>
          <textarea
            rows={2}
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
            placeholder="Décrivez les objectifs ou contraintes de cette intégration"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        {/* Connecteur Source Selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Connecteur Source</label>
          <select
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition"
            value={form.connector_id}
            onChange={(e) => setForm({ ...form, connector_id: e.target.value })}
            disabled={loadingConnectors}
          >
            {loadingConnectors ? (
              <option value="">Chargement des connecteurs...</option>
            ) : connectors.length === 0 ? (
              <option value="">Aucun connecteur disponible - créez-en un d'abord</option>
            ) : (
              connectors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))
            )}
          </select>
        </div>

        {/* Mode */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Mode d'intégration</label>
          <select
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition"
            value={form.mode}
            onChange={(e) => handleModeChange(e.target.value)}
          >
            <option value="manual">Manuel (lancement manuel à la demande)</option>
            <option value="automatic">Automatique (sur événement / webhooks)</option>
            <option value="scheduled">Planifié (APScheduler avec expression cron)</option>
            <option value="incremental">Incrémental (filtre sur champ de date)</option>
          </select>
        </div>

        {/* Target Table */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Table cible locale</label>
          <input
            type="text"
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white font-mono placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
            placeholder="patients"
            value={form.target_table}
            onChange={(e) => setForm({ ...form, target_table: e.target.value })}
          />
        </div>

        {/* Conditional Mode Fields */}
        {form.mode === "scheduled" && (
          <div className="flex flex-col gap-1.5 border-t border-[#1f2937] pt-4">
            <label className="text-[10px] font-bold text-gray-500 uppercase">Planification Cron (schedule_cron)</label>
            <input
              type="text"
              className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 font-mono focus:outline-none focus:border-[#3b82f6] transition"
              placeholder="*/30 * * * * (toutes les 30 min)"
              value={form.schedule_cron}
              onChange={(e) => setForm({ ...form, schedule_cron: e.target.value })}
            />
          </div>
        )}

        {form.mode === "incremental" && (
          <div className="flex flex-col gap-1.5 border-t border-[#1f2937] pt-4">
            <label className="text-[10px] font-bold text-gray-500 uppercase">Champ incrémental (Cursor field)</label>
            <input
              type="text"
              className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 font-mono focus:outline-none focus:border-[#3b82f6] transition"
              placeholder="updated_at"
              value={form.incremental_field}
              onChange={(e) => setForm({ ...form, incremental_field: e.target.value })}
            />
          </div>
        )}

        {/* Source Config JSON */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Configuration de la Source (JSON)</label>
          <textarea
            rows={4}
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 font-mono focus:outline-none focus:border-[#3b82f6] transition"
            value={form.source_config}
            onChange={(e) => setForm({ ...form, source_config: e.target.value })}
          />
        </div>

        {/* SUBMIT BUTTONS */}
        <div className="flex gap-4 pt-4 border-t border-[#1f2937] text-xs font-semibold">
          <button
            type="button"
            onClick={() => router.push("/imports")}
            className="flex-1 py-2.5 bg-[#131b2e] border border-[#1f2937] text-gray-300 hover:text-white rounded-lg transition"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2.5 bg-[#3b82f6] text-white hover:bg-blue-600 rounded-lg transition disabled:opacity-50"
          >
            {submitting ? "Création..." : "Créer le Job"}
          </button>
        </div>
      </form>
    </div>
  );
}