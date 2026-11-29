
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { doc, onSnapshot, Timestamp } from 'firebase/firestore'

import {
  STUDENT_BASE_PATH,
  STUDENT_PAGE_IDS,
  STUDENT_DEFAULT_PAGE,
  STUDENT_AUTH_PAGES,
} from '@/config/studentPages'

import { resolveSpacePage } from '@/routes/spaceRouting'
import type { StudentPageId } from '@/config/studentPages'
import type { StudentNavigateOptions } from '@/types/navigation'

import type {
  Restaurant,
  StudentNotification,
  StudentOffer,
  StudentOrder,
  StudentOrderItem,
  StudentProfile,
} from '@/types/student'

import { useAuth } from '@/context/AuthContext'
import { createOrder, listMyOrders } from '@/services/orderService'
import { errorMessage } from '@/services/errors'
import type { ToastKind, ToastState } from '@/types/ui'
import { subscribeToPublicOffers } from '@/services/offerService'
import { db } from '@/config/firebase'

const EMPTY_STUDENT: StudentProfile = {
  id: '',
  fullName: '',
  email: '',
  phone: '',
  filiere: '',
  etablissement: '',
  avatar: '',
  ecoPoints: 0,
  memberSince: '',
}

export function useStudentWorkspace() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, status } = useAuth()

  const { page: currentPage, isKnownPage } = resolveSpacePage(
    pathname,
    STUDENT_BASE_PATH,
    STUDENT_PAGE_IDS,
    STUDENT_DEFAULT_PAGE
  )

  const isAuthPage = STUDENT_AUTH_PAGES.includes(currentPage)

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [student, setStudent] = useState<StudentProfile>(EMPTY_STUDENT)

  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [offers, setOffers] = useState<StudentOffer[]>([])

  const [orders, setOrders] = useState<StudentOrder[]>([])
  const [isCreatingOrder, setIsCreatingOrder] = useState(false)
  const creatingOrderRef = useRef(false)

  const [notifications, setNotifications] = useState<StudentNotification[]>([])

  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const [draftQuantity, setDraftQuantity] = useState(1)
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null)

  const [exploreSearchProduct, setExploreSearchProduct] = useState('')
  const [exploreSearchRestaurant, setExploreSearchRestaurant] = useState('')
  const [exploreCategory, setExploreCategory] = useState('Tous')

  const [toast, setToast] = useState<ToastState | null>(null)

  const showToast = (message: string, type: ToastKind = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3800)
  }

  // Chargement des offres et commerces publics.
  useEffect(() => {
    return subscribeToPublicOffers(
      ({ offers: loadedOffers, restaurants: loadedRestaurants }) => {
        setOffers(loadedOffers)
        setRestaurants(loadedRestaurants)
      },
      (error) => {
        console.error('Erreur de chargement des offres étudiant :', error)
      }
    )
  }, [])

  // Chargement en temps réel du profil étudiant depuis Firestore.
  useEffect(() => {
    if (status === 'loading') return

    if (status !== 'authenticated' || !user?.uid) {
      setStudent(EMPTY_STUDENT)
      return
    }

    const userRef = doc(db, 'users', user.uid)

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setStudent(EMPTY_STUDENT)
          return
        }

        const data = snapshot.data()
        const dateCreation = data.dateCreation

        let memberSince = ''

        if (dateCreation instanceof Timestamp) {
          memberSince = dateCreation.toDate().toLocaleDateString('fr-FR')
        } else if (typeof dateCreation === 'string') {
          memberSince = dateCreation
        }

        setStudent({
          id: user.uid,
          fullName: data.nom || data.name || user.name || '',
          email: data.email || user.email || '',
          phone: data.telephone || data.phone || '',
          filiere: data.filiere || '',
          etablissement: data.etablissement || '',
          avatar: data.avatar || data.photoURL || '',
          ecoPoints:
            typeof data.soldeEcoPoints === 'number'
              ? data.soldeEcoPoints
              : 0,
          memberSince,
        })
      },
      (error) => {
        console.error('Erreur de chargement du profil étudiant :', error)
        showToast('Impossible de charger votre profil étudiant.', 'error')
      }
    )

    return unsubscribe
  }, [status, user?.uid, user?.email, user?.name])

  // Chargement de l'historique personnel depuis Firebase.
  useEffect(() => {
    let cancelled = false

    if (status === 'loading') return

    if (status !== 'authenticated' || !user?.uid) {
      setOrders([])
      setActiveOrderId(null)
      return
    }

    const loadOrders = async () => {
      try {
        const backendOrders = await listMyOrders(100)

        if (cancelled) return

        const statusMap: Record<
          string,
          { orderStatus: string; paymentStatus: string }
        > = {
          en_attente: {
            orderStatus: 'En attente de paiement',
            paymentStatus: 'En attente',
          },
          payee: {
            orderStatus: 'Confirmée',
            paymentStatus: 'Payée',
          },
          retiree: {
            orderStatus: 'Récupérée',
            paymentStatus: 'Payée',
          },
          annulee: {
            orderStatus: 'Annulée',
            paymentStatus: 'Annulée',
          },
        }

        const mappedOrders: StudentOrder[] = backendOrders.map((order) => {
          const firstLine = order.lignes[0]

          const mappedStatus = statusMap[order.statut] ?? {
            orderStatus: order.statut,
            paymentStatus: 'Inconnu',
          }

          // Conversion de toutes les lignes de la commande.
          const items: StudentOrderItem[] = order.lignes.map((line) => ({
            offerId: line.offreId,
            productTitle: line.titre || 'Offre indisponible',
            productImage: line.photo ?? '',
            quantity: line.quantiteDemandee,
            initialUnitPrice: line.prixInitial ?? line.prixUnitaire,
            unitPrice: line.prixUnitaire,
            pickupHours: line.horaireRecuperation || 'À confirmer',
            weightKg: 0,
          }))

          return {
            id: order.id,

            // Compatibilité avec les anciennes pages.
            offerId: firstLine?.offreId ?? '',
            productTitle: firstLine
              ? firstLine.titre || 'Offre indisponible'
              : 'Commande sans article',
            productImage: firstLine?.photo ?? '',

            // Liste complète des articles.
            items,

            restaurantId: order.commercantId,
            restaurantName: order.nomCommerce || 'Commerce',
            restaurantAddress: order.adresseCommerce || '',

            quantity: items.reduce(
              (total, item) => total + item.quantity,
              0
            ),

            initialUnitPrice:
              firstLine?.prixInitial ?? firstLine?.prixUnitaire ?? 0,
            unitPrice: firstLine?.prixUnitaire ?? 0,
            totalAmount: order.total,

            pickupHours: firstLine?.horaireRecuperation || 'À confirmer',

            createdAt: order.dateCommande
              ? new Date(order.dateCommande).toLocaleString('fr-FR')
              : 'Date inconnue',

            paymentStatus: mappedStatus.paymentStatus,
            orderStatus: mappedStatus.orderStatus,
            paymentMethod: 'À confirmer',
            qrToken: order.qrToken,
            weightKg: 0,
          }
        })

        setOrders(mappedOrders)
      } catch (error) {
        if (!cancelled) {
          console.error('Erreur de chargement de l’historique :', error)
          showToast(
            "Impossible de charger l'historique des commandes.",
            'error'
          )
        }
      }
    }

    void loadOrders()

    return () => {
      cancelled = true
    }
  }, [status, user?.uid])

  const selectedOffer = useMemo(
    () => offers.find((offer) => offer.id === selectedOfferId),
    [offers, selectedOfferId]
  )

  const activeOrder = useMemo(
    () => orders.find((order) => order.id === activeOrderId),
    [orders, activeOrderId]
  )

  // Recherche du commerce, y compris pour une commande historique.
  const getRestaurant = (restaurantId: string) => {
    const existingRestaurant = restaurants.find(
      (restaurant) => restaurant.id === restaurantId
    )

    if (existingRestaurant) return existingRestaurant

    const historicalOrder = orders.find(
      (order) => order.restaurantId === restaurantId
    )

    if (!historicalOrder) return undefined

    return {
      id: historicalOrder.restaurantId,
      name: historicalOrder.restaurantName,
      type: 'Commerce',
      address: historicalOrder.restaurantAddress,
      distanceMeters: 0,
      rating: 0,
      reviewsCount: 0,
      pickupHours: historicalOrder.pickupHours,
      phone: '',
      coords: { x: 0, y: 0 },
      activeOffersCount: 0,
    }
  }

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((notification) => !notification.read).length,
    [notifications]
  )

  const activeOrdersCount = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.orderStatus.includes('Confirmée') ||
          order.orderStatus.includes('attente')
      ).length,
    [orders]
  )

  const navigateTo = (
    page: StudentPageId,
    options: StudentNavigateOptions = {}
  ) => {
    if (options.offerId) {
      setSelectedOfferId(options.offerId)
      setDraftQuantity(options.quantity || 1)
    }

    if (options.orderId) {
      setActiveOrderId(options.orderId)
    }

    if (options.searchProduct !== undefined) {
      setExploreSearchProduct(options.searchProduct)
    }

    if (options.searchRestaurant !== undefined) {
      setExploreSearchRestaurant(options.searchRestaurant)
    }

    if (options.category !== undefined) {
      setExploreCategory(options.category)
    }

    navigate(`${STUDENT_BASE_PATH}/${page}`)
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Création réelle d'une réservation dans Firebase.
  const handleCreatePendingOrder = async (
    offer: StudentOffer,
    qty: number
  ) => {
    if (creatingOrderRef.current) return

    const restaurant = getRestaurant(offer.restaurantId)

    if (!restaurant) {
      showToast(
        'Impossible de retrouver le commerçant de cette offre.',
        'error'
      )
      return
    }

    if (!Number.isInteger(qty) || qty < 1 || qty > offer.quantity) {
      showToast('La quantité demandée est invalide ou indisponible.', 'error')
      return
    }

    creatingOrderRef.current = true
    setIsCreatingOrder(true)

    try {
      const result = await createOrder([
        {
          offreId: offer.id,
          quantite: qty,
        },
      ])

      const newId = result.commandeId

      const item: StudentOrderItem = {
        offerId: offer.id,
        productTitle: offer.title,
        productImage: offer.image,
        quantity: qty,
        initialUnitPrice: offer.initialPrice,
        unitPrice: offer.reducedPrice,
        pickupHours: offer.pickupHours,
        weightKg: Number(((offer.weightKg ?? 0) * qty).toFixed(2)),
      }

      const newOrder: StudentOrder = {
        id: newId,
        offerId: offer.id,
        productTitle: offer.title,
        productImage: offer.image,
        items: [item],
        restaurantId: offer.restaurantId,
        restaurantName: restaurant.name,
        restaurantAddress: restaurant.address,
        quantity: qty,
        initialUnitPrice: offer.initialPrice,
        unitPrice: offer.reducedPrice,
        totalAmount: result.total,
        pickupHours: offer.pickupHours,
        createdAt: 'À l’instant',
        paymentStatus: 'En attente',
        orderStatus: 'En attente de paiement',
        paymentMethod: 'En cours de sélection',
        qrToken: null,
        weightKg: item.weightKg,
      }

      setOrders((previous) => [newOrder, ...previous])
      setActiveOrderId(newId)

      setNotifications((previous) => [
        {
          id: `notif-${Date.now()}`,
          type: 'reservation',
          title: `Réservation créée (${newId})`,
          message: `Vous avez réservé ${qty}x « ${offer.title} » chez ${restaurant.name}. Finalisez le paiement pour générer votre QR Code.`,
          timestamp: 'À l’instant',
          read: false,
          orderId: newId,
        },
        ...previous,
      ])

      showToast('Votre réservation a bien été créée.', 'success')
      navigateTo('order-summary', { orderId: newId })
    } catch (error) {
      console.error('Erreur lors de la création de la réservation :', error)
      showToast(errorMessage(error), 'error')
    } finally {
      creatingOrderRef.current = false
      setIsCreatingOrder(false)
    }
  }

  return {
    currentPage,
    isAuthPage,
    isKnownPage,
    mobileMenuOpen,
    setMobileMenuOpen,
    student,
    setStudent,
    restaurants,
    offers,
    orders,
    notifications,
    setNotifications,
    draftQuantity,
    setDraftQuantity,
    exploreSearchProduct,
    exploreSearchRestaurant,
    exploreCategory,
    toast,
    showToast,
    selectedOffer,
    activeOrder,
    getRestaurant,
    unreadNotificationsCount,
    activeOrdersCount,
    navigateTo,
    handleCreatePendingOrder,
    isCreatingOrder,
  }
}

export type StudentWorkspace = ReturnType<typeof useStudentWorkspace>
