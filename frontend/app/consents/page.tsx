"use client";
import React, { useEffect, useState } from "react";
import {
  FileCheckIcon,
  CloseIcon,
  PlusIcon,
  HistoryIcon,
  ActivityIcon,
  UsersIcon,
} from "../components/Icons";

const SCOPES = [
  { value: "clinical", label: "Données Cliniques (Dossier Médical)" },
  { value: "research", label: "Recherche & Études Cliniques" },
  { value: "billing", label: "Facturation & Mutuelles" },
  { value: "administrative", label: "Partage Administratif" },
];

export default function ConsentsPage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [consents, setConsents] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Form state
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [newConsent, setNewConsent] = useState({
    scope: "clinical",
    expires_at: "",
    notes: "",
    granted_by: "admin",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const res = await fetch("/api/patients");
        if (res.ok) {
          const data = await res.json();
          setPatients(data);
          if (data.length > 0) {
            setSelectedPatientId(data[0].id);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingPatients(false);
      }
    };
    fetchPatients();
  }, []);

  const fetchPatientConsentsAndHistory = async (patientId: string) => {
    if (!patientId) return;
    setLoadingDetails(true);
    try {
      const consentsRes = await fetch(`/api/consents/patient/${patientId}`);
      const historyRes = await fetch(`/api/consents/patient/${patientId}/history`);
      
      if (consentsRes.ok) setConsents(await consentsRes.json());
      if (historyRes.ok) setHistory(await historyRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDetails(false);
    }
  };

  useEffect(() => {
    if (selectedPatientId) {
      fetchPatientConsentsAndHistory(selectedPatientId);
    }
  }, [selectedPatientId]);

  const handleGrantConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const payload = {
        patient_id: selectedPatientId,
        scope: newConsent.scope,
        expires_at: newConsent.expires_at ? new Date(newConsent.expires_at).toISOString() : null,
        notes: newConsent.notes || null,
        granted_by: newConsent.granted_by,
      };

      const res = await fetch("/api/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setShowGrantModal(false);
        setNewConsent({ scope: "clinical", expires_at: "", notes: "", granted_by: "admin" });
        fetchPatientConsentsAndHistory(selectedPatientId);
      } else {
        alert("Échec de l'enregistrement du consentement.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeConsent = async (consentId: string) => {
    if (!confirm("Rétracter ce consentement ? Cette action sera consignée dans l'historique d'audit.")) return;
    try {
      const res = await fetch(`/api/consents/${consentId}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revoked_by: "admin" }),
      });

      if (res.ok) {
        alert("Consentement révoqué.");
        fetchPatientConsentsAndHistory(selectedPatientId);
      } else {
        const err = await res.json().catch(() => null);
        alert(`Échec: ${err?.detail || "Erreur interne"}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const runExpireCheck = async () => {
    try {
      const res = await fetch("/api/consents/expire-check", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        alert(`Vérification terminée. ${data.expired_count} consentement(s) expiré(s) archivé(s).`);
        if (selectedPatientId) fetchPatientConsentsAndHistory(selectedPatientId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* LEFT COLUMN: Patient selection and Grant controls */}
      <div className="lg:col-span-1 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Consentements</h1>
          <p className="text-xs text-gray-400 font-medium">
            Gérez la traçabilité et les droits de partage de données de santé des patients.
          </p>
        </div>

        {/* Patient Selection Card */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-gray-500 uppercase">Sélectionner un patient</label>
            <select
              className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] transition w-full"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              disabled={loadingPatients}
            >
              {loadingPatients ? (
                <option value="">Chargement des patients...</option>
              ) : (
                patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} {p.prenom} (CIN: {p.cin || "N/A"})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowGrantModal(true)}
              disabled={!selectedPatientId}
              className="flex-1 flex items-center justify-center gap-1.5 bg-[#3b82f6] hover:bg-blue-600 text-xs font-semibold rounded-lg text-white py-2 transition disabled:opacity-50"
            >
              <PlusIcon size={14} />
              Accorder Consentement
            </button>
            <button
              onClick={runExpireCheck}
              className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] text-xs font-semibold text-gray-300 rounded-lg hover:text-white transition"
              title="Vérifier et expirer manuellement les dates obsolètes"
            >
              Expirer Obsoletes
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMNS: Active consents and traceability audit logs */}
      <div className="lg:col-span-2 space-y-6">
        {loadingDetails ? (
          <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl h-64 animate-pulse" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Active Consents */}
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 border-b border-[#1f2937] pb-2">
                <FileCheckIcon className="text-[#10b981]" size={16} />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Consentements Actifs</h4>
              </div>
              <div className="space-y-3">
                {consents.map((c) => (
                  <div
                    key={c.id}
                    className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-4 flex justify-between items-start"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-white capitalize text-xs">
                          {SCOPES.find((s) => s.value === c.scope)?.label || c.scope}
                        </span>
                        <span
                          className={`text-[8px] px-1 py-0.2 rounded font-extrabold capitalize ${
                            c.status === "granted"
                              ? "bg-[#10b981]/15 text-[#10b981]"
                              : c.status === "expired"
                              ? "bg-[#f59e0b]/15 text-[#fbbf24]"
                              : "bg-[#ef4444]/15 text-[#ef4444]"
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-500">
                        Accordé par : {c.granted_by || "—"} le {new Date(c.granted_at).toLocaleDateString()}
                      </p>
                      {c.expires_at && (
                        <p className="text-[10px] text-gray-400">
                          Date d'expiration : {new Date(c.expires_at).toLocaleDateString()}
                        </p>
                      )}
                      {c.notes && (
                        <p className="text-[10px] text-gray-400 bg-[#131b2e] p-2 rounded mt-2 border border-[#1f2937]/50 italic">
                          "{c.notes}"
                        </p>
                      )}
                    </div>

                    {c.status === "granted" && (
                      <button
                        onClick={() => handleRevokeConsent(c.id)}
                        className="text-[#ef4444] hover:text-red-400 text-[10px] font-semibold transition"
                      >
                        Révoquer
                      </button>
                    )}
                  </div>
                ))}
                {consents.length === 0 && (
                  <p className="text-xs text-gray-500 py-6 text-center">Aucun consentement actif pour ce patient.</p>
                )}
              </div>
            </div>

            {/* Traceability Logs timeline */}
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 border-b border-[#1f2937] pb-2">
                <HistoryIcon className="text-[#8b5cf6]" size={16} />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Journal de Traçabilité</h4>
              </div>
              <div className="relative border-l border-[#1f2937] ml-2.5 pl-4 space-y-4 max-h-[400px] overflow-y-auto pr-1">
                {history.map((log) => (
                  <div key={log.id} className="relative text-xs">
                    {/* Circle marker */}
                    <span className="absolute -left-[21px] mt-1.5 w-2 h-2 rounded-full bg-[#8b5cf6]" />
                    
                    <div className="bg-[#141b2d] border border-[#1f2937] rounded-lg p-3 space-y-1">
                      <div className="flex justify-between items-center text-[10px] text-gray-500">
                        <span>Action : <strong className="text-white capitalize">{log.action}</strong></span>
                        <span>{new Date(log.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-[10px] text-gray-400">
                        Scope : <span className="font-semibold text-gray-300 capitalize">{log.scope}</span>
                      </p>
                      {log.performed_by && (
                        <p className="text-[9px] text-gray-600">Opérateur : {log.performed_by}</p>
                      )}
                    </div>
                  </div>
                ))}
                {history.length === 0 && (
                  <p className="text-xs text-gray-500 py-6 text-center ml-0 pl-0">Aucun historique d'action disponible.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* GRANT NEW CONSENT MODAL */}
      {showGrantModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#111827] border border-[#1f2937] rounded-xl p-6 w-96 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#1f2937] pb-3">
              <h3 className="text-sm font-bold text-white">Accorder un Consentement</h3>
              <button
                onClick={() => setShowGrantModal(false)}
                className="text-gray-500 hover:text-white"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleGrantConsent} className="space-y-4 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase">Portée (Scope)</label>
                <select
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none"
                  value={newConsent.scope}
                  onChange={(e) => setNewConsent({ ...newConsent, scope: e.target.value })}
                >
                  {SCOPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase">Date d'Expiration (Optionnel)</label>
                <input
                  type="date"
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none"
                  value={newConsent.expires_at}
                  onChange={(e) => setNewConsent({ ...newConsent, expires_at: e.target.value })}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase">Notes (Justificatifs)</label>
                <textarea
                  rows={2}
                  placeholder="Ex: Formulaire de consentement physique signé en clinique..."
                  className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-white focus:outline-none placeholder-gray-600"
                  value={newConsent.notes}
                  onChange={(e) => setNewConsent({ ...newConsent, notes: e.target.value })}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2 bg-[#3b82f6] hover:bg-blue-600 text-white font-bold rounded-lg transition disabled:opacity-50"
              >
                {submitting ? "Enregistrement..." : "Confirmer"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
