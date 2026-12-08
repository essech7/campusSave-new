
interface EcoPointsCardProps {
  solde?: number;
}

export default function EcoPointsCard({ solde = 0 }: EcoPointsCardProps) {
  const points = Number.isFinite(solde) ? Math.max(0, solde) : 0;

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-yellow-100 p-6 w-full">
      <div className="flex items-center justify-between bg-gradient-to-r from-amber-500 to-yellow-500 p-4 rounded-xl text-white shadow-md">
        <div>
          <p className="text-xs uppercase opacity-90">
            Mon solde EcoPoints
          </p>
          <h3 className="text-3xl font-extrabold mt-1">
            {points}
            <span className="text-lg ml-1">pts</span>
          </h3>
        </div>

        <span className="bg-white/20 text-xs px-3 py-1 rounded-full">
          🌱 EcoPoints
        </span>
      </div>

      <div className="mt-5">
        <p className="text-sm text-gray-600">
          Gagnez 10 EcoPoints par article récupéré après validation
          de votre QR code par le commerçant.
        </p>

        {points === 0 && (
          <p className="mt-3 text-sm text-gray-500">
            Vous n'avez pas encore gagné de points. Votre première
            récupération vous permettra de commencer !
          </p>
        )}
      </div>
    </div>
  );
}