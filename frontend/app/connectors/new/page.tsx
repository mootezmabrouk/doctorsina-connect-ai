"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewConnectorPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    description: "",
    type: "REST_API",
    base_url: "",
    health_endpoint: "/",
    created_by: "admin",
  });

  const handleSubmit = async () => {
    await fetch("/api/connectors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        description: form.description,
        type: form.type,
        config: {
          base_url: form.base_url,
          health_endpoint: form.health_endpoint,
        },
        created_by: form.created_by,
      }),
    });
    router.push("/connectors");
  };

  return (
    <main className="p-8 max-w-xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Nouveau Connecteur</h1>
      <div className="flex flex-col gap-4">
        <input className="border rounded p-2" placeholder="Nom" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="border rounded p-2" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select className="border rounded p-2" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="REST_API">REST API</option>
          <option value="SQL_DB">SQL Database</option>
          <option value="CSV">CSV</option>
        </select>
        <input className="border rounded p-2" placeholder="Base URL (ex: https://api.example.com)" value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} />
        <input className="border rounded p-2" placeholder="Health Endpoint (ex: /health)" value={form.health_endpoint} onChange={(e) => setForm({ ...form, health_endpoint: e.target.value })} />
        <button onClick={handleSubmit} className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700">
          Créer
        </button>
      </div>
    </main>
  );
}