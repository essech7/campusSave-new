
import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { Button } from '@/components/Button';
import { CreditCard, AlertCircle, ShoppingCart } from 'lucide-react';
import type { StudentPageId } from '@/config/studentPages';
import { createOrder } from '@/services/orderService';
import { paymentService } from '@/services/paymentService';

interface CheckoutPageProps {
  onNavigate: (page: StudentPageId) => void;
  onPaymentSimulated?: (orderId: string) => Promise<void>;
}

const CheckoutPage = ({
  onNavigate,
  onPaymentSimulated,
}: CheckoutPageProps) => {
  const { cartItems, getCartTotal } = useCart();

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);

  const total = getCartTotal();
  const isCartEmpty = cartItems.length === 0;

  const handlePayment = async () => {
    if (isProcessing) return;

    if (isCartEmpty) {
      setError('Votre panier est vide. Ajoutez des offres avant de continuer.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      let orderId = createdOrderId;

      // Étape 1 : créer la commande sur Firebase si nécessaire.
      if (!orderId) {
        const order = await createOrder(
          cartItems.map((item) => ({
            offreId: item.id,
            quantite: item.quantity,
          }))
        );

        orderId = order.commandeId;
        setCreatedOrderId(orderId);
      }

      // Étape 2 : lancer le paiement.
      const paymentResult = await paymentService.startPayment(
        orderId,
        'konnect'
      );

      // Étape 3 : gérer le résultat du paiement.
      if (paymentResult.mode === 'simulation') {
        if (onPaymentSimulated) {
          await onPaymentSimulated(orderId);
        } else {
          onNavigate('orders');
        }
        return;
      }

      // Paiement réel : redirection vers Konnect.
      window.location.assign(paymentResult.paymentUrl);
    } catch (err) {
      console.error('Erreur lors du paiement :', err);

      const message =
        err instanceof Error
          ? err.message
          : 'Une erreur inattendue est survenue.';

      setError(`Impossible de lancer le paiement : ${message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-extrabold text-stone-800 mb-8 text-center">
        Paiement
      </h1>

      <div className="bg-white p-8 rounded-3xl border border-[#E9C98B] shadow-sm">
        <div className="flex items-center justify-between border-b border-stone-100 pb-6 mb-6">
          <div>
            <p className="text-sm text-stone-500">
              Total à payer
            </p>

            <p className="text-3xl font-extrabold text-[#A84F32]">
              {total.toFixed(3)} DT
            </p>
          </div>

          <CreditCard className="w-10 h-10 text-stone-300" />
        </div>

        {isCartEmpty ? (
          <div className="text-center py-6">
            <ShoppingCart className="w-12 h-12 text-stone-300 mx-auto mb-3" />

            <p className="text-stone-600 mb-5">
              Votre panier est vide.
            </p>

            <Button
              variant="secondary"
              onClick={() => onNavigate('cart')}
            >
              Retour au panier
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-4 mb-8">
              <div className="p-4 border border-[#D98245] rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-700">
                    Carte bancaire (Konnect)
                  </span>

                  <p className="text-xs text-stone-500 mt-1">
                    Paiement sécurisé en ligne
                  </p>
                </div>

                <div className="w-4 h-4 rounded-full border-2 border-[#D98245] bg-[#D98245]" />
              </div>

              <div className="p-4 border border-stone-200 rounded-xl flex items-center justify-between opacity-50">
                <span className="font-bold text-stone-500">
                  Paiement à la livraison
                </span>

                <div className="w-4 h-4 rounded-full border-2 border-stone-300" />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />

                <p className="text-sm">
                  {error}
                </p>
              </div>
            )}

            <Button
              onClick={handlePayment}
              disabled={isProcessing || total <= 0}
              className={`w-full py-4 text-lg ${
                isProcessing ? 'bg-stone-400' : ''
              }`}
            >
              {isProcessing
                ? 'Traitement en cours...'
                : 'Payer maintenant'}
            </Button>

            <p className="text-xs text-center text-stone-400 mt-4">
              Votre commande sera considérée comme payée uniquement
              après confirmation du paiement par notre serveur.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default CheckoutPage;
