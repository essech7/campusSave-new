
interface Badge {
  id: number
  titre: string
  description: string
  icone: string
  debloque: boolean
  dateObtention?: string
  progression?: string
}

interface EcoBadgesGridProps {
  badgesData?: Badge[]
}

export default function EcoBadgesGrid({
  badgesData = [],
}: EcoBadgesGridProps) {
  const badges = badgesData

  const unlockedBadges = badges.filter((badge) => badge.debloque)

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-green-100 p-6 w-full">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-lg font-extrabold text-gray-900">
            Mes badges écologiques
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            Mes récompenses obtenues
          </p>
        </div>

        <span className="bg-green-50 text-green-700 text-xs font-bold px-3 py-1 rounded-full">
          {unlockedBadges.length} débloqué
          {unlockedBadges.length !== 1 ? 's' : ''}
        </span>
      </div>

      {unlockedBadges.length === 0 ? (
        <div className="rounded-xl bg-gray-50 border border-gray-100 p-6 text-center">
          <div className="text-4xl mb-3">🏅</div>
          <p className="font-semibold text-gray-800">
            Aucun badge débloqué pour le moment
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Continuez à récupérer des paniers pour commencer à
            construire votre collection de badges.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {unlockedBadges.map((badge) => (
            <div
              key={badge.id}
              className="flex items-center gap-3 rounded-xl border border-green-100 bg-green-50/50 p-4"
            >
              <span className="text-3xl">{badge.icone}</span>

              <div className="min-w-0">
                <p className="font-bold text-gray-800">
                  {badge.titre}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {badge.description}
                </p>
                {badge.dateObtention && (
                  <p className="text-xs text-green-700 mt-1">
                    Obtenu le {badge.dateObtention}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
