"use client";
import React, { useEffect, useState } from "react";
import {
  ShieldIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  RefreshIcon,
  FileTextIcon,
} from "../components/Icons";

export default function QualityPage() {
  const [issues, setIssues] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  const fetchData = async () => {
    try {
      const issuesRes = await fetch("/api/quality/issues?is_resolved=false");
      const patientsRes = await fetch("/api/patients");
      
      if (issuesRes.ok) setIssues(await issuesRes.json());
      if (patientsRes.ok) setPatients(await patientsRes.json());
    } catch (err) {
      console.error("Error loading quality details:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const triggerScan = async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/quality/scan", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        alert(`Scan terminé ! ${data.open_issues_after_scan} anomalies ouvertes restantes.`);
        fetchData();
      } else {
        alert("Le scan de qualité a échoué.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setScanning(false);
    }
  };

  // Build lookup map for patient names
  const patientMap: Record<string, string> = {};
  patients.forEach((p) => {
    patientMap[p.id] = `${p.nom} ${p.prenom}`;
  });

  // Calculate Metrics
  const totalPatients = patients.length;
  // Unique patients with issues
  const uniquePatientsWithIssues = new Set(issues.map((i) => i.entity_id)).size;
  const cleanPatientsCount = totalPatients - uniquePatientsWithIssues;
  const qualityScore = totalPatients > 0 ? (cleanPatientsCount / totalPatients) * 100 : 100;
  
  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;

  const filteredIssues = issues.filter((issue) => {
    const name = patientMap[issue.entity_id]?.toLowerCase() || "";
    const matchesSearch = name.includes(searchTerm.toLowerCase()) || issue.rule_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity = severityFilter === "ALL" || issue.severity === severityFilter.toLowerCase();
    return matchesSearch && matchesSeverity;
  });

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Qualité des Données</h1>
          <p className="text-xs text-gray-400 font-medium">
            Supervisez la conformité des données médicales des patients et détectez les anomalies structurelles.
          </p>
        </div>
        
        {/* Actions buttons */}
        <div className="flex gap-3">
          <button
            onClick={triggerScan}
            disabled={scanning}
            className="flex items-center gap-1.5 bg-[#3b82f6]/20 border border-[#3b82f6]/30 text-xs font-semibold text-[#60a5fa] px-4 py-2 rounded-lg hover:bg-[#3b82f6]/30 transition disabled:opacity-50"
          >
            <RefreshIcon size={14} className={scanning ? "animate-spin" : ""} />
            {scanning ? "Scan en cours..." : "Lancer un Scan"}
          </button>
          
          <a
            href="/api/quality/report"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 bg-[#141b2d] border border-[#1f2937] hover:border-gray-700 text-xs font-semibold text-gray-300 px-4 py-2 rounded-lg hover:text-white transition shadow"
          >
            <FileTextIcon size={14} />
            Rapport PDF
          </a>
        </div>
      </div>

      {/* METRICS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Score card */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 text-center flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Score de Qualité Global
          </span>
          <h2 className={`text-3xl font-extrabold ${qualityScore >= 90 ? "text-[#10b981]" : qualityScore >= 75 ? "text-[#f59e0b]" : "text-[#ef4444]"}`}>
            {loading ? "..." : `${qualityScore.toFixed(1)}%`}
          </h2>
          <span className="text-[9px] text-gray-500 mt-1">Dossiers conformes vs total</span>
        </div>

        {/* Total patients */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 text-center flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Total Patients
          </span>
          <h2 className="text-3xl font-extrabold text-white">
            {loading ? "..." : totalPatients}
          </h2>
          <span className="text-[9px] text-gray-500 mt-1">Dossiers analysés</span>
        </div>

        {/* Critical issues count */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 text-center flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Anomalies Critiques
          </span>
          <h2 className={`text-3xl font-extrabold ${criticalCount > 0 ? "text-[#ef4444]" : "text-white"}`}>
            {loading ? "..." : criticalCount}
          </h2>
          <span className="text-[9px] text-gray-500 mt-1">Bloqueurs de migration</span>
        </div>

        {/* Warnings count */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 text-center flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Avertissements
          </span>
          <h2 className={`text-3xl font-extrabold ${warningCount > 0 ? "text-[#f59e0b]" : "text-white"}`}>
            {loading ? "..." : warningCount}
          </h2>
          <span className="text-[9px] text-gray-500 mt-1">Formates / Optionnels manquants</span>
        </div>
      </div>

      {/* FILTER & EXPLORER */}
      <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Explorateur d'Anomalies</h3>

          {/* Search and Filters */}
          <div className="flex items-center gap-3 self-end md:self-auto">
            {/* Search Input */}
            <input
              type="text"
              placeholder="Nom du patient or règle..."
              className="px-3 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            {/* Severity filter dropdown */}
            <select
              className="px-3 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="ALL">Toutes Gravités</option>
              <option value="CRITICAL">Critique</option>
              <option value="WARNING">Avertissement</option>
            </select>
          </div>
        </div>

        {/* ISSUES TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#1f2937] text-gray-500 font-bold">
                <th className="pb-3 pr-4">Patient</th>
                <th className="pb-3 pr-4">Règle enfreinte</th>
                <th className="pb-3 pr-4">Message d'anomalie</th>
                <th className="pb-3 pr-4">Gravité</th>
                <th className="pb-3">Date de signalement</th>
              </tr>
            </thead>
            <tbody>
              {filteredIssues.map((issue) => (
                <tr key={issue.id} className="border-b border-[#1f2937]/50 hover:bg-[#111827]/40 transition">
                  <td className="py-3.5 pr-4 font-semibold text-white">
                    {patientMap[issue.entity_id] || `Patient ID (${issue.entity_id.slice(0, 8)})`}
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-[10px] text-gray-400">
                    {issue.rule_name}
                  </td>
                  <td className="py-3.5 pr-4 text-gray-300">
                    {issue.message}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        issue.severity === "critical"
                          ? "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/20"
                          : "bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/20"
                      }`}
                    >
                      {issue.severity.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3.5 text-gray-500">
                    {new Date(issue.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
              {filteredIssues.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-gray-500">
                    Aucune anomalie de qualité détectée. Vos données sont saines !
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
