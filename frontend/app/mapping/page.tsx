"use client";
import React, { useEffect, useState } from "react";
import { SettingsIcon, CheckIcon, PlusIcon } from "../components/Icons";

export default function MappingPage() {
  const [rawColumnsInput, setRawColumnsInput] = useState("NomPatient, Prenom, DOB_Date, SexeText, MobileNum, email_addr, CIN_ID");
  const [canonicalFields, setCanonicalFields] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // User selections for mapping feedback
  const [mappings, setMappings] = useState<Record<string, { finalKey: string; accepted: boolean; suggestedKey: string; conf: number }>>({});

  useEffect(() => {
    const fetchCanonical = async () => {
      try {
        const res = await fetch("/api/mapping/canonical-fields");
        if (res.ok) {
          setCanonicalFields(await res.json());
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchCanonical();
  }, []);

  const handleGetSuggestions = async () => {
    setLoading(true);
    const columns = rawColumnsInput
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/mapping/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_columns: columns,
          top_n: 3,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setSuggestions(data.columns || []);

        // Pre-populate user mappings state
        const initialMappings: typeof mappings = {};
        data.columns.forEach((col: any) => {
          const topSuggestion = col.suggestions?.[0];
          initialMappings[col.source_column] = {
            finalKey: topSuggestion?.field_key || "",
            accepted: col.auto_apply || false,
            suggestedKey: topSuggestion?.field_key || "",
            conf: topSuggestion?.confidence || 0.0,
          };
        });
        setMappings(initialMappings);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (column: string, fieldKey: string) => {
    setMappings((prev) => {
      const current = prev[column];
      return {
        ...prev,
        [column]: {
          ...current,
          finalKey: fieldKey,
          accepted: fieldKey === current.suggestedKey,
        },
      };
    });
  };

  const handleAcceptToggle = (column: string, accepted: boolean) => {
    setMappings((prev) => {
      const current = prev[column];
      return {
        ...prev,
        [column]: {
          ...current,
          accepted,
        },
      };
    });
  };

  const handleSaveMapping = async (column: string) => {
    const map = mappings[column];
    if (!map || !map.finalKey) {
      alert("Veuillez sélectionner un champ cible.");
      return;
    }

    try {
      const res = await fetch("/api/mapping/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_column: column,
          suggested_field_key: map.suggestedKey || map.finalKey,
          suggested_confidence: map.conf,
          final_field_key: map.finalKey,
          accepted: map.accepted,
          context: "connect_ai_dashboard",
          created_by: "admin",
        }),
      });

      if (res.ok) {
        alert(`Mapping enregistré pour "${column}"! L'IA a appris cette correction.`);
      } else {
        alert("Erreur lors de l'enregistrement.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* LEFT: Mapping input and suggest engine */}
      <div className="lg:col-span-2 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Mapping de Champs IA</h1>
          <p className="text-xs text-gray-400">
            Faites correspondre des colonnes de données brutes aux champs canoniques médicaux. L'IA apprend de vos validations.
          </p>
        </div>

        {/* Column entry Form */}
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-gray-500 uppercase">
              Colonnes sources (séparées par une virgule)
            </label>
            <textarea
              rows={3}
              className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 font-mono focus:outline-none focus:border-[#3b82f6] transition"
              value={rawColumnsInput}
              onChange={(e) => setRawColumnsInput(e.target.value)}
            />
          </div>
          <button
            onClick={handleGetSuggestions}
            disabled={loading}
            className="w-full py-2 bg-[#3b82f6] hover:bg-blue-600 text-xs font-semibold rounded-lg text-white transition disabled:opacity-50"
          >
            {loading ? "Calcul des suggestions IA..." : "Suggérer le Mapping"}
          </button>
        </div>

        {/* Suggestion Results */}
        {suggestions.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Résultats du mapping IA</h3>
            <div className="space-y-3">
              {suggestions.map((col) => {
                const map = mappings[col.source_column] || { finalKey: "", accepted: false, suggestedKey: "", conf: 0 };
                return (
                  <div
                    key={col.source_column}
                    className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-gray-800 transition"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-white font-mono">{col.source_column}</h4>
                      <p className="text-[10px] text-gray-400 mt-1">
                        Suggéré :{" "}
                        <strong className="text-gray-300">
                          {col.suggestions?.[0]?.field_key || "Aucun"}
                        </strong>{" "}
                        ({Math.round((col.suggestions?.[0]?.confidence || 0) * 100)}% -{" "}
                        <span className="italic">{col.suggestions?.[0]?.method || "fuzzy"}</span>)
                      </p>
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto">
                      {/* Mapping Override Select */}
                      <select
                        className="px-2.5 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6] max-w-[180px]"
                        value={map.finalKey}
                        onChange={(e) => handleFieldChange(col.source_column, e.target.value)}
                      >
                        <option value="">Sélectionner cible...</option>
                        {canonicalFields.map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.label} ({f.key})
                          </option>
                        ))}
                      </select>

                      {/* Accept Indicator */}
                      <label className="flex items-center gap-1.5 text-xs text-gray-400 select-none cursor-pointer">
                        <input
                          type="checkbox"
                          checked={map.accepted}
                          onChange={(e) => handleAcceptToggle(col.source_column, e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#10b981]"
                        />
                        <span>Accepté</span>
                      </label>

                      {/* Confirm/Learn button */}
                      <button
                        onClick={() => handleSaveMapping(col.source_column)}
                        className="px-3 py-1.5 bg-[#10b981]/20 hover:bg-[#10b981]/30 border border-[#10b981]/30 text-xs text-[#34d399] rounded-lg font-medium transition"
                      >
                        Enregistrer
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Canonical Fields Dictionary */}
      <div className="space-y-6">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider">Dictionnaire Canonique</h3>
        <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 space-y-4 max-h-[500px] overflow-y-auto shadow-sm">
          {canonicalFields.map((f) => (
            <div key={f.key} className="border-b border-[#1f2937]/50 pb-3 last:border-0 last:pb-0 text-xs">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-white">{f.label}</span>
                <span className="text-[9px] text-[#3b82f6] font-mono">{f.key}</span>
              </div>
              <p className="text-[10px] text-gray-400 leading-relaxed">
                Synonymes : {f.synonyms.join(", ")}
              </p>
            </div>
          ))}
          {canonicalFields.length === 0 && (
            <p className="text-center text-xs text-gray-500 py-6">Chargement des champs...</p>
          )}
        </div>
      </div>
    </div>
  );
}
