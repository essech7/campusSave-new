
import { useState, useMemo, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import {
  ADMIN_BASE_PATH,
  ADMIN_PAGE_IDS,
  ADMIN_DEFAULT_PAGE,
  ADMIN_AUTH_PAGES,
} from '@/config/adminPages'

import { resolveSpacePage } from '@/routes/spaceRouting'
import type { AdminPageId } from '@/config/adminPages'
import type { AdminNavigateOptions } from '@/types/navigation'

import type {
  AdminActivity,
  AdminMerchant,
  AdminOffer,
  AdminOrder,
  AdminProfile,
  AdminUser,
} from '@/types/admin'

import { useAuth } from '@/context/AuthContext'
import {
  subscribeToAdminData,
  decideMerchant,
} from '@/services/adminService'

const EMPTY_ADMIN: AdminProfile = {
  id: '',
  fullName: '',
  email: '',
  phone: '',
  role: 'Administrateur',
  department: 'Administration',
  createdAt: '',
  preferences: {
    alertNewMerchant: true,
    alertFailedPayments: true,
    dailyDigest: false,
  },
}

export function useAdminWorkspace() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, status } = useAuth()

  const { page: currentPage, isKnownPage } = resolveSpacePage(
    pathname,
    ADMIN_BASE_PATH,
    ADMIN_PAGE_IDS,
    ADMIN_DEFAULT_PAGE,
  )

  const isAuthPage = ADMIN_AUTH_PAGES.includes(currentPage)

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [adminProfile, setAdminProfile] =
    useState<AdminProfile>(EMPTY_ADMIN)

  const [users, setUsers] = useState<AdminUser[]>([])
  const [merchants, setMerchants] = useState<AdminMerchant[]>([])

  const [offers] = useState<AdminOffer[]>([])
  const [orders] = useState<AdminOrder[]>([])

  const [activities, setActivities] = useState<AdminActivity[]>([])

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [selectedMerchantId, setSelectedMerchantId] = useState<string | null>(null)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)

  const [toast, setToast] = useState<string | null>(null)

  const showToast = (message: string) => {
    setToast(message)
    setTimeout(() => setToast(null), 3800)
  }

  // Profil de l'administrateur connecté
  useEffect(() => {
    if (status !== 'authenticated' || !user || user.role !== 'admin') {
      setAdminProfile(EMPTY_ADMIN)
      return
    }

    setAdminProfile({
      ...EMPTY_ADMIN,
      id: user.uid,
      fullName: user.name || 'Administrateur',
      email: user.email || '',
    })
  }, [status, user])

  // Chargement en temps réel des utilisateurs et commerçants Firebase
  useEffect(() => {
    if (status !== 'authenticated' || !user || user.role !== 'admin') {
      setUsers([])
      setMerchants([])
      return
    }

    const unsubscribe = subscribeToAdminData({
      onUsers: (firebaseUsers) => {
        setUsers(firebaseUsers)
      },

      onMerchants: (firebaseMerchants) => {
        setMerchants(firebaseMerchants)
      },

      onError: (error) => {
        console.error(
          'Erreur de récupération des données administrateur :',
          error,
        )

        showToast(
          'Impossible de charger les données Firebase. Vérifiez vos autorisations.',
        )
      },
    })

    return unsubscribe
  }, [status, user?.uid, user?.role])

  // Nombre de demandes commerçants en attente
  const pendingMerchantsCount = useMemo(
    () =>
      merchants.filter(
        (merchant) => merchant.validationStatus === 'En attente',
      ).length,
    [merchants],
  )

  // Navigation
  const navigateTo = (
    page: AdminPageId,
    params: AdminNavigateOptions = {},
  ) => {
    if (params.userId) setSelectedUserId(params.userId)
    if (params.merchantId) setSelectedMerchantId(params.merchantId)
    if (params.orderId) setSelectedOrderId(params.orderId)

    navigate(`${ADMIN_BASE_PATH}/${page}`)
    setMobileMenuOpen(false)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // Activation / désactivation locale d'un utilisateur
  // Cette action n'est pas encore persistée dans Firebase.
  const handleToggleUserStatus = (userId: string) => {
    const target = users.find((item) => item.id === userId)

    if (!target || target.role === 'Administrateur') return

    const nextStatus =
      target.status === 'Actif' ? 'Désactivé' : 'Actif'

    setUsers((previous) =>
      previous.map((item) =>
        item.id === userId
          ? { ...item, status: nextStatus }
          : item,
      ),
    )

    setActivities((previous) => [
      {
        id: `ACT-${Date.now()}`,
        type: 'user',
        text: `Compte utilisateur ${target.fullName} (${target.id}) passé au statut « ${nextStatus} ».`,
        time: 'À l’instant',
      },
      ...previous,
    ])

    showToast(
      `Statut local de ${target.fullName} : ${nextStatus}.`,
    )
  }

  // Approbation ou rejet réel d'une demande commerçant
  const handleMerchantDecision = async (
    merchantId: string,
    decision: string,
    reason = '',
  ) => {
    const target = merchants.find(
      (merchant) => merchant.id === merchantId,
    )

    if (!target) {
      showToast('Demande commerçant introuvable.')
      return
    }

    if (decision !== 'Validé' && decision !== 'Rejeté') {
      showToast('Décision non reconnue.')
      return
    }

    try {
      await decideMerchant(
        merchantId,
        decision,
        reason,
      )

      setActivities((previous) => [
        {
          id: `ACT-${Date.now()}`,
          type:
            decision === 'Validé'
              ? 'merchant_approved'
              : 'merchant_rejected',
          text:
            decision === 'Validé'
              ? `Établissement « ${target.establishmentName} » validé par l'administrateur.`
              : `Demande d'inscription de « ${target.establishmentName} » rejetée.`,
          time: 'À l’instant',
        },
        ...previous,
      ])

      showToast(
        decision === 'Validé'
          ? `Établissement « ${target.establishmentName} » approuvé dans Firebase.`
          : `Demande de « ${target.establishmentName} » rejetée dans Firebase.`,
      )

    } catch (error) {
      console.error(
        'Erreur lors de la décision commerçant :',
        error,
      )

      showToast(
        error instanceof Error
          ? error.message
          : 'Erreur lors de la validation du commerçant.',
      )
    }
  }

  return {
    currentPage,
    isAuthPage,
    isKnownPage,

    mobileMenuOpen,
    setMobileMenuOpen,

    adminProfile,
    setAdminProfile,

    users,
    merchants,
    offers,
    orders,
    activities,

    selectedUserId,
    selectedMerchantId,
    selectedOrderId,

    toast,
    showToast,

    pendingMerchantsCount,

    navigateTo,
    handleToggleUserStatus,
    handleMerchantDecision,
  }
}

export type AdminWorkspace = ReturnType<typeof useAdminWorkspace>