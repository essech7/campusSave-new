
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { doc, onSnapshot } from 'firebase/firestore'

import {
  ASSOCIATION_BASE_PATH,
  ASSOCIATION_PAGE_IDS,
  ASSOCIATION_DEFAULT_PAGE,
} from '@/config/associationPages'
import { resolveSpacePage } from '@/routes/spaceRouting'
import type { AssociationPageId } from '@/config/associationPages'
import type { ToastKind, ToastState } from '@/types/ui'
import type { StudentNavigateOptions } from '@/types/navigation'
import type { Restaurant, StudentOffer } from '@/types/student'
import { subscribeToPublicOffers } from '@/services/offerService'
import { useAuth } from '@/context/AuthContext'
import { db } from '@/config/firebase'

export function useAssociationWorkspace() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, status } = useAuth()

  const { page: currentPage, isKnownPage } = resolveSpacePage(
    pathname,
    ASSOCIATION_BASE_PATH,
    ASSOCIATION_PAGE_IDS,
    ASSOCIATION_DEFAULT_PAGE
  )

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)

  const [offers, setOffers] = useState<StudentOffer[]>([])
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])

  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const [draftQuantity, setDraftQuantity] = useState(1)

  const [association, setAssociation] = useState({
    name: '',
    university: '',
    email: '',
    avatar: null as string | null,
    ecoPoints: 0,
  })

  const showToast = (message: string, type: ToastKind = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3800)
  }

  // Chargement en temps réel du profil de l'association et de son solde.
  useEffect(() => {
    if (status === 'loading') return

    if (
      status !== 'authenticated' ||
      !user?.uid ||
      user.role !== 'association'
    ) {
      setAssociation({
        name: '',
        university: '',
        email: '',
        avatar: null,
        ecoPoints: 0,
      })
      return
    }

    // Valeurs provisoires provenant du contexte Auth.
    setAssociation({
      name: user.name || 'Association',
      university: '',
      email: user.email || '',
      avatar: null,
      ecoPoints: 0,
    })

    // Document personnel de l'utilisateur.
    const userRef = doc(db, 'users', user.uid)

    const unsubscribeUser = onSnapshot(
      userRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setAssociation((current) => ({
            ...current,
            email: user.email || '',
            ecoPoints: 0,
          }))
          return
        }

        const data = snapshot.data()

        setAssociation((current) => ({
          ...current,
          email:
            typeof data.email === 'string'
              ? data.email
              : user.email || '',
          ecoPoints:
            typeof data.soldeEcoPoints === 'number'
              ? data.soldeEcoPoints
              : 0,
        }))
      },
      (error) => {
        console.error(
          'Erreur de chargement du profil utilisateur de l’association :',
          error
        )
      }
    )

    // Document spécifique à l'association.
    const associationRef = doc(db, 'associations', user.uid)

    const unsubscribeAssociation = onSnapshot(
      associationRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setAssociation((current) => ({
            ...current,
            name: user.name || 'Association',
            university: '',
            avatar: null,
          }))
          return
        }

        const data = snapshot.data()

        setAssociation((current) => ({
          ...current,
          name:
            typeof data.nomClub === 'string' && data.nomClub.trim()
              ? data.nomClub
              : user.name || 'Association',
          university:
            typeof data.universite === 'string'
              ? data.universite
              : '',
          avatar:
            typeof data.avatar === 'string'
              ? data.avatar
              : null,
        }))
      },
      (error) => {
        console.error(
          'Erreur de chargement du profil de l’association :',
          error
        )
      }
    )

    return () => {
      unsubscribeUser()
      unsubscribeAssociation()
    }
  }, [status, user?.uid, user?.email, user?.name, user?.role])

  // Chargement des offres publiques.
  useEffect(() => {
    return subscribeToPublicOffers(
      ({ offers: loadedOffers, restaurants: loadedRestaurants }) => {
        setOffers(loadedOffers)
        setRestaurants(loadedRestaurants)
      },
      (error) => {
        console.error(
          'Erreur de chargement des offres Association :',
          error
        )
      }
    )
  }, [])

  const selectedOffer = useMemo(
    () => offers.find((offer) => offer.id === selectedOfferId),
    [offers, selectedOfferId]
  )

  const getRestaurant = (restaurantId: string) =>
    restaurants.find((restaurant) => restaurant.id === restaurantId)

  const navigateTo = (
    page: AssociationPageId,
    options: StudentNavigateOptions = {}
  ) => {
    if (options.offerId) {
      setSelectedOfferId(options.offerId)
      setDraftQuantity(options.quantity || 1)
    }

    navigate(`${ASSOCIATION_BASE_PATH}/${page}`)
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return {
    currentPage,
    isKnownPage,
    mobileMenuOpen,
    setMobileMenuOpen,
    toast,
    showToast,
    navigateTo,
    offers,
    restaurants,
    selectedOffer,
    getRestaurant,
    draftQuantity,
    setDraftQuantity,
    association,
    setAssociation,
  }
}

export type AssociationWorkspace = ReturnType<typeof useAssociationWorkspace>
