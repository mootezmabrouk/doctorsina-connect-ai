"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskIcon } from "../../components/Icons";

export default function NewConnectorPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    description: "",
    type: "REST_API",
    created_by: "admin",
  });

  // REST API Config fields
  const [restConfig, setRestConfig] = useState({
    base_url: "",
    health_endpoint: "/health",
  });

  // SQL DB Config fields
  const [sqlConfig, setSqlConfig] = useState({
    host: "localhost",
    port: "5432",
    username: "",
    password: "",
    database: "",
  });

  // CSV Config fields
  const [csvConfig, setCsvConfig] = useState({
    file_path: "",
  });

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    if (!form.name.trim()) {
      setError("Le nom du connecteur est obligatoire.");
      setSubmitting(false);
      return;
    }

    let config: Record<string, any> = {};
    if (form.type === "REST_API") {
      if (!restConfig.base_url) {
        setError("L'URL de base est obligatoire pour REST API.");
        setSubmitting(false);
        return;
      }
      config = restConfig;
    } else if (form.type === "SQL_DB") {
      if (!sqlConfig.host || !sqlConfig.database) {
        setError("L'hôte et la base de données sont obligatoires pour SQL Database.");
        setSubmitting(false);
        return;
      }
      config = sqlConfig;
    } else if (form.type === "CSV") {
      if (!csvConfig.file_path) {
        setError("Le chemin du fichier est obligatoire pour un flux CSV.");
        setSubmitting(false);
        return;
      }
      config = csvConfig;
    }

    try {
      const res = await fetch("/api/connectors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          type: form.type,
          config,
          created_by: form.created_by,
        }),
      });

      if (res.ok) {
        router.push("/connectors");
      } else {
        const errData = await res.json().catch(() => null);
        setError(errData?.detail || "La création du connecteur a échoué.");
      }
    } catch (err) {
      setError("Erreur réseau lors de la communication avec le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Nouveau Connecteur</h1>
        <p className="text-xs text-gray-400">
          Enregistrez une nouvelle source de données pour synchroniser ou migrer des patients.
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
          <label className="text-[10px] font-bold text-gray-500 uppercase">Nom du connecteur</label>
          <input
            type="text"
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
            placeholder="Ex: Serveur FHIR Local, DB Clinique A"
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
            placeholder="Décrivez brièvement le but de cette liaison"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        {/* Type */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Type de Source</label>
          <select
            className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option value="REST_API">REST API (ex: FHIR, JSON API)</option>
            <option value="SQL_DB">SQL Database (PostgreSQL, SQLite)</option>
            <option value="CSV">Fichier Plat (CSV local)</option>
          </select>
        </div>

        {/* DYNAMIC FIELD CONFIG */}
        {form.type === "REST_API" && (
          <div className="space-y-4 border-t border-[#1f2937] pt-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Base URL</label>
              <input
                type="text"
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                placeholder="https://api.clinique.com/v1"
                value={restConfig.base_url}
                onChange={(e) => setRestConfig({ ...restConfig, base_url: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Endpoint de Supervision (Health)</label>
              <input
                type="text"
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                placeholder="/health ou /ping"
                value={restConfig.health_endpoint}
                onChange={(e) => setRestConfig({ ...restConfig, health_endpoint: e.target.value })}
              />
            </div>
          </div>
        )}

        {form.type === "SQL_DB" && (
          <div className="space-y-4 border-t border-[#1f2937] pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-gray-500 uppercase">Hôte / Host</label>
                <input
                  type="text"
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                  placeholder="127.0.0.1"
                  value={sqlConfig.host}
                  onChange={(e) => setSqlConfig({ ...sqlConfig, host: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-gray-500 uppercase">Port</label>
                <input
                  type="text"
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                  placeholder="5432"
                  value={sqlConfig.port}
                  onChange={(e) => setSqlConfig({ ...sqlConfig, port: e.target.value })}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Base de données</label>
              <input
                type="text"
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                placeholder="nom_de_la_base"
                value={sqlConfig.database}
                onChange={(e) => setSqlConfig({ ...sqlConfig, database: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-gray-500 uppercase">Utilisateur</label>
                <input
                  type="text"
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                  placeholder="postgres"
                  value={sqlConfig.username}
                  onChange={(e) => setSqlConfig({ ...sqlConfig, username: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-gray-500 uppercase">Mot de Passe</label>
                <input
                  type="password"
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                  placeholder="••••••••"
                  value={sqlConfig.password}
                  onChange={(e) => setSqlConfig({ ...sqlConfig, password: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {form.type === "CSV" && (
          <div className="space-y-4 border-t border-[#1f2937] pt-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-gray-500 uppercase">Chemin Absolu du Fichier (CSV)</label>
              <input
                type="text"
                className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
                placeholder="C:/donnees/patients_clinique.csv"
                value={csvConfig.file_path}
                onChange={(e) => setCsvConfig({ ...csvConfig, file_path: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* SUBMIT BUTTONS */}
        <div className="flex gap-4 pt-4 border-t border-[#1f2937] text-xs font-semibold">
          <button
            type="button"
            onClick={() => router.push("/connectors")}
            className="flex-1 py-2.5 bg-[#131b2e] border border-[#1f2937] text-gray-300 hover:text-white rounded-lg transition"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2.5 bg-[#3b82f6] text-white hover:bg-blue-600 rounded-lg transition disabled:opacity-50"
          >
            {submitting ? "Création..." : "Créer le Connecteur"}
          </button>
        </div>
      </form>
    </div>
  );
}