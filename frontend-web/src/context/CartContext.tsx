
/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react';

export interface CartItem {
  id: string;
  restaurantId: string;
  title: string;
  category: string;
  imageUrl: string;
  initialPrice: number;
  discountedPrice: number;
  quantity: number;
  maxQuantity: number;
}

export type IncomingOffer = Omit<CartItem, 'maxQuantity'>;

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (offer: IncomingOffer, quantity: number) => boolean;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, newQuantity: number) => void;
  clearCart: () => void;
  getCartTotal: () => number;
  getCartCount: () => number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const useCart = () => {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart doit être utilisé à l'intérieur d'un CartProvider"
    );
  }

  return context;
};

// Petit son de confirmation lors de l'ajout au panier.
const playPing = () => {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & {
        webkitAudioContext?: typeof AudioContext;
      }).webkitAudioContext;

    if (!AudioContextClass) return;

    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);

    gainNode.gain.setValueAtTime(0.08, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + 0.15
    );

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.15);

    oscillator.onended = () => {
      void audioContext.close();
    };
  } catch {
    // Le son est facultatif : son échec ne bloque pas l'ajout au panier.
  }
};

// Vérifie les données récupérées depuis localStorage.
const isValidCartItem = (item: unknown): item is CartItem => {
  if (!item || typeof item !== 'object') return false;

  const value = item as Record<string, unknown>;

  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.restaurantId === 'string' &&
    value.restaurantId.length > 0 &&
    typeof value.title === 'string' &&
    typeof value.category === 'string' &&
    typeof value.imageUrl === 'string' &&
    typeof value.initialPrice === 'number' &&
    Number.isFinite(value.initialPrice) &&
    typeof value.discountedPrice === 'number' &&
    Number.isFinite(value.discountedPrice) &&
    typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) &&
    value.quantity > 0 &&
    typeof value.maxQuantity === 'number' &&
    Number.isInteger(value.maxQuantity) &&
    value.maxQuantity > 0 &&
    value.quantity <= value.maxQuantity
  );
};

// Charge le panier sauvegardé sans faire planter l'application
// si les données sont absentes ou corrompues.
const loadCart = (): CartItem[] => {
  try {
    const saved = localStorage.getItem('campusSaveCart');

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    const validItems = parsed.filter(isValidCartItem);

    // Le panier doit toujours appartenir à un seul commerçant.
    if (
      validItems.some(
        item => item.restaurantId !== validItems[0]?.restaurantId
      )
    ) {
      return [];
    }

    return validItems;
  } catch {
    return [];
  }
};

export const CartProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [cartItems, setCartItems] = useState<CartItem[]>(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(
        'campusSaveCart',
        JSON.stringify(cartItems)
      );
    } catch {
      // Une erreur de stockage ne doit pas bloquer l'application.
    }
  }, [cartItems]);

  const addToCart = (
    offer: IncomingOffer,
    quantity: number
  ): boolean => {
    if (
      !offer.id ||
      !offer.restaurantId ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !Number.isInteger(offer.quantity) ||
      offer.quantity <= 0
    ) {
      return false;
    }

    // Une commande ne peut contenir que les offres d'un seul commerçant.
    if (
      cartItems.some(
        item => item.restaurantId !== offer.restaurantId
      )
    ) {
      return false;
    }

    const existingItem = cartItems.find(
      item => item.id === offer.id
    );

    if (existingItem) {
      setCartItems(prevItems =>
        prevItems.map(item =>
          item.id === offer.id
            ? {
                ...item,
                maxQuantity: offer.quantity,
                quantity: Math.min(
                  item.quantity + quantity,
                  offer.quantity
                ),
              }
            : item
        )
      );
    } else {
      setCartItems(prevItems => [
        ...prevItems,
        {
          ...offer,
          quantity: Math.min(quantity, offer.quantity),
          maxQuantity: offer.quantity,
        },
      ]);
    }

    playPing();
    return true;
  };

  const removeFromCart = (id: string) => {
    setCartItems(prevItems =>
      prevItems.filter(item => item.id !== id)
    );
  };

  const updateQuantity = (
    id: string,
    newQuantity: number
  ) => {
    if (!Number.isFinite(newQuantity)) return;

    setCartItems(prevItems =>
      prevItems.map(item =>
        item.id === id
          ? {
              ...item,
              quantity: Math.max(
                1,
                Math.min(
                  Math.floor(newQuantity),
                  item.maxQuantity
                )
              ),
            }
          : item
      )
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const getCartTotal = () => {
    return cartItems.reduce(
      (total, item) =>
        total + item.discountedPrice * item.quantity,
      0
    );
  };

  const getCartCount = () => {
    return cartItems.reduce(
      (count, item) => count + item.quantity,
      0
    );
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getCartTotal,
        getCartCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
