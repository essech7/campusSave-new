
import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

// Configuration React Testing Library
configure({ asyncUtilTimeout: 8000 })

afterEach(() => cleanup())

// jsdom ne prend pas en charge le défilement.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo

// Snapshot Firestore vide par défaut.
const emptySnapshot = {
  exists: () => false,
  data: () => undefined,
}

// Firebase est isolé pendant les tests.
vi.mock('@/config/firebase', () => ({
  auth: { currentUser: null },
  db: {},
  functions: {},
}))

// Mock Firestore : accepte une instance db simulée
// et retourne des références et snapshots cohérents.
vi.mock('firebase/firestore', () => {
  class MockTimestamp {
    toDate() {
      return new Date(0)
    }
  }

  return {
    doc: vi.fn((_db: unknown, ...segments: string[]) => ({
      path: segments.join('/'),
    })),

    getDoc: vi.fn(async () => emptySnapshot),

    onSnapshot: vi.fn(
      (
        _reference: unknown,
        onNext: (snapshot: typeof emptySnapshot) => void
      ) => {
        onNext(emptySnapshot)
        return vi.fn()
      }
    ),

    Timestamp: MockTimestamp,
  }
})

// Simule l'écoute de l'état d'authentification Firebase.
vi.mock('firebase/auth', () => ({
  onIdTokenChanged: vi.fn((_auth, callback) => {
    callback(null)
    return vi.fn()
  }),
}))

// Simule les réponses des fonctions Firebase Callable.
vi.mock('firebase/functions', () => ({
  httpsCallable: vi.fn((_functions, callableName) =>
    vi.fn(async () => ({
      data:
        callableName === 'listerMesCommandes'
          ? { commandes: [] }
          : callableName === 'creerCommande'
            ? { commandeId: 'test-commande', total: 0 }
            : {},
    })),
  ),
}))
