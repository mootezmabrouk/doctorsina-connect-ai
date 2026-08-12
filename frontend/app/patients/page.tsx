"use client";
import React, { useEffect, useState } from "react";
import { UsersIcon, SearchIcon, CloseIcon, ShieldIcon, FileCheckIcon } from "../components/Icons";

export default function PatientsPage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  // Patient Sub-features state
  const [patientConsents, setPatientConsents] = useState<any[]>([]);
  const [patientIssues, setPatientIssues] = useState<any[]>([]);

  const fetchPatients = async () => {
    try {
      const res = await fetch("/api/patients");
      if (res.ok) {
        setPatients(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const openPatientDetails = async (patient: any) => {
    setSelectedPatient(patient);
    setPatientConsents([]);
    setPatientIssues([]);

    try {
      // Fetch consents for this patient
      const consentsRes = await fetch(`/api/consents/patient/${patient.id}`);
      if (consentsRes.ok) {
        setPatientConsents(await consentsRes.json());
      }

      // Fetch quality issues for this patient (filter client-side or fetch all and check)
      const issuesRes = await fetch("/api/quality/issues");
      if (issuesRes.ok) {
        const allIssues = await issuesRes.json();
        const filtered = allIssues.filter((i: any) => i.entity_id === patient.id);
        setPatientIssues(filtered);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Client-side search filtering
  const filteredPatients = patients.filter((p) => {
    const term = searchTerm.toLowerCase();
    return (
      p.nom?.toLowerCase().includes(term) ||
      p.prenom?.toLowerCase().includes(term) ||
      p.cin?.toLowerCase().includes(term) ||
      p.telephone?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto flex h-full relative">
      <div className="flex-1 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Dossiers Patients</h1>
            <p className="text-xs text-gray-400 font-medium">
              Explorez et gérez les dossiers de santé de vos patients.
            </p>
          </div>

          {/* Search Patients Input */}
          <div className="relative w-72">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              placeholder="Rechercher par nom, CIN, tel..."
              className="w-full pl-9 pr-4 py-2 bg-[#141b2d] border border-[#1f2937] rounded-lg text-xs text-gray-300 placeholder-gray-500 focus:outline-none focus:border-[#3b82f6] transition"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl h-64 animate-pulse" />
        ) : (
          <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#1f2937] text-gray-500 font-bold">
                    <th className="p-4">Patient</th>
                    <th className="p-4">CIN</th>
                    <th className="p-4">Genre</th>
                    <th className="p-4">Téléphone</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Date de Création</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => openPatientDetails(p)}
                      className={`border-b border-[#1f2937]/50 hover:bg-[#111827]/40 transition cursor-pointer ${
                        selectedPatient?.id === p.id ? "bg-[#111827]/60" : ""
                      }`}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-full bg-[#3b82f6]/10 text-[#3b82f6] flex items-center justify-center font-semibold">
                            {p.nom.charAt(0)}
                          </span>
                          <div>
                            <span className="font-bold text-white">
                              {p.nom} {p.prenom}
                            </span>
                            {p.numero_assurance && (
                              <span className="block text-[9px] text-gray-500">Assur: {p.numero_assurance}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-gray-300 font-mono">{p.cin || "—"}</td>
                      <td className="p-4 text-gray-400 capitalize">{p.sexe || "—"}</td>
                      <td className="p-4 text-gray-300">{p.telephone || "—"}</td>
                      <td className="p-4 text-gray-400 truncate max-w-xs">{p.email || "—"}</td>
                      <td className="p-4 text-gray-500">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                  {filteredPatients.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-gray-500">
                        Aucun patient correspondant trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* PATIENT DETAILS DRAWER */}
      {selectedPatient && (
        <aside className="w-96 bg-[#111827] border-l border-[#1f2937] p-6 h-full flex flex-col justify-between absolute right-0 top-0 bottom-0 shadow-2xl z-20 overflow-y-auto">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-full bg-[#3b82f6]/10 text-[#3b82f6] flex items-center justify-center font-bold text-base">
                  {selectedPatient.nom.charAt(0)}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {selectedPatient.nom} {selectedPatient.prenom}
                  </h3>
                  <p className="text-[10px] text-gray-500 font-mono">ID: {selectedPatient.id.slice(0, 8)}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="text-gray-500 hover:text-white p-1 rounded-lg hover:bg-[#1f2937]"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* Demographics Details */}
            <div className="bg-[#131b2e] border border-[#1f2937] rounded-xl p-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Sexe :</span>
                <span className="text-white capitalize">{selectedPatient.sexe || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Né(e) le :</span>
                <span className="text-white">
                  {selectedPatient.date_naissance
                    ? new Date(selectedPatient.date_naissance).toLocaleDateString()
                    : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Adresse :</span>
                <span className="text-white text-right max-w-[180px] truncate" title={selectedPatient.adresse}>
                  {selectedPatient.adresse || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Assurance :</span>
                <span className="text-white font-mono">{selectedPatient.numero_assurance || "—"}</span>
              </div>
            </div>

            {/* Quality anomalies checklist */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 border-b border-[#1f2937] pb-1.5">
                <ShieldIcon className="text-[#ef4444]" size={14} />
                <h4 className="text-[10px] font-bold text-gray-500 uppercase">Qualité des Données ({patientIssues.length})</h4>
              </div>
              <div className="space-y-1.5">
                {patientIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="p-2.5 bg-[#ef4444]/5 border border-[#ef4444]/20 rounded-lg text-[10px] flex justify-between items-start"
                  >
                    <div>
                      <span className="font-bold text-[#f87171] uppercase text-[9px] block">
                        {issue.rule_name}
                      </span>
                      <span className="text-gray-300">{issue.message}</span>
                    </div>
                    <span
                      className={`text-[8px] px-1 py-0.2 rounded font-extrabold ${
                        issue.severity === "critical" ? "bg-[#ef4444]/20 text-[#ef4444]" : "bg-[#f59e0b]/20 text-[#fbbf24]"
                      }`}
                    >
                      {issue.severity.toUpperCase()}
                    </span>
                  </div>
                ))}
                {patientIssues.length === 0 && (
                  <p className="text-[10px] text-gray-500 py-1 italic">Aucune anomalie de qualité sur ce dossier.</p>
                )}
              </div>
            </div>

            {/* Active Consents */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 border-b border-[#1f2937] pb-1.5">
                <FileCheckIcon className="text-[#10b981]" size={14} />
                <h4 className="text-[10px] font-bold text-gray-500 uppercase">Consentements Actifs ({patientConsents.length})</h4>
              </div>
              <div className="space-y-1.5">
                {patientConsents.map((consent) => (
                  <div
                    key={consent.id}
                    className="p-2.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-[10px] space-y-1"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white capitalize">{consent.scope}</span>
                      <span
                        className={`text-[9px] px-1 rounded-full font-bold ${
                          consent.status === "granted"
                            ? "bg-[#10b981]/15 text-[#10b981]"
                            : "bg-[#ef4444]/15 text-[#ef4444]"
                        }`}
                      >
                        {consent.status}
                      </span>
                    </div>
                    {consent.expires_at && (
                      <p className="text-[9px] text-gray-500">
                        Expire le : {new Date(consent.expires_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                ))}
                {patientConsents.length === 0 && (
                  <p className="text-[10px] text-gray-500 py-1 italic">Aucun droit de consentement enregistré.</p>
                )}
              </div>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
