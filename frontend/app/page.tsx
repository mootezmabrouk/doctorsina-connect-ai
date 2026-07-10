import Link from "next/link";

export default function Home() {
  return (
    <main className="p-8">
      <h1 className="text-3xl font-bold mb-4">DoctorSina Connect AI</h1>
      <p className="text-gray-500 mb-8">Module 1 — Gestion des Connecteurs</p>
      <Link href="/connectors" className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700">
        Voir les Connecteurs
      </Link>
    </main>
  );
}