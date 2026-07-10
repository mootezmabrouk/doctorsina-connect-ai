"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function NewImportJobPage() {
  const router = useRouter();
  const [connectors, setConnectors] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: "",
    description: "",
    connector_id: "",
    mode: "manual",
    target_table: "",
    source_config: "{}",
    schedule_cron: "",
    incremental_field: "",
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
    try {
      parsedSourceConfig = JSON.parse(form.source_config || "{}");
    } catch {
      setError("Source config invalide - doit être un JSON valide (ex: {})");
      return;
    }

    const res = await fetch("/api/imports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        description: form.description,
        connector_id: form.connector_id,
        mode: form.mode,
        target_table: form.target_table,
        source_config: parsedSourceConfig,
        schedule_cron: form.schedule_cron || null,
        incremental_field: form.incremental_field || null,
        created_by: form.created_by,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.detail ?? "La création du job a échoué");
      return;
    }

    router.push("/imports");
  };

  return (
    <main className="p-8 max-w-xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Nouveau Job d'Import</h1>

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

        <label className="text-sm text-gray-500 -mb-2">Connecteur source</label>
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

        <label className="text-sm text-gray-500 -mb-2">Mode</label>
        <select
          className="border rounded p-2"
          value={form.mode}
          onChange={(e) => setForm({ ...form, mode: e.target.value })}
        >
          <option value="manual">Manuel</option>
          <option value="automatic">Automatique</option>
          <option value="scheduled">Planifié</option>
          <option value="incremental">Incrémental</option>
        </select>

        <input
          className="border rounded p-2"
          placeholder="Table cible (ex: patients)"
          value={form.target_table}
          onChange={(e) => setForm({ ...form, target_table: e.target.value })}
        />

        {form.mode === "scheduled" && (
          <input
            className="border rounded p-2"
            placeholder="Expression cron (ex: */30 * * * *)"
            value={form.schedule_cron}
            onChange={(e) => setForm({ ...form, schedule_cron: e.target.value })}
          />
        )}

        {form.mode === "incremental" && (
          <input
            className="border rounded p-2"
            placeholder="Champ incrémental (ex: updated_at)"
            value={form.incremental_field}
            onChange={(e) => setForm({ ...form, incremental_field: e.target.value })}
          />
        )}

        <label className="text-sm text-gray-500 -mb-2">
          Source config (JSON) — ex: {"{"}"query": "SELECT * FROM patients"{"}"} ou {"{"}"endpoint": "/patients"{"}"}
        </label>
        <textarea
          className="border rounded p-2 font-mono text-sm"
          rows={4}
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