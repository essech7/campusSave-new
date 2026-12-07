import { httpsCallable } from 'firebase/functions'
import { functions } from '@/config/firebase'

export type StartPaymentResult =
  | { mode: 'simulation' }
  | { mode: 'redirect'; paymentUrl: string }

export interface PaymentService {
  startPayment(
    orderId: string,
    method: string,
  ): Promise<StartPaymentResult>
}

interface InitierPaiementRequest {
  commandeId: string
}

interface InitierPaiementResponse {
  payUrl: string
}

interface SimulerPaiementRequest {
  commandeId: string
  succes: boolean
}

interface SimulerPaiementResponse {
  ok: boolean
}

const initierPaiementCallable = httpsCallable<
  InitierPaiementRequest,
  InitierPaiementResponse
>(functions, 'initierPaiement')

const simulerPaiementCallable = httpsCallable<
  SimulerPaiementRequest,
  SimulerPaiementResponse
>(functions, 'simulerPaiement')

const usePaymentSimulation =
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'

export const paymentService: PaymentService = {
  async startPayment(orderId: string, _method: string) {
    if (!orderId.trim()) {
      throw new Error('Identifiant de commande invalide.')
    }

    // Paiement simulé uniquement avec les émulateurs locaux.
    if (usePaymentSimulation) {
      const result = await simulerPaiementCallable({
        commandeId: orderId,
        succes: true,
      })

      if (result.data?.ok !== true) {
        throw new Error('La simulation du paiement a échoué.')
      }

      return { mode: 'simulation' }
    }

    // En dehors des émulateurs : véritable initialisation Konnect.
    const result = await initierPaiementCallable({
      commandeId: orderId,
    })

    const payUrl = result.data?.payUrl

    if (typeof payUrl !== 'string' || !payUrl.trim()) {
      throw new Error(
        'Le serveur n’a pas retourné de lien de paiement valide.',
      )
    }

    return {
      mode: 'redirect',
      paymentUrl: payUrl,
    }
  },
} 