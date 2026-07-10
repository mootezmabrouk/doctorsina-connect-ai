"use client";
import { useEffect, useState } from "react";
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

  useEffect(() => {
    fetch("/api/connectors")
      .then((res) => res.json())
      .then((data) => {
        setConnectors(data);
        if (data.length > 0) {
          setForm((f) => ({ ...f, connector_id: data[0].id }));
        }
      });
  }, []);

  const handleSubmit = async () => {
    setError(null);

    let parsedSourceConfig: Record<string, unknown>;
    let parsedTargetConfig: Record<string, unknown>;
    try {
      parsedSourceConfig = JSON.parse(form.source_config || "{}");
    } catch {
      setError("Source config invalide - doit être un JSON valide");
      return;
    }
    try {
      parsedTargetConfig = JSON.parse(form.target_config || "{}");
    } catch {
      setError("Target config invalide - doit être un JSON valide");
      return;
    }

    const res = await fetch("/api/exports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        description: form.description,
        destination_type: form.destination_type,
        format: form.format,
        connector_id: useConnector ? form.connector_id : null,
        source_config: parsedSourceConfig,
        target_config: parsedTargetConfig,
        created_by: form.created_by,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.detail ?? "La création du job a échoué");
      return;
    }

    router.push("/exports");
  };

  return (
    <main className="p-8 max-w-xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Nouveau Job d'Export</h1>

      {error && (
        <div className="mb-4 p-3 bg-red-100 text-red-700 rounded text-sm">{error}</div>
      )}

      <div className="flex flex-col gap-4">
        <input
          className="border rounded p-2"
          placeholder="Nom"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="border rounded p-2"
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />

        <label className="text-sm text-gray-500 -mb-2">Destination</label>
        <select
          className="border rounded p-2"
          value={form.destination_type}
          onChange={(e) => setForm({ ...form, destination_type: e.target.value })}
        >
          {DESTINATIONS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={useConnector}
            onChange={(e) => setUseConnector(e.target.checked)}
          />
          Pousser via un connecteur (sinon : export fichier)
        </label>

        {useConnector ? (
          <>
            <label className="text-sm text-gray-500 -mb-2">Connecteur destination</label>
            <select
              className="border rounded p-2"
              value={form.connector_id}
              onChange={(e) => setForm({ ...form, connector_id: e.target.value })}
            >
              {connectors.length === 0 && <option value="">Aucun connecteur disponible</option>}
              {connectors.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>
            <label className="text-sm text-gray-500 -mb-2">
              Target config (JSON) — ex: {"{"}"endpoint": "/patients"{"}"} ou {"{"}"table": "patients"{"}"}
            </label>
          </>
        ) : (
          <>
            <label className="text-sm text-gray-500 -mb-2">Format</label>
            <select
              className="border rounded p-2"
              value={form.format}
              onChange={(e) => setForm({ ...form, format: e.target.value })}
            >
              {FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <label className="text-sm text-gray-500 -mb-2">
              Target config (JSON) — chemin du fichier de sortie
            </label>
          </>
        )}

        <textarea
          className="border rounded p-2 font-mono text-sm"
          rows={3}
          value={form.target_config}
          onChange={(e) => setForm({ ...form, target_config: e.target.value })}
        />

        <label className="text-sm text-gray-500 -mb-2">
          Source config (JSON) — ex: {"{"}"table": "patients"{"}"} ou {"{"}"query": "SELECT ..."{"}"}
        </label>
        <textarea
          className="border rounded p-2 font-mono text-sm"
          rows={3}
          value={form.source_config}
          onChange={(e) => setForm({ ...form, source_config: e.target.value })}
        />

        <button
          onClick={handleSubmit}
          className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
        >
          Créer
        </button>
      </div>
    </main>
  );
}