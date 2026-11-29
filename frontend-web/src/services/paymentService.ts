
import { httpsCallable } from 'firebase/functions'
import { functions } from '@/config/firebase'

export interface PaymentService {
  startPayment(
    orderId: string,
    method: string,
  ): Promise<{ paymentUrl: string }>
}

interface InitierPaiementRequest {
  commandeId: string
}

interface InitierPaiementResponse {
  payUrl: string
}

const initierPaiementCallable = httpsCallable<
  InitierPaiementRequest,
  InitierPaiementResponse
>(functions, 'initierPaiement')

export const paymentService: PaymentService = {
  async startPayment(orderId: string, _method: string) {
    if (!orderId.trim()) {
      throw new Error('Identifiant de commande invalide.')
    }

    const result = await initierPaiementCallable({
      commandeId: orderId,
    })

    const payUrl = result.data?.payUrl

    if (typeof payUrl !== 'string' || !payUrl.trim()) {
      throw new Error(
        'Le serveur n’a pas retourné de lien de paiement valide.',
      )
    }

    return { paymentUrl: payUrl }
  },
}
