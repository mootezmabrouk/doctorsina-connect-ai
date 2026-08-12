"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const DESTINATIONS = [
  { value: "DOCTORSINA", label: "DoctorSina (interne)" },
  { value: "DMI_EXTERNE", label: "DMI externe" },
  { value: "ERP", label: "ERP" },
  { value: "PHARMACIE", label: "Pharmacie" },
  { value: "LABORATOIRE", label: "Laboratoire" },
  { value: "ASSURANCE", label: "Assurance" },
];

const FORMATS = ["CSV", "EXCEL", "XML", "JSON", "FHIR"];

export default function NewExportJobPage() {
  const router = useRouter();
  const [connectors, setConnectors] = useState<any[]>([]);
  const [loadingConnectors, setLoadingConnectors] = useState(true);
  const [useConnector, setUseConnector] = useState(false);

  const [form, setForm] = useState({
    name: "",
    description: "",
    destination_type: "DOCTORSINA",
    format: "CSV",
    connector_id: "",
    source_config: '{\n  "table": "patients"\n}',
    target_config: '{\n  "output_path": "./exports/patients.csv"\n}',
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
          setConnectors(data);
          if (data.length > 0) {
            setForm((f) => ({ ...f, connector_id: data[0].id }));
          }
        }
      } catch (err) {
        console.error("Error fetching connectors:", err);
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
      setError("Le nom de la tâche d'exportation est obligatoire.");
      setSubmitting(false);
      return;
    }

    let parsedSourceConfig = {};
    let parsedTargetConfig = {};
    try {
      parsedSourceConfig = JSON.parse(form.source_config || "{}");
    } catch {
      setError("Source config invalide - doit être un JSON valide");
      setSubmitting(false);
      return;
    }
    try {
      parsedTargetConfig = JSON.parse(form.target_config || "{}");
    } catch {
      setError("Target config invalide - doit être un JSON valide");
      setSubmitting(false);
      return;
    }

    const payload = {
      name: form.name,
      description: form.description,
      destination_type: form.destination_type,
      format: useConnector ? null : form.format,
      connector_id: useConnector ? form.connector_id : null,
      source_config: parsedSourceConfig,
      target_config: parsedTargetConfig,
      created_by: form.created_by,
    };

    try {
      const res = await fetch("/api/exports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        router.push("/exports");
      } else {
        const errData = await res.json().catch(() => null);
        setError(errData?.detail || "La création du job d'export a échoué.");
      }
    } catch (err) {
      setError("Erreur réseau lors du contact avec le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUseConnectorToggle = (checked: boolean) => {
    setUseConnector(checked);
    if (checked) {
      setForm((f) => ({
        ...f,
        target_config: '{\n  "endpoint": "/patients"\n}',
      }));
    } else {
      setForm((f) => ({
        ...f,
        target_config: '{\n  "output_path": "./exports/patients.csv"\n}',
      }));
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Nouveau Job d'Export</h1>
        <p className="text-xs text-gray-400">
          Configurez un flux d'extraction de données cliniques vers un fichier plat ou un serveur externe.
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
          <label className="text-[10px] font-bold text-gray-500 uppercase">Nom de la Tâche</label>
          <input
            type="text"
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
            placeholder="Ex: Export Patients DMI Clinique, Sauvegarde FHIR"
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
            placeholder="Décrivez les objectifs de cette extraction de données"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        {/* Destination Type */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Type de Destination</label>
          <select
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition"
            value={form.destination_type}
            onChange={(e) => setForm({ ...form, destination_type: e.target.value })}
          >
            {DESTINATIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        {/* Use Connector toggle */}
        <label className="flex items-center gap-2.5 text-xs text-gray-400 select-none cursor-pointer">
          <input
            type="checkbox"
            checked={useConnector}
            onChange={(e) => handleUseConnectorToggle(e.target.checked)}
            className="w-4 h-4 accent-[#3b82f6]"
          />
          <span>Pousser via un connecteur configuré (sinon, export local sur disque)</span>
        </label>

        {/* DYNAMIC CONNECTOR CONFIG */}
        {useConnector ? (
          <>
            <div className="flex flex-col gap-1.5 border-t border-[#1f2937] pt-4">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Connecteur de Destination</label>
              <select
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition"
                value={form.connector_id}
                onChange={(e) => setForm({ ...form, connector_id: e.target.value })}
                disabled={loadingConnectors}
              >
                {loadingConnectors ? (
                  <option value="">Chargement...</option>
                ) : connectors.length === 0 ? (
                  <option value="">Aucun connecteur disponible</option>
                ) : (
                  connectors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.type})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Configuration de Cible (Target JSON)</label>
              <textarea
                rows={3}
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white font-mono focus:outline-none focus:border-[#3b82f6] transition"
                value={form.target_config}
                onChange={(e) => setForm({ ...form, target_config: e.target.value })}
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1.5 border-t border-[#1f2937] pt-4">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Format d'Export</label>
              <select
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition"
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value })}
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Chemin du Fichier Cible (Target JSON)</label>
              <textarea
                rows={2}
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white font-mono focus:outline-none focus:border-[#3b82f6] transition"
                value={form.target_config}
                onChange={(e) => setForm({ ...form, target_config: e.target.value })}
              />
            </div>
          </>
        )}

        {/* Source Config JSON */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Configuration d'Extraction Source (Source JSON)</label>
          <textarea
            rows={3}
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white font-mono focus:outline-none focus:border-[#3b82f6] transition"
            value={form.source_config}
            onChange={(e) => setForm({ ...form, source_config: e.target.value })}
          />
        </div>

        {/* SUBMIT BUTTONS */}
        <div className="flex gap-4 pt-4 border-t border-[#1f2937] text-xs font-semibold">
          <button
            type="button"
            onClick={() => router.push("/exports")}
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