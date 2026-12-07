
import { httpsCallable } from 'firebase/functions'
import { functions } from '@/config/firebase'

// ------------------------------------------------------
// TYPES : CRÉATION DE COMMANDE
// ------------------------------------------------------

export interface CreateOrderLine {
  offreId: string
  quantite: number
}

export interface CreateOrderResponse {
  commandeId: string
  total: number
}

// ------------------------------------------------------
// TYPES : LIGNES DE COMMANDE
// ------------------------------------------------------

export interface BackendOrderLine {
  offreId: string
  quantiteDemandee: number
  prixUnitaire: number
  titre?: string
  photo?: string
  prixInitial?: number
  horaireRecuperation?: string
}

// ------------------------------------------------------
// TYPES : COMMANDES ÉTUDIANT
// ------------------------------------------------------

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

// ------------------------------------------------------
// TYPES : COMMANDES COMMERÇANT
// ------------------------------------------------------

export interface BackendMerchantOrder {
  id: string
  etudiantId: string
  commercantId: string
  statut: string
  total: number
  lignes: BackendOrderLine[]
  dateCommande: string | null
  dateExpirationReservation?: string | null

  studentName: string
  studentEmail: string
  studentPhone: string

  statutPaiement: string | null
  modePaiement: string
  datePaiement: string | null

  qrToken: string | null
  nombreArticles: number
}

export interface ListMerchantOrdersResponse {
  commandes: BackendMerchantOrder[]
}

// ------------------------------------------------------
// CALLABLES FIREBASE
// ------------------------------------------------------

const createOrderCallable = httpsCallable<
  { lignes: CreateOrderLine[] },
  CreateOrderResponse
>(functions, 'creerCommande')

const listMyOrdersCallable = httpsCallable<
  { limite?: number },
  ListMyOrdersResponse
>(functions, 'listerMesCommandes')

const listMerchantOrdersCallable = httpsCallable<
  { limite?: number },
  ListMerchantOrdersResponse
>(functions, 'listerCommandesCommercant')

// ------------------------------------------------------
// CRÉER UNE COMMANDE
// ------------------------------------------------------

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

// ------------------------------------------------------
// HISTORIQUE DES COMMANDES ÉTUDIANT
// ------------------------------------------------------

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

// ------------------------------------------------------
// COMMANDES DU COMMERÇANT CONNECTÉ
// ------------------------------------------------------

export async function listMerchantOrders(
  limite = 100,
): Promise<BackendMerchantOrder[]> {
  const result = await listMerchantOrdersCallable({ limite })
  const data = result.data

  if (!data || !Array.isArray(data.commandes)) {
    throw new Error(
      'Réponse invalide du serveur lors du chargement des commandes commerçant.',
    )
  }

  return data.commandes
}

// ------------------------------------------------------
// VALIDATION DU RETRAIT PAR QR CODE
// ------------------------------------------------------

export interface ValidatePickupResponse {
  ok: boolean
}

const validatePickupCallable = httpsCallable<
  { codeUnique: string },
  ValidatePickupResponse
>(functions, 'validerRetrait')

export async function validatePickup(
  codeUnique: string,
): Promise<ValidatePickupResponse> {
  const code = codeUnique.trim()

  if (!code) {
    throw new Error('Le code QR est vide.')
  }

  const result = await validatePickupCallable({
    codeUnique: code,
  })

  if (!result.data || result.data.ok !== true) {
    throw new Error('La validation du retrait a échoué.')
  }

  return result.data
}