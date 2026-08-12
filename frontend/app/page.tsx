"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FlaskIcon,
  ClockIcon,
  ShieldIcon,
  DatabaseIcon,
  ActivityIcon,
} from "./components/Icons";

export default function Dashboard() {
  const [stats, setStats] = useState({
    activeConnectors: 0,
    activeJobs: 0,
    qualityIssues: 0,
    duplicates: 0,
  });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch connectors count
        const connectorsRes = await fetch("/api/connectors");
        const connectors = connectorsRes.ok ? await connectorsRes.json() : [];
        const activeConnCount = connectors.filter((c: any) => c.is_enabled).length;

        // Fetch jobs count
        const importsRes = await fetch("/api/imports");
        const importJobs = importsRes.ok ? await importsRes.json() : [];
        const exportsRes = await fetch("/api/exports");
        const exportJobs = exportsRes.ok ? await exportsRes.json() : [];
        const activeJobsCount =
          importJobs.filter((j: any) => j.status === "active").length +
          exportJobs.filter((j: any) => j.status === "active").length;

        // Fetch open quality issues count
        const qualityRes = await fetch("/api/quality/issues");
        const qualityIssues = qualityRes.ok ? await qualityRes.json() : [];
        const openQualityIssuesCount = qualityIssues.length;

        // Fetch duplicates count
        const duplicatesRes = await fetch("/api/duplicates");
        const duplicates = duplicatesRes.ok ? await duplicatesRes.json() : [];
        const openDuplicatesCount = duplicates.length;

        setStats({
          activeConnectors: activeConnCount,
          activeJobs: activeJobsCount,
          qualityIssues: openQualityIssuesCount,
          duplicates: openDuplicatesCount,
        });

        // Fetch audit logs
        const auditRes = await fetch("/api/audit-logs?limit=8");
        const logs = auditRes.ok ? await auditRes.json() : [];
        setAuditLogs(logs);
      } catch (err) {
        console.error("Error loading dashboard metrics:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Safe Isolation Protocol Banner */}
      <div className="bg-[#142342] border border-[#1d355e] rounded-2xl p-6 flex gap-4 items-start shadow-md">
        <div className="w-12 h-12 rounded-full bg-[#1e40af] flex items-center justify-center text-[#60a5fa] shrink-0 border border-[#2563eb]/30">
          <ShieldIcon size={24} />
        </div>
        <div>
          <h3 className="text-base font-bold text-[#60a5fa] mb-1">
            Safe Isolation Protocol Active
          </h3>
          <p className="text-xs text-gray-300 leading-relaxed max-w-4xl">
            Test accounts are isolated from production data. They expire automatically and are clearly
            marked with a <span className="bg-[#ef4444]/20 text-[#f87171] px-1.5 py-0.5 rounded text-[10px] font-bold">TEST</span> badge across all interfaces.
          </p>
        </div>
      </div>

      {/* Grid statistics cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Card 1: Active Connectors */}
        <Link href="/connectors" className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden group hover:border-[#3b82f6]/50 hover:bg-[#1f293d]/20 transition duration-300">
          <div className="w-10 h-10 rounded-full bg-[#10b981]/10 text-[#10b981] flex items-center justify-center mb-3">
            <FlaskIcon size={20} />
          </div>
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Active Connectors
          </span>
          {loading ? (
            <div className="h-9 w-12 bg-[#1f2937] animate-pulse rounded mt-1" />
          ) : (
            <h2 className="text-3xl font-extrabold text-white">{stats.activeConnectors}</h2>
          )}
        </Link>

        {/* Card 2: Active Jobs */}
        <Link href="/imports" className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden group hover:border-[#3b82f6]/50 hover:bg-[#1f293d]/20 transition duration-300">
          <div className="w-10 h-10 rounded-full bg-[#f59e0b]/10 text-[#f59e0b] flex items-center justify-center mb-3">
            <ClockIcon size={20} />
          </div>
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Active Workflows
          </span>
          {loading ? (
            <div className="h-9 w-12 bg-[#1f2937] animate-pulse rounded mt-1" />
          ) : (
            <h2 className="text-3xl font-extrabold text-white">{stats.activeJobs}</h2>
          )}
        </Link>

        {/* Card 3: Quality Issues */}
        <Link href="/quality" className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden group hover:border-[#3b82f6]/50 hover:bg-[#1f293d]/20 transition duration-300">
          <div className="w-10 h-10 rounded-full bg-[#ef4444]/10 text-[#ef4444] flex items-center justify-center mb-3">
            <ShieldIcon size={20} />
          </div>
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Quality Issues
          </span>
          {loading ? (
            <div className="h-9 w-12 bg-[#1f2937] animate-pulse rounded mt-1" />
          ) : (
            <h2 className="text-3xl font-extrabold text-white">{stats.qualityIssues}</h2>
          )}
        </Link>

        {/* Card 4: Unresolved Duplicates */}
        <Link href="/duplicates" className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden group hover:border-[#3b82f6]/50 hover:bg-[#1f293d]/20 transition duration-300">
          <div className="w-10 h-10 rounded-full bg-[#8b5cf6]/10 text-[#8b5cf6] flex items-center justify-center mb-3">
            <DatabaseIcon size={20} />
          </div>
          <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            Unresolved Duplicates
          </span>
          {loading ? (
            <div className="h-9 w-12 bg-[#1f2937] animate-pulse rounded mt-1" />
          ) : (
            <h2 className="text-3xl font-extrabold text-white">{stats.duplicates}</h2>
          )}
        </Link>
      </div>

      {/* Recent Activity / Audit Stream */}
      <div className="bg-[#141b2d] border border-[#1f2937] rounded-xl p-6 shadow-sm">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <ActivityIcon className="text-[#3b82f6]" size={18} />
            <h3 className="text-base font-bold text-white">Journal d'Audit Récents</h3>
          </div>
          <Link
            href="/audit-logs"
            className="text-xs font-semibold text-[#3b82f6] hover:underline"
          >
            Voir tout
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1f2937] text-gray-400 font-bold">
                <th className="pb-3 pr-4">Type d'Événement</th>
                <th className="pb-3 pr-4">Action</th>
                <th className="pb-3 pr-4">Entité</th>
                <th className="pb-3 pr-4">Acteur</th>
                <th className="pb-3 pr-4">Date & Heure</th>
                <th className="pb-3">Statut</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log: any) => (
                <tr key={log.id} className="border-b border-[#1f2937]/50 hover:bg-[#0b0f19]/30 transition">
                  <td className="py-3 pr-4 font-semibold text-white">
                    <span className="bg-[#1e293b] px-2 py-1 rounded border border-[#374151]/50 text-gray-300">
                      {log.event_type}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-gray-300">{log.action}</td>
                  <td className="py-3 pr-4 text-gray-400 font-mono text-[10px]">
                    {log.entity_type} {log.entity_id ? `(${log.entity_id.slice(0, 8)})` : ""}
                  </td>
                  <td className="py-3 pr-4 text-gray-300">{log.performed_by}</td>
                  <td className="py-3 pr-4 text-gray-400">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        log.success
                          ? "bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/20"
                          : "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/20"
                      }`}
                    >
                      {log.success ? "Succès" : "Échec"}
                    </span>
                  </td>
                </tr>
              ))}
              {auditLogs.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-500">
                    Aucun log d'audit disponible. Les événements apparaîtront au fur et à mesure.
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