"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeIcon,
  FlaskIcon,
  ClockIcon,
  DatabaseIcon,
  ShieldIcon,
  BellIcon,
  SearchIcon,
  MoonIcon,
  GlobeIcon,
  TrashIcon,
  EditIcon,
  CheckIcon,
  PlusIcon,
  UsersIcon,
  LayersIcon,
  FileTextIcon,
  SettingsIcon,
  RefreshIcon,
  LockIcon,
  LogoutIcon,
  FileCheckIcon,
  ActivityIcon,
  ChevronDownIcon,
} from "./Icons";

interface SidebarItem {
  name: string;
  href: string;
  icon: React.FC<any>;
}

interface SidebarGroup {
  title: string;
  items: SidebarItem[];
}

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [serverOnline, setServerOnline] = useState<boolean>(true);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    MONITORING: true,
    DONNÉES: true,
    "FLUX DE TRAVAIL": true,
    "SERVICES IA": true,
  });

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  // Poll server health
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch("/api/health");
        if (res.ok) {
          const data = await res.json();
          setServerOnline(data.status === "ok");
        } else {
          setServerOnline(false);
        }
      } catch {
        setServerOnline(false);
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const menuGroups: SidebarGroup[] = [
    {
      title: "MONITORING",
      items: [
        { name: "Tableau de Bord", href: "/", icon: HomeIcon },
        { name: "Logs d'Audit", href: "/audit-logs", icon: ActivityIcon },
      ],
    },
    {
      title: "DONNÉES",
      items: [
        { name: "Patients", href: "/patients", icon: UsersIcon },
        { name: "Dédoublonnage", href: "/duplicates", icon: LayersIcon },
        { name: "Qualité des Données", href: "/quality", icon: ShieldIcon },
      ],
    },
    {
      title: "FLUX DE TRAVAIL",
      items: [
        { name: "Connecteurs", href: "/connectors", icon: FlaskIcon },
        { name: "Imports", href: "/imports", icon: ClockIcon },
        { name: "Exports", href: "/exports", icon: DatabaseIcon },
        { name: "Synchronisation", href: "/sync", icon: RefreshIcon },
      ],
    },
    {
      title: "SERVICES IA",
      items: [
        { name: "Mapping IA", href: "/mapping", icon: SettingsIcon },
        { name: "OCR Documents", href: "/ocr", icon: FileTextIcon },
        { name: "Consentements", href: "/consents", icon: FileCheckIcon },
      ],
    },
  ];

  // Helper to format breadcrumbs
  const getBreadcrumbs = () => {
    if (pathname === "/") return ["Admin", "Dashboard", "Overview"];
    const segments = pathname.split("/").filter(Boolean);
    const capitalized = segments.map((s) => s.charAt(0).toUpperCase() + s.slice(1));
    return ["Admin", ...capitalized];
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <div className="flex h-screen bg-[#0b0f19] text-[#f3f4f6] overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-72 bg-[#111827] border-r border-[#1f2937] flex flex-col justify-between shrink-0">
        <div className="flex flex-col overflow-y-auto grow">
          {/* Logo Section */}
          <div className="p-6 border-b border-[#1f2937] flex justify-between items-center">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded bg-[#10b981] flex items-center justify-center font-bold text-[#111827]">
                  S
                </div>
                <span className="text-xl font-bold tracking-tight text-white">DoctorSina</span>
              </div>
              <span className="text-[10px] font-bold text-[#ef4444] ml-10 tracking-widest block -mt-1.5 uppercase">
                SUPER ADMIN
              </span>
            </div>
            <button className="text-gray-400 hover:text-white transition">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          </div>

          {/* User Profile Capsule */}
          <div className="px-6 py-4 border-b border-[#1f2937]">
            <div className="flex items-center gap-3 bg-[#141b2d] p-3 rounded-lg border border-[#1f2937] shadow-sm">
              <div className="w-10 h-10 rounded bg-[#8b5cf6] text-white flex items-center justify-center font-bold text-sm shrink-0">
                SA
              </div>
              <div className="min-w-0 grow">
                <h4 className="text-sm font-semibold text-white truncate">System Admin</h4>
                <p className="text-[10px] text-gray-400">ID: ADM-001</p>
              </div>
            </div>

            {/* Health Status badge */}
            <div className={`mt-3 flex items-center justify-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider ${serverOnline ? "bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/20" : "bg-[#ef4444]/10 text-[#ef4444] border border-[#ef4444]/20"}`}>
              <span className={`w-2 h-2 rounded-full ${serverOnline ? "bg-[#10b981] animate-pulse" : "bg-[#ef4444]"}`} />
              {serverOnline ? "ALL SYSTEMS OPERATIONAL" : "BACKEND SERVER OFFLINE"}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-6">
            {menuGroups.map((group) => (
              <div key={group.title}>
                <button
                  onClick={() => toggleGroup(group.title)}
                  className="w-full flex items-center justify-between px-3 text-[10px] font-bold text-gray-500 tracking-wider hover:text-white transition uppercase mb-2 text-left select-none cursor-pointer"
                >
                  <span>{group.title}</span>
                  <span className={`transition-transform duration-200 ${openGroups[group.title] ? "rotate-0" : "-rotate-90"}`}>
                    <ChevronDownIcon size={10} />
                  </span>
                </button>
                {openGroups[group.title] && (
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                            isActive
                              ? "bg-[#141b2d] text-white border-l-2 border-[#3b82f6]"
                              : "text-gray-400 hover:text-white hover:bg-[#141b2d]/50"
                          }`}
                        >
                          <Icon className={isActive ? "text-[#3b82f6]" : "text-gray-400"} size={18} />
                          <span>{item.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>

        {/* BOTTOM CONTROLS */}
        <div className="p-4 border-t border-[#1f2937] space-y-3 bg-[#111827]">
          <div className="flex justify-between items-center">
            {/* Dark Mode switcher toggle */}
            <button className="flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-white transition">
              <MoonIcon size={16} />
              <span>Dark</span>
            </button>

            {/* Language switcher drop */}
            <button className="flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white transition">
              <GlobeIcon size={16} />
              <span>GB EN</span>
            </button>
          </div>

          {/* Logout Action */}
          <button
            onClick={() => confirm("Déconnexion du système ?") && console.log("Logout triggered")}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#ef4444] hover:bg-[#ef4444]/10 transition"
          >
            <LogoutIcon size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN VIEW AREA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* HEADER */}
        <header className="h-16 bg-[#111827] border-b border-[#1f2937] flex items-center justify-between px-8 shrink-0 shadow-sm z-10">
          {/* Breadcrumbs */}
          <div className="flex items-center gap-2 text-xs font-medium text-gray-400">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb}>
                {idx > 0 && <span className="text-gray-600">/</span>}
                <span className={idx === breadcrumbs.length - 1 ? "text-white font-semibold" : ""}>
                  {crumb}
                </span>
              </React.Fragment>
            ))}
          </div>

          {/* Search & Actions */}
          <div className="flex items-center gap-6">
            {/* Search Input */}
            <div className="relative w-64">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                <SearchIcon size={16} />
              </span>
              <input
                type="text"
                placeholder="Search all entities..."
                className="w-full pl-9 pr-4 py-1.5 bg-[#131b2e] border border-[#1f2937] rounded-full text-xs text-gray-300 placeholder-gray-500 focus:outline-none focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6] transition"
              />
            </div>

            {/* Quick Actions Indicators */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 bg-[#131b2e] px-2.5 py-1 rounded-full border border-[#1f2937] text-xs font-semibold text-gray-400 hover:text-white cursor-pointer transition">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              </div>

              {/* Notification Indicator */}
              <button className="relative text-gray-400 hover:text-white transition">
                <BellIcon size={18} />
                <span className="absolute top-0 right-0 w-2 h-2 bg-[#ef4444] rounded-full border border-[#111827]" />
              </button>

              {/* User Avatar Circle */}
              <div className="w-8 h-8 rounded-full bg-[#8b5cf6] text-white flex items-center justify-center font-bold text-xs select-none">
                SA
              </div>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="flex-1 overflow-y-auto bg-[#0b0f19]">
          {children}
        </main>
      </div>
    </div>
  );
}
