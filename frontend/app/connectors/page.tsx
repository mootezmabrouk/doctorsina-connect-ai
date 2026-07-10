"use client";
import { useEffect, useState } from "react";

export default function ConnectorsPage() {
  const [connectors, setConnectors] = useState([]);

  const fetchConnectors = () => {
    fetch("/api/connectors")
      .then((res) => res.json())
      .then((data) => setConnectors(data));
  };

  useEffect(() => {
    fetchConnectors();
  }, []);

  const toggle = async (id: string, enabled: boolean) => {
    await fetch(`/api/connectors/${id}/${enabled ? "deactivate" : "activate"}`, {
      method: "PATCH",
    });
    fetchConnectors();
  };

  const test = async (id: string) => {
    const res = await fetch(`/api/connectors/${id}/test`, { method: "POST" });
    const data = await res.json();
    alert(`Test result: ${data.status} — ${data.message}`);
  };
  const deleteConnector = async (id: string) => {
  if (!confirm("Supprimer ce connecteur ?")) return;
  await fetch(`/api/connectors/${id}`, { method: "DELETE" });
  fetchConnectors();
};

  return (
    <main className="p-8">
      <h1 className="text-3xl font-bold mb-6">Connecteurs</h1>
      <a href="/connectors/new" className="mb-6 inline-block bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
            + Nouveau Connecteur
         </a>
      <div className="grid gap-4">
        {connectors.map((c: any) => (
          <div key={c.id} className="border rounded-lg p-4 shadow flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold">{c.name}</h2>
              <p className="text-gray-500">{c.type} — {c.status}</p>
              <p className="text-sm text-gray-400">{c.description}</p>
            </div>
            <div className="flex gap-2 items-center">
              <button
                onClick={() => test(c.id)}
                className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm">
                Tester
              </button>
              <button
                onClick={() => deleteConnector(c.id)}
                className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 text-sm">
                 Supprimer
            </button>
              <button
                onClick={() => toggle(c.id, c.is_enabled)}
                className={`px-3 py-1 rounded text-sm text-white ${c.is_enabled ? "bg-red-500 hover:bg-red-600" : "bg-green-600 hover:bg-green-700"}`}>
                {c.is_enabled ? "Désactiver" : "Activer"}
              </button>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${c.is_enabled ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                {c.is_enabled ? "Actif" : "Inactif"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}