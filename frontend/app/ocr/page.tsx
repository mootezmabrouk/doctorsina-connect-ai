"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";

type OcrStatus = "pending" | "processing" | "success" | "failed";

interface OcrDocument {
  id: string;
  document_type: string;
  original_filename: string;
  patient_id: string | null;
  status: OcrStatus;
  extracted_text: string | null;
  confidence_score: number | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_STYLES: Record<OcrStatus, { bg: string; text: string; label: string }> = {
  pending: { bg: "bg-gray-500/15", text: "text-gray-400", label: "En attente" },
  processing: { bg: "bg-[#3b82f6]/15", text: "text-[#3b82f6]", label: "En cours" },
  success: { bg: "bg-[#10b981]/15", text: "text-[#34d399]", label: "Succès" },
  failed: { bg: "bg-[#ef4444]/15", text: "text-[#f87171]", label: "Échec" },
};

const DOCUMENT_TYPE_PRESETS = ["CIN", "Ordonnance", "Carte Assurance", "Certificat Médical"];

export default function OcrPage() {
  const [documents, setDocuments] = useState<OcrDocument[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  // Filters
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");

  // Upload form state
  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState("");
  const [patientId, setPatientId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Text view modal
  const [selectedDoc, setSelectedDoc] = useState<OcrDocument | null>(null);
  const [modalText, setModalText] = useState("");
  const [modalLoading, setModalLoading] = useState(false);

  const fetchDocuments = useCallback(() => {
    setLoadingList(true);
    const params = new URLSearchParams();
    if (filterStatus) params.set("status", filterStatus);
    if (filterType) params.set("document_type", filterType);

    fetch(`/api/ocr/documents?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => setDocuments(Array.isArray(data) ? data : []))
      .catch((err) => console.error(err))
      .finally(() => setLoadingList(false));
  }, [filterStatus, filterType]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const resetUploadForm = () => {
    setFile(null);
    setDocumentType("");
    setPatientId("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async () => {
    setUploadError(null);

    if (!file) {
      setUploadError("Veuillez sélectionner un fichier.");
      return;
    }
    if (!documentType.trim()) {
      setUploadError("Veuillez indiquer un type de document.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("document_type", documentType.trim());
      if (patientId.trim()) formData.append("patient_id", patientId.trim());

      const res = await fetch("/api/ocr/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setUploadError(data?.detail ?? "Échec du téléversement.");
        return;
      }

      resetUploadForm();
      fetchDocuments();
    } catch (err) {
      console.error(err);
      setUploadError("Erreur réseau lors du téléversement.");
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  const openTextModal = async (doc: OcrDocument) => {
    setSelectedDoc(doc);
    setModalText(doc.extracted_text ?? "");
    setModalLoading(true);
    try {
      const res = await fetch(`/api/ocr/documents/${doc.id}/text`);
      if (res.ok) {
        setModalText(await res.text());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setModalLoading(false);
    }
  };

  const closeModal = () => {
    setSelectedDoc(null);
    setModalText("");
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">OCR Documents</h1>
        <p className="text-xs text-gray-400">
          Téléversez des documents scannés (CIN, ordonnances, cartes d'assurance...) et récupérez le texte extrait.
        </p>
      </div>

      {/* Upload card */}
      <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-5 space-y-4 shadow-sm">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer border-2 border-dashed rounded-lg px-4 py-8 flex flex-col items-center justify-center text-center transition ${
            dragActive
              ? "border-[#3b82f6] bg-[#3b82f6]/5"
              : "border-[#1f2937] hover:border-gray-700"
          }`}
        >
          <svg
            className="w-8 h-8 text-gray-500 mb-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M12 12v9m0-9l-3 3m3-3l3 3"
            />
          </svg>
          {file ? (
            <p className="text-xs text-white font-mono">{file.name}</p>
          ) : (
            <>
              <p className="text-xs text-gray-300">
                Glissez-déposez un fichier ici, ou{" "}
                <span className="text-[#3b82f6]">parcourir</span>
              </p>
              <p className="text-[10px] text-gray-600 mt-1">PDF, PNG, JPG</p>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-gray-500 uppercase">
              Type de document
            </label>
            <input
              list="document-type-presets"
              className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
              placeholder="ex: CIN, Ordonnance..."
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
            />
            <datalist id="document-type-presets">
              {DOCUMENT_TYPE_PRESETS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-gray-500 uppercase">
              ID Patient <span className="normal-case text-gray-600">(optionnel)</span>
            </label>
            <input
              className="px-3 py-2 bg-[#131b2e] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6] transition"
              placeholder="ID du patient lié"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
            />
          </div>
        </div>

        {uploadError && (
          <div className="px-3 py-2 bg-[#ef4444]/10 border border-[#ef4444]/30 text-[#f87171] text-xs rounded-lg">
            {uploadError}
          </div>
        )}

        <button
          onClick={handleUpload}
          disabled={uploading}
          className="w-full py-2 bg-[#3b82f6] hover:bg-blue-600 text-xs font-semibold rounded-lg text-white transition disabled:opacity-50"
        >
          {uploading ? "Traitement OCR en cours..." : "Téléverser et analyser"}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Statut</label>
          <select
            className="px-3 py-2 bg-[#141b2d] border border-[#1f2937] rounded-lg text-xs text-white focus:outline-none focus:border-[#3b82f6]"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Tous</option>
            <option value="pending">En attente</option>
            <option value="processing">En cours</option>
            <option value="success">Succès</option>
            <option value="failed">Échec</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Type</label>
          <input
            list="document-type-presets"
            className="px-3 py-2 bg-[#141b2d] border border-[#1f2937] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#3b82f6]"
            placeholder="Filtrer par type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          />
        </div>

        {(filterStatus || filterType) && (
          <button
            onClick={() => {
              setFilterStatus("");
              setFilterType("");
            }}
            className="text-[10px] text-gray-500 hover:text-gray-300 underline pb-2"
          >
            Réinitialiser les filtres
          </button>
        )}
      </div>

      {/* Documents list */}
      <div className="space-y-3">
        {loadingList && (
          <p className="text-xs text-gray-500 text-center py-6">Chargement...</p>
        )}

        {!loadingList && documents.length === 0 && (
          <p className="text-xs text-gray-500 text-center py-6">
            Aucun document pour le moment.
          </p>
        )}

        {documents.map((doc) => {
          const style = STATUS_STYLES[doc.status] ?? STATUS_STYLES.pending;
          return (
            <div
              key={doc.id}
              className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-gray-800 transition"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-white font-mono truncate max-w-[240px]">
                    {doc.original_filename}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${style.bg} ${style.text}`}
                  >
                    {style.label}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  Type : <span className="text-gray-300">{doc.document_type}</span>
                  {doc.patient_id && (
                    <>
                      {" · "}Patient :{" "}
                      <span className="text-gray-300 font-mono">{doc.patient_id}</span>
                    </>
                  )}
                  {doc.confidence_score !== null && (
                    <>
                      {" · "}Confiance :{" "}
                      <span className="text-gray-300">
                        {Math.round(doc.confidence_score)}%
                      </span>
                    </>
                  )}
                </p>
                {doc.status === "failed" && doc.error_message && (
                  <p className="text-[10px] text-[#f87171] mt-1">{doc.error_message}</p>
                )}
                <p className="text-[10px] text-gray-600 mt-1">
                  {new Date(doc.created_at).toLocaleString()}
                </p>
              </div>

              <button
                onClick={() => openTextModal(doc)}
                disabled={doc.status !== "success"}
                className="px-3 py-1.5 bg-[#3b82f6]/15 hover:bg-[#3b82f6]/25 border border-[#3b82f6]/30 text-xs text-[#3b82f6] rounded-lg font-medium transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                Lire le texte
              </button>
            </div>
          );
        })}
      </div>

      {/* Text view modal */}
      {selectedDoc && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center p-6 z-50"
          onClick={closeModal}
        >
          <div
            className="bg-[#141b2d] border border-[#1f2937] rounded-xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-5 py-4 border-b border-[#1f2937]">
              <div>
                <h3 className="text-sm font-bold text-white font-mono">
                  {selectedDoc.original_filename}
                </h3>
                <p className="text-[10px] text-gray-500">{selectedDoc.document_type}</p>
              </div>
              <button
                onClick={closeModal}
                className="text-gray-500 hover:text-white text-xl leading-none"
              >
                &times;
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              {modalLoading ? (
                <p className="text-xs text-gray-500">Chargement du texte...</p>
              ) : (
                <pre className="text-xs text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
                  {modalText || "Aucun texte extrait."}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}