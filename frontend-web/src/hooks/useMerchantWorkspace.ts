
import { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  MERCHANT_BASE_PATH,
  MERCHANT_PAGE_IDS,
  MERCHANT_DEFAULT_PAGE,
  MERCHANT_AUTH_PAGES,
} from '@/config/merchantPages';

import { resolveSpacePage } from '@/routes/spaceRouting';
import type { MerchantPageId } from '@/config/merchantPages';
import type { MerchantNavigateOptions } from '@/types/navigation';

import type {
  MerchantEstablishment,
  MerchantNotification,
  MerchantOffer,
  MerchantOrder,
  MerchantProfile,
  OfferFormSubmission,
  QrValidationResult,
} from '@/types/merchant';

import type { ToastKind, ToastState } from '@/types/ui';

import { useAuth } from '@/context/AuthContext';

import {
  fetchMerchantOffers,
  createMerchantOffer,
  updateMerchantOffer,
  deleteMerchantOffer,
} from '@/services/merchantOfferService';

import {
  validatePickup,
  listMerchantOrders,
} from '@/services/orderService';

import type { BackendMerchantOrder } from '@/services/orderService';

// ------------------------------------------------------
// DONNÉES PAR DÉFAUT
// ------------------------------------------------------

const EMPTY_MERCHANT: MerchantProfile = {
  id: '',
  fullName: '',
  role: '',
  email: '',
  phone: '',
  personalPhone: '',
  notificationsPrefs: {
    newReservations: true,
    paidOrders: true,
    lowStock: true,
  },
};

const EMPTY_ESTABLISHMENT: MerchantEstablishment = {
  name: '',
  type: '',
  address: '',
  phone: '',
  email: '',
  description: '',
  openingHours: '',
  logo: '',
  coverImage: '',
  adminValidated: false,
  validatedDate: '',
};

// ------------------------------------------------------
// CONVERSION DES STATUTS FIREBASE
// ------------------------------------------------------

function convertirStatutCommande(statut: string): string {
  switch (statut) {
    case 'en_attente':
      return 'En attente';

    case 'payee':
      return 'Payée / À récupérer';

    case 'retiree':
      return 'Récupérée';

    case 'annulee':
      return 'Annulée';

    default:
      return statut;
  }
}

function convertirStatutPaiement(statut: string | null): string {
  switch (statut) {
    case 'reussi':
      return 'Payée';

    case 'initie':
      return 'En attente';

    case 'echoue':
    case 'anomalie':
    case 'a_rembourser':
      return 'Échoué / Non payé';

    default:
      return 'Échoué / Non payé';
  }
}

// ------------------------------------------------------
// CONVERSION DATE
// ------------------------------------------------------

function formaterDate(date: string | null): string {
  if (!date) return '';

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }

  return parsedDate.toLocaleString('fr-FR');
}

// ------------------------------------------------------
// CONVERSION COMMANDE FIREBASE -> COMMANDE FRONTEND
// ------------------------------------------------------

function convertirCommandeCommercant(
  commande: BackendMerchantOrder,
): MerchantOrder {
  const lignes = Array.isArray(commande.lignes)
    ? commande.lignes
    : [];

  // Convertir chaque ligne Firebase en article frontend.
  const items = lignes.map((ligne) => ({
    offerId: ligne.offreId || '',
    productName: ligne.titre || 'Offre indisponible',
    productPhoto: ligne.photo || '',
    unitPrice: Number(ligne.prixUnitaire) || 0,
    quantity: Number(ligne.quantiteDemandee) || 0,
    pickupTime: ligne.horaireRecuperation || '',
  }));

  const premiereLigne = items[0];

  // Quantité totale de tous les articles de la commande.
  const quantiteTotale = items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  // Regrouper les noms pour les anciens composants
  // qui utilisent encore productName.
  const nomsProduits = items
    .map((item) => item.productName)
    .filter(Boolean);

  const horaireRecuperation =
    premiereLigne?.pickupTime || '';

  return {
    id: commande.id,
    qrToken: commande.qrToken || '',

    studentName: commande.studentName || 'Étudiant',
    studentEmail: commande.studentEmail || '',
    studentPhone: commande.studentPhone || '',

    offerId: premiereLigne?.offerId || '',

    // Compatibilité avec les composants existants.
    productName: nomsProduits.length
      ? nomsProduits.join(' + ')
      : 'Commande sans produit',

    productPhoto: premiereLigne?.productPhoto || '',

    unitPrice: premiereLigne?.unitPrice || 0,

    quantity: quantiteTotale,

    totalAmount: Number(commande.total) || 0,

    // Nouveau : détails complets de chaque article.
    items,

    paymentStatus: convertirStatutPaiement(
      commande.statutPaiement,
    ),

    paymentMethod: commande.modePaiement || '',

    orderStatus: convertirStatutCommande(
      commande.statut,
    ),

    reservationDate: formaterDate(
      commande.dateCommande,
    ),

    pickupTime: horaireRecuperation,

    // La date réelle du retrait sera renseignée
    // lorsque le backend la renverra.
    collectedAt: null,
  };
}

// ------------------------------------------------------
// HOOK PRINCIPAL
// ------------------------------------------------------

export function useMerchantWorkspace() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const { page: currentPage, isKnownPage } = resolveSpacePage(
    pathname,
    MERCHANT_BASE_PATH,
    MERCHANT_PAGE_IDS,
    MERCHANT_DEFAULT_PAGE,
  );

  const isAuthPage = MERCHANT_AUTH_PAGES.includes(currentPage);

  const { status: authStatus, user: authUser } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [merchant, setMerchant] =
    useState<MerchantProfile>(EMPTY_MERCHANT);

  const [establishment, setEstablishment] =
    useState<MerchantEstablishment>(EMPTY_ESTABLISHMENT);

  const [offers, setOffers] = useState<MerchantOffer[]>([]);

  const [orders, setOrders] = useState<MerchantOrder[]>([]);

  const [notifications, setNotifications] =
    useState<MerchantNotification[]>([]);

  const [editingOfferId, setEditingOfferId] =
    useState<string | null>(null);

  const [selectedOrderId, setSelectedOrderId] =
    useState<string | null>(null);

  const [prefillQrCode, setPrefillQrCode] = useState('');

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (
    message: string,
    type: ToastKind = 'success',
  ) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  };

  // ----------------------------------------------------
  // CHARGEMENT DES OFFRES DU COMMERÇANT
  // ----------------------------------------------------

  useEffect(() => {
    let active = true;

    if (
      authStatus !== 'authenticated' ||
      authUser?.role !== 'merchant'
    ) {
      setOffers([]);

      return () => {
        active = false;
      };
    }

    fetchMerchantOffers()
      .then((data) => {
        if (active) {
          setOffers(data);
        }
      })
      .catch((error) => {
        console.error(
          'Erreur lors du chargement des offres :',
          error,
        );

        if (active) {
          showToast(
            'Impossible de charger les offres.',
            'info',
          );
        }
      });

    return () => {
      active = false;
    };
  }, [authStatus, authUser]);

  // ----------------------------------------------------
  // CHARGEMENT DES COMMANDES DEPUIS FIREBASE
  // ----------------------------------------------------

  useEffect(() => {
    let active = true;

    if (
      authStatus !== 'authenticated' ||
      authUser?.role !== 'merchant'
    ) {
      setOrders([]);

      return () => {
        active = false;
      };
    }

    const chargerCommandes = async () => {
      try {
        const commandesFirebase = await listMerchantOrders(100);

        if (!active) return;

        const commandesConverties = commandesFirebase.map(
          convertirCommandeCommercant,
        );

        setOrders(commandesConverties);
      } catch (error) {
        console.error(
          'Erreur lors du chargement des commandes commerçant :',
          error,
        );

        if (active) {
          showToast(
            'Impossible de charger les commandes.',
            'info',
          );
        }
      }
    };

    chargerCommandes();

    return () => {
      active = false;
    };
  }, [authStatus, authUser]);

  // ----------------------------------------------------
  // COMPTEURS DYNAMIQUES
  // ----------------------------------------------------

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const pendingPickupCount = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.orderStatus === 'Payée / À récupérer' ||
          order.orderStatus === 'En attente',
      ).length,
    [orders],
  );

  // ----------------------------------------------------
  // NAVIGATION
  // ----------------------------------------------------

  const navigateTo = (
    page: MerchantPageId,
    params: MerchantNavigateOptions = {},
  ) => {
    if (params.offerId) {
      setEditingOfferId(params.offerId);
    }

    if (params.orderId) {
      setSelectedOrderId(params.orderId);
    }

    if (params.qrCode !== undefined) {
      setPrefillQrCode(params.qrCode);
    }

    navigate(`${MERCHANT_BASE_PATH}/${page}`);
    setMobileMenuOpen(false);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  // ----------------------------------------------------
  // CRÉATION D'UNE OFFRE
  // ----------------------------------------------------

  const handleAddOffer = async (
    newOfferData: OfferFormSubmission,
  ) => {
    try {
      await createMerchantOffer(newOfferData);

      const updatedOffers = await fetchMerchantOffers();
      setOffers(updatedOffers);

      showToast(
        `Offre « ${newOfferData.name} » publiée avec succès !`,
      );

      navigateTo('offers');
    } catch (error) {
      console.error('Erreur création offre :', error);

      showToast(
        error instanceof Error
          ? error.message
          : 'Impossible de publier cette offre.',
        'info',
      );
    }
  };

  // ----------------------------------------------------
  // MODIFICATION D'UNE OFFRE
  // ----------------------------------------------------

  const handleUpdateOffer = async (
    updatedOffer: OfferFormSubmission,
  ) => {
    try {
      await updateMerchantOffer(updatedOffer);

      const updatedOffers = await fetchMerchantOffers();
      setOffers(updatedOffers);

      showToast(
        'Les modifications ont été enregistrées.',
      );

      navigateTo('offers');
    } catch (error) {
      console.error('Erreur modification offre :', error);

      showToast(
        error instanceof Error
          ? error.message
          : 'Impossible de modifier cette offre.',
        'info',
      );
    }
  };

  // ----------------------------------------------------
  // SUPPRESSION D'UNE OFFRE
  // ----------------------------------------------------

  const handleDeleteOffer = async (offerId: string) => {
    try {
      const target = offers.find(
        (offer) => offer.id === offerId,
      );

      await deleteMerchantOffer(offerId);

      const updatedOffers = await fetchMerchantOffers();
      setOffers(updatedOffers);

      showToast(
        `L'offre « ${target?.name || offerId} » a été supprimée.`,
        'info',
      );
    } catch (error) {
      console.error('Erreur suppression offre :', error);

      showToast(
        error instanceof Error
          ? error.message
          : 'Impossible de supprimer cette offre.',
        'info',
      );
    }
  };

  // ----------------------------------------------------
  // VALIDATION DU QR CODE ET ACTUALISATION DES COMMANDES
  // ----------------------------------------------------

  const handleValidateQrCode = async (
    rawInput: string,
  ): Promise<QrValidationResult> => {
    const code = rawInput.trim();

    if (!code) {
      return {
        status: 'invalid',
        title: 'Code vide ou illisible',
        message:
          "Veuillez scanner le QR Code présenté par l'étudiant ou saisir son jeton.",
      };
    }

    try {
      // Validation réelle côté backend.
      await validatePickup(code);

      // Recharger les commandes depuis Firebase après le retrait.
      const commandesFirebase = await listMerchantOrders(100);

      const commandesActualisees = commandesFirebase.map(
        convertirCommandeCommercant,
      );

      setOrders(commandesActualisees);

      const updatedOrder = commandesActualisees.find(
        (order) => order.qrToken === code,
      );

      if (updatedOrder) {
        setNotifications((previousNotifications) => [
          {
            id: `NOTIF-${Date.now()}`,
            type: 'update',
            title: `Retrait validé par QR Code (${updatedOrder.id})`,
            message: `Commande de ${updatedOrder.studentName} marquée comme récupérée.`,
            timestamp: 'À l’instant',
            read: false,
            targetPage: 'order-details',
            targetId: updatedOrder.id,
          },
          ...previousNotifications,
        ]);
      }

      showToast('Retrait confirmé par Firebase !');

      return {
        status: 'success',
        title: 'QR Code valide — Retrait confirmé !',
        message:
          'Le serveur a confirmé le retrait. Les commandes ont été actualisées.',
        ...(updatedOrder ? { order: updatedOrder } : {}),
      };
    } catch (error) {
      console.error(
        'Erreur lors de la validation du QR Code :',
        error,
      );

      const errorCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? String(error.code)
          : '';

      const errorMessage =
        error instanceof Error
          ? error.message
          : '';

      const normalizedMessage = errorMessage.toLowerCase();

      if (
        errorCode.includes('not-found') ||
        normalizedMessage.includes('qr invalide')
      ) {
        return {
          status: 'invalid',
          title: 'QR Code invalide ou introuvable',
          message:
            'Ce QR Code ne correspond à aucune réservation valide.',
        };
      }

      if (
        normalizedMessage.includes('déjà utilisé') ||
        normalizedMessage.includes('deja utilise')
      ) {
        return {
          status: 'already_collected',
          title: 'QR Code déjà utilisé',
          message:
            'Ce QR Code a déjà été validé. Une deuxième remise est refusée.',
        };
      }

      if (errorCode.includes('failed-precondition')) {
        return {
          status: 'unpaid',
          title: 'Commande non payable ou déjà retirée',
          message:
            'Le serveur a refusé le retrait : vérifiez le paiement et le statut de la commande.',
        };
      }

      if (
        errorCode.includes('permission-denied') ||
        errorCode.includes('unauthenticated')
      ) {
        return {
          status: 'invalid',
          title: 'Validation non autorisée',
          message:
            'Vous n’êtes pas autorisé à valider cette commande. Vérifiez votre compte commerçant.',
        };
      }

      showToast(
        'Impossible de contacter le serveur pour valider ce QR Code.',
        'info',
      );

      return {
        status: 'invalid',
        title: 'Erreur de validation',
        message:
          'La validation du retrait a échoué. Vérifiez votre connexion puis réessayez.',
      };
    }
  };

  // ----------------------------------------------------
  // RETOUR DU WORKSPACE
  // ----------------------------------------------------

  return {
    currentPage,
    isAuthPage,
    isKnownPage,

    mobileMenuOpen,
    setMobileMenuOpen,

    merchant,
    setMerchant,

    establishment,
    setEstablishment,

    offers,
    orders,

    notifications,
    setNotifications,

    editingOfferId,
    setEditingOfferId,

    selectedOrderId,
    prefillQrCode,

    toast,
    showToast,

    unreadNotificationsCount,
    pendingPickupCount,

    navigateTo,

    handleAddOffer,
    handleUpdateOffer,
    handleDeleteOffer,

    handleValidateQrCode,
  };
}

export type MerchantWorkspace =
  ReturnType<typeof useMerchantWorkspace>;
