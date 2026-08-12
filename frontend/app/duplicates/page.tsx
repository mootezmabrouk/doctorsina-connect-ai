"use client";
import React, { useEffect, useState } from "react";
import {
  LayersIcon,
  CheckIcon,
  CloseIcon,
  AlertCircleIcon,
  UsersIcon,
} from "../components/Icons";

export default function DuplicatesPage() {
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPair, setSelectedPair] = useState<any | null>(null);
  const [masterId, setMasterId] = useState<string>("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [resolving, setResolving] = useState(false);

  const fetchDuplicates = async () => {
    try {
      const res = await fetch("/api/duplicates");
      if (res.ok) {
        setDuplicates(await res.json());
      }
    } catch (err) {
      console.error("Error fetching duplicates:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDuplicates();
  }, []);

  const openResolver = (pair: any) => {
    setSelectedPair(pair);
    // Default master is patient A
    setMasterId(pair.patient_a_id);
    setResolutionNote("");
  };

  const handleResolve = async (action: "merge" | "ignore") => {
    if (!selectedPair) return;
    setResolving(true);

    try {
      const payload: Record<string, any> = {
        action,
        resolved_by: "admin",
      };

      if (action === "merge") {
        if (!masterId) {
          alert("Veuillez sélectionner le dossier maître.");
          setResolving(false);
          return;
        }
        payload.master_patient_id = masterId;
      }

      const res = await fetch(`/api/duplicates/${selectedPair.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        alert(action === "merge" ? "Les dossiers ont été fusionnés !" : "La paire de doublons a été ignorée.");
        setSelectedPair(null);
        fetchDuplicates();
      } else {
        const err = await res.json().catch(() => null);
        alert(`Échec de la résolution: ${err?.detail || "Erreur interne"}`);
      }
    } catch (err) {
      console.error("Error resolving duplicate:", err);
    } finally {
      setResolving(false);
    }
  };

  const fields = [
    { key: "nom", label: "Nom" },
    { key: "prenom", label: "Prénom" },
    { key: "date_naissance", label: "Date Naissance" },
    { key: "sexe", label: "Sexe" },
    { key: "telephone", label: "Téléphone" },
    { key: "email", label: "Email" },
    { key: "cin", label: "CIN" },
    { key: "numero_assurance", label: "Assurance" },
    { key: "adresse", label: "Adresse" },
  ];

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto flex h-full relative">
      {/* MAIN CONTENT AREA */}
      <div className="flex-1 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Dédoublonnage Patient</h1>
          <p className="text-xs text-gray-400">
            Gérez les dossiers patients en doublon détectés par l'IA. Fusionnez-les ou ignorez les alertes.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((n) => (
              <div key={n} className="bg-[#141b2d] border border-[#1f2937] rounded-xl h-44 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {duplicates.map((pair: any) => {
              const isSelected = selectedPair?.id === pair.id;
              const a = pair.patient_a;
              const b = pair.patient_b;
              if (!a || !b) return null;

              return (
                <div
                  key={pair.id}
                  onClick={() => openResolver(pair)}
                  className={`bg-[#141b2d] border rounded-xl p-5 shadow-sm hover:border-[#3b82f6]/50 transition duration-300 cursor-pointer flex flex-col justify-between h-48 relative ${
                    isSelected ? "border-[#3b82f6] ring-1 ring-[#3b82f6]" : "border-[#1f2937]"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-[#ef4444]/10 text-[#ef4444] flex items-center justify-center">
                          <LayersIcon size={16} />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-white">Doublon Potentiel</h3>
                          <p className="text-[10px] text-gray-500">Score de similarité</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#ef4444]/15 text-[#f87171] border border-[#ef4444]/20">
                        {Math.round(pair.score * 100)}% de match
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-3 text-xs">
                      <div className="bg-[#131b2e] p-2.5 rounded border border-[#1f2937]/50">
                        <span className="text-[10px] text-gray-400 font-bold block mb-0.5">Dossier A</span>
                        <span className="text-white font-semibold truncate block">{a.nom} {a.prenom}</span>
                        <span className="text-[10px] text-gray-500 font-mono block">CIN: {a.cin || "—"}</span>
                      </div>
                      <div className="bg-[#131b2e] p-2.5 rounded border border-[#1f2937]/50">
                        <span className="text-[10px] text-gray-400 font-bold block mb-0.5">Dossier B</span>
                        <span className="text-white font-semibold truncate block">{b.nom} {b.prenom}</span>
                        <span className="text-[10px] text-gray-500 font-mono block">CIN: {b.cin || "—"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#1f2937] pt-2 mt-3 text-[10px] text-gray-500">
                    <span>Critères: {Object.keys(pair.matching_criteria).length} détectés</span>
                    <span className="text-[#3b82f6] hover:underline font-semibold">Résoudre &rarr;</span>
                  </div>
                </div>
              );
            })}
            {duplicates.length === 0 && (
              <div className="col-span-2 text-center py-16 bg-[#141b2d] border border-[#1f2937] rounded-xl text-gray-500">
                Aucune alerte de doublon patient active dans le système.
              </div>
            )}
          </div>
        )}
      </div>

      {/* RESOLUTION SLIDEOUT PANEL */}
      {selectedPair && (
        <aside className="w-[450px] bg-[#111827] border-l border-[#1f2937] p-6 h-full flex flex-col justify-between absolute right-0 top-0 bottom-0 shadow-2xl z-20 overflow-y-auto">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-white">Résolution de Doublon</h3>
                <p className="text-xs text-gray-400">
                  Similarité: {Math.round(selectedPair.score * 100)}%
                </p>
              </div>
              <button
                onClick={() => setSelectedPair(null)}
                className="text-gray-500 hover:text-white p-1 rounded-lg hover:bg-[#1f2937] transition"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* Quick action buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleResolve("ignore")}
                disabled={resolving}
                className="py-2.5 bg-[#141b2d] border border-[#1f2937] hover:border-gray-700 text-xs font-semibold rounded-lg text-gray-300 hover:text-white transition disabled:opacity-50"
              >
                Ignorer (Garder les deux)
              </button>
              <button
                onClick={() => handleResolve("merge")}
                disabled={resolving}
                className="py-2.5 bg-[#3b82f6] hover:bg-blue-600 text-xs font-semibold rounded-lg text-white transition disabled:opacity-50"
              >
                Confirmer la Fusion
              </button>
            </div>

            {/* Comparison view */}
            <div className="space-y-4">
              <div className="flex items-center gap-1.5">
                <UsersIcon className="text-[#3b82f6]" size={16} />
                <h4 className="text-xs font-bold text-white">COMPARAISON DES DOSSIERS</h4>
              </div>

              {/* Master selection warning */}
              <div className="bg-[#1e293b]/50 border border-[#1f2937] rounded-lg p-3 text-[10px] text-gray-400">
                <span className="font-bold text-[#f59e0b] block mb-1">⚠️ Choisir le dossier Maître (Master)</span>
                Le dossier secondaire sera supprimé. Les champs manquants du Master seront complétés par ceux du dossier secondaire.
              </div>

              {/* Patient Fields Table */}
              <div className="space-y-3 bg-[#131b2e] border border-[#1f2937] rounded-xl p-4">
                <div className="grid grid-cols-3 gap-2 border-b border-[#1f2937] pb-2 text-[10px] text-gray-500 font-bold uppercase">
                  <span>Champ</span>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="masterSelect"
                      checked={masterId === selectedPair.patient_a_id}
                      onChange={() => setMasterId(selectedPair.patient_a_id)}
                      className="accent-[#3b82f6]"
                    />
                    <span className="truncate">Master A</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="masterSelect"
                      checked={masterId === selectedPair.patient_b_id}
                      onChange={() => setMasterId(selectedPair.patient_b_id)}
                      className="accent-[#3b82f6]"
                    />
                    <span className="truncate">Master B</span>
                  </label>
                </div>

                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                  {fields.map((f) => {
                    const valA = selectedPair.patient_a?.[f.key];
                    const valB = selectedPair.patient_b?.[f.key];
                    
                    // Highlights field if they are different
                    const isDiff = String(valA).trim().toLowerCase() !== String(valB).trim().toLowerCase() && valA && valB;
                    
                    // Predict merged outcome
                    let mergedVal = "";
                    if (masterId === selectedPair.patient_a_id) {
                      mergedVal = valA || valB || "";
                    } else {
                      mergedVal = valB || valA || "";
                    }

                    return (
                      <div key={f.key} className="grid grid-cols-3 gap-2 py-1 text-[11px] border-b border-[#1f2937]/30 last:border-0 pb-1.5">
                        <span className="text-gray-500 font-medium self-center">{f.label}</span>
                        
                        <span className={`break-all self-center ${
                          masterId === selectedPair.patient_a_id 
                            ? "text-white font-semibold" 
                            : !valB && valA 
                              ? "text-[#10b981] line-through decoration-1" 
                              : "text-gray-400"
                        }`}>
                          {valA ? String(valA) : "—"}
                        </span>

                        <span className={`break-all self-center ${
                          masterId === selectedPair.patient_b_id 
                            ? "text-white font-semibold" 
                            : !valA && valB 
                              ? "text-[#10b981] line-through decoration-1" 
                              : "text-gray-400"
                        }`}>
                          {valB ? String(valB) : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
