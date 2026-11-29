
interface EcoImpactStats {
  produitsSauves: number;
  poidsRecupereKg: number;
  co2EviteKg: number;
  repasEquivalent: number;
}

interface EcoImpactDashboardProps {
  stats?: EcoImpactStats;
}

export default function EcoImpactDashboard({
  stats
}: EcoImpactDashboardProps) {
  const data = {
    produitsSauves: Math.max(0, stats?.produitsSauves ?? 0),
    poidsRecupereKg: Math.max(0, stats?.poidsRecupereKg ?? 0),
    co2EviteKg: Math.max(0, stats?.co2EviteKg ?? 0),
    repasEquivalent: Math.max(0, stats?.repasEquivalent ?? 0)
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-green-100 p-6 w-full">
      <h2 className="text-lg font-bold text-gray-800 mb-4">
        🌱 Mon Impact Écologique
      </h2>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-green-50 p-4 rounded-xl text-center border border-green-100">
          <span className="text-2xl font-extrabold text-green-700">
            {data.produitsSauves}
          </span>
          <p className="text-xs text-gray-600 mt-1">Produits sauvés</p>
        </div>

        <div className="bg-blue-50 p-4 rounded-xl text-center border border-blue-100">
          <span className="text-2xl font-extrabold text-blue-700">
            {data.poidsRecupereKg} kg
          </span>
          <p className="text-xs text-gray-600 mt-1">Nourriture sauvée</p>
        </div>

        <div className="bg-emerald-50 p-4 rounded-xl text-center border border-emerald-100">
          <span className="text-2xl font-extrabold text-emerald-700">
            {data.co2EviteKg} kg
          </span>
          <p className="text-xs text-gray-600 mt-1">CO₂ évité</p>
        </div>

        <div className="bg-amber-50 p-4 rounded-xl text-center border border-amber-100">
          <span className="text-2xl font-extrabold text-amber-700">
            {data.repasEquivalent}
          </span>
          <p className="text-xs text-gray-600 mt-1">Repas équivalents</p>
        </div>
      </div>
    </div>
  );
}
