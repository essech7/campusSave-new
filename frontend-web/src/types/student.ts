
/**
 * UI view-model types of the student space.
 */

export interface StudentProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  filiere: string;
  etablissement: string;
  avatar: string;
  ecoPoints: number;
  memberSince: string;
}

export interface Restaurant {
  id: string;
  name: string;
  type: string;
  address: string;
  distanceMeters: number;
  rating: number;
  reviewsCount: number;
  pickupHours: string;
  phone: string;
  coords: {
    x: number;
    y: number;
  };
  activeOffersCount: number;
}

export interface StudentOffer {
  id: string;
  title: string;
  description: string;
  category: string;
  restaurantId: string;
  initialPrice: number;
  reducedPrice: number;
  quantity: number;
  pickupHours: string;
  image: string;
  featured: boolean;
  isRecent: boolean;
  isSurpriseBasket: boolean;
  weightKg: number;
}

/** Un article contenu dans une commande étudiant. */
export interface StudentOrderItem {
  offerId: string;
  productTitle: string;
  productImage: string;
  quantity: number;
  initialUnitPrice: number;
  unitPrice: number;
  pickupHours: string;
  weightKg: number;
}

export interface StudentOrder {
  id: string;

  // Article principal conservé pour la compatibilité avec les anciennes pages.
  offerId: string;
  productTitle: string;
  productImage: string;

  // Tous les articles de la commande.
  items?: StudentOrderItem[];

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

export interface StudentNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  orderId: string;
}

/** Values collected by the student registration form. */
export interface StudentRegistrationForm {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}
