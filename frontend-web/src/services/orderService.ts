
import { httpsCallable } from 'firebase/functions'
import { functions } from '@/config/firebase'

export interface CreateOrderLine {
  offreId: string
  quantite: number
}

export interface CreateOrderResponse {
  commandeId: string
  total: number
}

export interface BackendOrderLine {
  offreId: string
  quantiteDemandee: number
  prixUnitaire: number
  titre?: string
  photo?: string
  prixInitial?: number
  horaireRecuperation?: string
}

export interface BackendStudentOrder {
  id: string
  etudiantId: string
  commercantId: string
  statut: string
  total: number
  lignes: BackendOrderLine[]
  dateCommande: string | null
  nomCommerce: string
  adresseCommerce: string
  specialiteCommerce: string
  qrToken: string | null
}

export interface ListMyOrdersResponse {
  commandes: BackendStudentOrder[]
}

const createOrderCallable = httpsCallable<
  { lignes: CreateOrderLine[] },
  CreateOrderResponse
>(functions, 'creerCommande')

const listMyOrdersCallable = httpsCallable<
  { limite?: number },
  ListMyOrdersResponse
>(functions, 'listerMesCommandes')

export async function createOrder(
  lignes: CreateOrderLine[],
): Promise<CreateOrderResponse> {
  if (!lignes.length) {
    throw new Error('Le panier est vide.')
  }

  const result = await createOrderCallable({ lignes })
  const data = result.data

  if (
    !data ||
    typeof data.commandeId !== 'string' ||
    !data.commandeId ||
    typeof data.total !== 'number'
  ) {
    throw new Error(
      'Réponse invalide du serveur lors de la création de la commande.',
    )
  }

  return data
}

export async function listMyOrders(
  limite = 100,
): Promise<BackendStudentOrder[]> {
  const result = await listMyOrdersCallable({ limite })
  const data = result.data

  if (!data || !Array.isArray(data.commandes)) {
    throw new Error(
      "Réponse invalide du serveur lors du chargement de l'historique.",
    )
  }

  return data.commandes
}
