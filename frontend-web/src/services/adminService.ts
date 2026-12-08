
import {
  collection,
  onSnapshot,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'

import { httpsCallable } from 'firebase/functions'
import { db, functions } from '@/config/firebase'
import type { AdminMerchant, AdminUser } from '@/types/admin'

type AdminDataCallbacks = {
  onUsers: (users: AdminUser[]) => void
  onMerchants: (merchants: AdminMerchant[]) => void
  onError: (error: Error) => void
}

function formatDate(value: unknown): string {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof value.toDate === 'function'
  ) {
    return value.toDate().toLocaleDateString('fr-FR')
  }

  return ''
}

function mapUser(id: string, data: DocumentData): AdminUser {
  const roleLabels: Record<string, string> = {
    etudiant: 'Étudiant',
    association: 'Association',
    commercant: 'Commerçant',
    commercant_en_attente: 'Commerçant',
    admin: 'Administrateur',
  }

  return {
    id,
    fullName: data.nom || '',
    email: data.email || '',
    phone: data.telephone || '',
    role: roleLabels[data.role] || data.role || 'Inconnu',
    registrationDate: formatDate(data.dateCreation),
    status:
      data.statutValidation === 'refuse'
        ? 'Désactivé'
        : 'Actif',
    details: {
      filiere: '',
      ordersCount: 0,
      lastLogin: '',
      establishmentName: '',
      establishmentId: '',
    },
  }
}

function mapMerchant(
  id: string,
  data: DocumentData,
  userData: DocumentData = {},
): AdminMerchant {
  const statusLabels: Record<string, string> = {
    en_attente: 'En attente',
    approuve: 'Validé',
    refuse: 'Rejeté',
  }

  return {
    id,
    userId: id,
    establishmentName: data.nomCommerce || '',
    contactName: userData.nom || '',
    email: userData.email || '',
    phone: userData.telephone || '',
    type: data.specialite || '',
    address: data.adresse || '',
    registrationDate: formatDate(data.dateDemande),
    validationStatus:
      statusLabels[data.statutValidation] || 'En attente',
    accountActive: data.statutValidation === 'approuve',
    photo: data.logo || '',
    submittedInfo: {
      matriculeFiscal: '',
      openingHours: '',
      description: data.description || '',
      distanceEssect: '',
    },
    rejectionReason: data.motifRefus || '',
  }
}

export function subscribeToAdminData(
  callbacks: AdminDataCallbacks,
): Unsubscribe {
  let latestUserDocuments: Record<string, DocumentData> = {}
  let latestMerchants: AdminMerchant[] = []

  const emitMerchants = () => {
    callbacks.onMerchants(
      latestMerchants.map((merchant) => {
        const userData =
          latestUserDocuments[merchant.userId] || {}

        return {
          ...merchant,
          contactName: userData.nom || merchant.contactName,
          email: userData.email || merchant.email,
          phone: userData.telephone || merchant.phone,
        }
      }),
    )
  }

  const usersUnsubscribe = onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      latestUserDocuments = {}

      const users = snapshot.docs.map((document) => {
        const data = document.data()
        latestUserDocuments[document.id] = data

        return mapUser(document.id, data)
      })

      callbacks.onUsers(users)
      emitMerchants()
    },
    (error) => callbacks.onError(error),
  )

  const merchantsUnsubscribe = onSnapshot(
    collection(db, 'commercants'),
    (snapshot) => {
      latestMerchants = snapshot.docs.map((document) =>
        mapMerchant(document.id, document.data()),
      )

      emitMerchants()
    },
    (error) => callbacks.onError(error),
  )

  return () => {
    usersUnsubscribe()
    merchantsUnsubscribe()
  }
}

export async function decideMerchant(
  merchantId: string,
  decision: 'Validé' | 'Rejeté',
  reason = '',
): Promise<void> {
  if (decision === 'Validé') {
    const callable = httpsCallable(
      functions,
      'validerCommercant',
    )

    await callable({
      commercantId: merchantId,
    })
  } else {
    const callable = httpsCallable(
      functions,
      'refuserCommercant',
    )

    await callable({
      commercantId: merchantId,
      motif: reason,
    })
  }
}
