import { useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { STUDENT_BASE_PATH, STUDENT_PAGE_IDS, STUDENT_DEFAULT_PAGE, STUDENT_AUTH_PAGES } from '@/config/studentPages';
import { resolveSpacePage } from '@/routes/spaceRouting';
import type { StudentPageId } from '@/config/studentPages';
import type { StudentNavigateOptions } from '@/types/navigation';
import type { StudentNotification, StudentProfile } from '@/types/student';
import { localId } from '@/utils/ids';
import type { ToastKind, ToastState } from '@/types/ui';
import { useAuth } from '@/context/AuthContext';

interface Restaurant {
  id: string;
  name: string;
  address: string;
  distanceMeters: number;
  type: string;
  pickupHours: string;
  activeOffersCount: number;
  coords: { x: number; y: number };
}

interface Offer {
  id: string;
  title: string;
  description: string;
  initialPrice: number;
  reducedPrice: number;
  category: string;
  image: string;
  quantity: number;
  pickupHours: string;
  restaurantId: string;
  weightKg: number;
  featured: boolean;
  isRecent: boolean;
  isSurpriseBasket: boolean;
}

interface CartItem {
  id: string;
  title: string;
  imageUrl: string;
  quantity: number;
  initialPrice: number;
  discountedPrice: number;
}

interface StudentOrder {
  id: string;
  offerId: string;
  productTitle: string;
  productImage: string;
  restaurantId: string;
  restaurantName: string;
  restaurantAddress: string;
  quantity: number;
  initialUnitPrice: number;
  unitPrice: number;
  totalAmount: number;
  pickupHours: string;
  createdAt: string;
  paymentStatus: string;
  orderStatus: string;
  paymentMethod: string;
  qrToken: string | null;
  weightKg: number;
}

const MOCK_RESTAURANTS: Restaurant[] = [
  { id: 'r1', name: 'Cafétéria ESSECT', address: 'Bâtiment principal', distanceMeters: 50, type: 'Cafétéria', pickupHours: '12h - 15h', activeOffersCount: 2, coords: { x: 60, y: 40 } },
  { id: 'r2', name: 'Pâtisserie Le Délice', address: 'Rue de Montfleury', distanceMeters: 200, type: 'Pâtisserie', pickupHours: '16h - 19h', activeOffersCount: 1, coords: { x: 30, y: 60 } },
];

const MOCK_OFFERS: Offer[] = [
  { id: 'o1', title: 'Sandwich Poulet + Jus', description: 'Délicieux sandwich.', initialPrice: 7.500, reducedPrice: 4.000, category: 'Sandwichs & Paninis', image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?q=80&w=600&auto=format&fit=crop', quantity: 10, pickupHours: '12:00 - 14:00', restaurantId: 'r1', weightKg: 0.3, featured: true, isRecent: true, isSurpriseBasket: false },
  { id: 'o2', title: 'Assortiment de 3 Pâtisseries', description: 'Trois pâtisseries.', initialPrice: 9.000, reducedPrice: 5.500, category: 'Viennoiseries & Pâtisseries', image: 'https://images.unsplash.com/photo-1550617931-e17a7b70dce2?q=80&w=600&auto=format&fit=crop', quantity: 5, pickupHours: '16:00 - 18:00', restaurantId: 'r2', weightKg: 0.4, featured: true, isRecent: false, isSurpriseBasket: false },
  { id: 'o3', title: 'Panier Surprise', description: 'Mélange d\'invendus.', initialPrice: 15.000, reducedPrice: 6.000, category: 'Paniers Surprise', image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=600&auto=format&fit=crop', quantity: 3, pickupHours: '18:00 - 19:00', restaurantId: 'r1', weightKg: 0.8, featured: false, isRecent: true, isSurpriseBasket: true }
];

export function useStudentWorkspace() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  
  const { page: currentPage, isKnownPage } = resolveSpacePage(pathname, STUDENT_BASE_PATH, STUDENT_PAGE_IDS, STUDENT_DEFAULT_PAGE);
  const isAuthPage = STUDENT_AUTH_PAGES.includes(currentPage);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // On initialise avec Firebase
  const [studentState, setStudentState] = useState<StudentProfile>({
    id: user?.uid || '',
    fullName: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    filiere: user?.filiere || '',
    etablissement: user?.etablissement || '',
    avatar: '',
    ecoPoints: 340,
    memberSince: new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
  });

  const student: StudentProfile = {
    ...studentState,
    id: user?.uid || studentState.id,
    fullName: user?.name || studentState.fullName,
    email: user?.email || studentState.email,
    phone: user?.phone || studentState.phone,
    filiere: user?.filiere || studentState.filiere,
    etablissement: user?.etablissement || studentState.etablissement,
  };

  const [restaurants] = useState<Restaurant[]>(MOCK_RESTAURANTS);
  const [offers] = useState<Offer[]>(MOCK_OFFERS);
  const [orders, setOrders] = useState<StudentOrder[]>([]);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [draftQuantity, setDraftQuantity] = useState(1);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [exploreSearchProduct, setExploreSearchProduct] = useState('');
  const [exploreSearchRestaurant, setExploreSearchRestaurant] = useState('');
  const [exploreCategory, setExploreCategory] = useState('Tous');
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, type: ToastKind = 'success') => {
    setToast({ message, type });
    setTimeout(() => { setToast(null); }, 3800);
  };

  const selectedOffer = useMemo(() => offers.find((o) => o.id === selectedOfferId), [offers, selectedOfferId]);
  const activeOrder = useMemo(() => orders.find((ord) => ord.id === activeOrderId), [orders, activeOrderId]);
  const getRestaurant = (restId: string) => restaurants.find((r) => r.id === restId);

  const unreadNotificationsCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const activeOrdersCount = useMemo(() => orders.filter((o) => o.orderStatus.includes('Confirmée') || o.orderStatus.includes('attente')).length, [orders]);

  const navigateTo = (page: StudentPageId, options: StudentNavigateOptions = {}) => {
    if (options.offerId) { setSelectedOfferId(options.offerId); setDraftQuantity(options.quantity || 1); }
    if (options.orderId) { setActiveOrderId(options.orderId); }
    if (options.searchProduct !== undefined) setExploreSearchProduct(options.searchProduct);
    if (options.searchRestaurant !== undefined) setExploreSearchRestaurant(options.searchRestaurant);
    if (options.category !== undefined) setExploreCategory(options.category);
    navigate(`${STUDENT_BASE_PATH}/${page}`);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCartCheckout = (cartItems: CartItem[]) => {
    const newOrders = cartItems.map((item) => {
      const offer = offers.find(o => o.id === item.id);
      const rest = getRestaurant(offer?.restaurantId || 'r1');
      return {
        id: localId('CMD'), offerId: item.id, productTitle: item.title, productImage: item.imageUrl,
        restaurantId: offer?.restaurantId || 'r1', restaurantName: rest?.name || 'Commerçant',
        restaurantAddress: rest?.address || '', quantity: item.quantity, initialUnitPrice: item.initialPrice,
        unitPrice: item.discountedPrice, totalAmount: item.discountedPrice * item.quantity,
        pickupHours: offer?.pickupHours || '12:00 - 14:00', createdAt: 'À l’instant',
        paymentStatus: 'Payée', orderStatus: 'Confirmée', paymentMethod: 'En ligne',
        qrToken: `QR-${Date.now()}-${item.id}`, weightKg: (offer?.weightKg || 0.3) * item.quantity
      };
    });
    setOrders(prev => [...newOrders, ...prev]);
  };

  const handleCreatePendingOrder = (offer: Offer, qty: number) => {
    const rest = getRestaurant(offer.restaurantId);
    const newId = localId('CMD');
    const newOrder = {
      id: newId, offerId: offer.id, productTitle: offer.title, productImage: offer.image,
      restaurantId: offer.restaurantId, restaurantName: rest?.name ?? '', restaurantAddress: rest?.address ?? '',
      quantity: qty, initialUnitPrice: offer.initialPrice, unitPrice: offer.reducedPrice,
      totalAmount: Number((offer.reducedPrice * qty).toFixed(2)), pickupHours: offer.pickupHours,
      createdAt: 'À l’instant', paymentStatus: 'En attente', orderStatus: 'En attente de paiement',
      paymentMethod: 'En cours de sélection', qrToken: null, weightKg: Number(((offer.weightKg ?? 0) * qty).toFixed(2))
    };
    setOrders((prev) => [newOrder, ...prev]);
    setActiveOrderId(newId);
    navigateTo('order-summary', { orderId: newId });
  };

  return {
    currentPage, isAuthPage, isKnownPage, mobileMenuOpen, setMobileMenuOpen,
    student, setStudent: setStudentState, restaurants, offers, orders, notifications, setNotifications,
    draftQuantity, setDraftQuantity, exploreSearchProduct, exploreSearchRestaurant, exploreCategory,
    toast, showToast, selectedOffer, activeOrder, getRestaurant,
    unreadNotificationsCount, activeOrdersCount, navigateTo, handleCreatePendingOrder, handleCartCheckout
  };
}
export type StudentWorkspace = ReturnType<typeof useStudentWorkspace>;