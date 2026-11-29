
import { useState, useMemo } from 'react'
import {
  CreditCard,
  QrCode,
  ShoppingBag,
  Package,
} from 'lucide-react'

import { SafeImage } from '@/components/common/SafeImage'
import { OrderStatusBadge } from '@/components/student/OrderStatusBadge'
import { formatPrice } from '@/utils/format'
import type { StudentNavigateOptions } from '@/types/navigation'
import type { StudentOrder } from '@/types/student'
import { EmptyState } from '@/components/common/EmptyState'

interface MyOrdersPageProps {
  orders: StudentOrder[]
  onNavigate: (
    page:
      | 'register'
      | 'login'
      | 'home'
      | 'explore'
      | 'offer-details'
      | 'reservation'
      | 'order-summary'
      | 'payment'
      | 'confirmation-qr'
      | 'orders'
      | 'order-details'
      | 'profile'
      | 'notifications'
      | 'statistics',
    options?: StudentNavigateOptions
  ) => void
}

export function MyOrdersPage({
  orders,
  onNavigate,
}: MyOrdersPageProps) {
  const [filterTab, setFilterTab] = useState('all')

  const tabs = [
    {
      id: 'all',
      label: 'Toutes',
      count: orders.length,
    },
    {
      id: 'confirmed',
      label: 'En cours / Payées',
      count: orders.filter((order) =>
        order.orderStatus.includes('Confirmée')
      ).length,
    },
    {
      id: 'pending',
      label: 'En attente',
      count: orders.filter((order) =>
        order.orderStatus.includes('attente')
      ).length,
    },
    {
      id: 'collected',
      label: 'Récupérées',
      count: orders.filter((order) =>
        order.orderStatus.includes('Récupérée')
      ).length,
    },
    {
      id: 'cancelled',
      label: 'Annulées / Échouées',
      count: orders.filter(
        (order) =>
          order.orderStatus.includes('Annulée') ||
          order.paymentStatus === 'Échouée'
      ).length,
    },
  ]

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (filterTab === 'confirmed') {
        return order.orderStatus.includes('Confirmée')
      }

      if (filterTab === 'pending') {
        return order.orderStatus.includes('attente')
      }

      if (filterTab === 'collected') {
        return order.orderStatus.includes('Récupérée')
      }

      if (filterTab === 'cancelled') {
        return (
          order.orderStatus.includes('Annulée') ||
          order.paymentStatus === 'Échouée'
        )
      }

      return true
    })
  }, [orders, filterTab])

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900">
            Mes commandes
          </h1>

          <p className="text-sm text-stone-500 mt-1">
            Suivez vos réservations, accédez à vos QR Codes de retrait
            et consultez votre historique.
          </p>
        </div>

        <button
          onClick={() => onNavigate('explore')}
          className="px-5 py-2.5 rounded-xl bg-[#A84F32] hover:bg-[#8E4128] text-white text-xs font-bold shadow-xs transition-colors"
        >
          + Nouvelle réservation
        </button>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = filterTab === tab.id

          return (
            <button
              key={tab.id}
              onClick={() => setFilterTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                active
                  ? 'bg-[#A84F32] text-white shadow-xs'
                  : 'bg-white text-stone-700 border border-[#E9C98B]/60 hover:bg-[#F8F1E7]'
              }`}
            >
              <span>{tab.label}</span>

              <span
                className={`px-2 py-0.5 rounded-full text-[11px] ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F8F1E7] text-stone-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Historique vide */}
      {orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Vous n’avez pas encore de réservation."
          description="Dès que vous réserverez une offre, vous la retrouverez ici avec son statut et son QR Code de retrait."
          action={{
            label: 'Explorer les offres',
            onClick: () => onNavigate('explore'),
          }}
        />
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-[#E9C98B]/60 text-center">
          <Package className="w-10 h-10 mx-auto text-stone-300 mb-3" />

          <p className="font-bold text-stone-800">
            Aucune commande dans cette catégorie.
          </p>

          <button
            onClick={() => setFilterTab('all')}
            className="mt-3 text-xs font-bold text-[#A84F32] hover:underline"
          >
            Afficher toutes mes commandes
          </button>
        </div>
      ) : (
        /* Liste des commandes */
        <div className="space-y-5">
          {filteredOrders.map((order) => {
            const hasQr =
              order.paymentStatus === 'Payée' &&
              Boolean(order.qrToken?.trim())

            const isPending =
              order.orderStatus.includes('attente')

            // Compatibilité avec les anciennes commandes
            // qui ne possèdent pas encore le tableau items.
            const items =
              order.items && order.items.length > 0
                ? order.items
                : [
                    {
                      offerId: order.offerId,
                      productTitle: order.productTitle,
                      productImage: order.productImage,
                      quantity: order.quantity,
                      initialUnitPrice: order.initialUnitPrice,
                      unitPrice: order.unitPrice,
                      pickupHours: order.pickupHours,
                      weightKg: order.weightKg,
                    },
                  ]

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-[#E9C98B]/60 shadow-2xs overflow-hidden"
              >
                {/* Informations générales */}
                <div className="p-5 border-b border-stone-100">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-stone-900 bg-[#F8F1E7] px-2.5 py-1 rounded-md">
                        Commande #{order.id}
                      </span>

                      <OrderStatusBadge status={order.orderStatus} />
                    </div>

                    <span className="text-[11px] text-stone-400">
                      {order.createdAt}
                    </span>
                  </div>

                  <div className="mt-3">
                    <p className="text-sm font-extrabold text-[#D98245]">
                      {order.restaurantName}
                    </p>

                    {order.restaurantAddress && (
                      <p className="text-xs text-stone-500 mt-1">
                        {order.restaurantAddress}
                      </p>
                    )}
                  </div>
                </div>

                {/* Tous les articles */}
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-stone-800">
                      Articles de la commande
                    </h3>

                    <span className="text-[11px] text-stone-500">
                      {items.length}{' '}
                      {items.length > 1 ? 'articles' : 'article'}
                    </span>
                  </div>

                  {items.map((item, index) => (
                    <div
                      key={`${item.offerId}-${index}`}
                      className="flex items-center gap-3 sm:gap-4"
                    >
                      <SafeImage
                        src={item.productImage}
                        alt={item.productTitle}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 bg-[#F8F1E7]"
                      />

                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-bold text-stone-900">
                          {item.productTitle}
                        </h4>

                        <p className="text-xs text-stone-500 mt-1">
                          Quantité :{' '}
                          <strong className="text-stone-700">
                            {item.quantity}
                          </strong>
                        </p>

                        <p className="text-xs text-stone-500 mt-1">
                          Prix unitaire :{' '}
                          <strong className="text-stone-700">
                            {formatPrice(item.unitPrice)}
                          </strong>
                        </p>

                        {item.pickupHours &&
                          item.pickupHours !== 'À confirmer' && (
                            <p className="text-[11px] text-stone-400 mt-1">
                              Retrait : {item.pickupHours}
                            </p>
                          )}
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-stone-400 block">
                          Sous-total
                        </span>

                        <span className="text-sm font-extrabold text-stone-900">
                          {formatPrice(
                            item.unitPrice * item.quantity
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Résumé et actions */}
                <div className="p-5 bg-[#FDFBF7] border-t border-stone-100">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-[11px] text-stone-400">
                        {order.quantity} article(s) au total
                      </p>

                      <p className="text-xs text-stone-500">
                        Paiement : {order.paymentStatus}
                      </p>

                      <span className="text-[11px] text-stone-400 block">
                        Méthode : {order.paymentMethod}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[11px] text-stone-400 block">
                        Total de la commande
                      </span>

                      <span className="text-xl font-extrabold text-stone-900">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 mt-4 pt-4 border-t border-stone-200">
                    {hasQr && (
                      <button
                        onClick={() =>
                          onNavigate('confirmation-qr', {
                            orderId: order.id,
                          })
                        }
                        className="px-4 py-2.5 rounded-xl bg-[#4C6749] hover:bg-[#3B5239] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <QrCode className="w-4 h-4" />
                        QR Code
                      </button>
                    )}

                    {isPending && (
                      <button
                        onClick={() =>
                          onNavigate('payment', {
                            orderId: order.id,
                          })
                        }
                        className="px-4 py-2.5 rounded-xl bg-[#D98245] hover:bg-[#C27138] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <CreditCard className="w-4 h-4" />
                        Payer
                      </button>
                    )}

                    <button
                      onClick={() =>
                        onNavigate('order-details', {
                          orderId: order.id,
                        })
                      }
                      className="px-4 py-2.5 rounded-xl bg-[#F8F1E7] hover:bg-[#E9C98B]/50 text-stone-800 text-xs font-bold transition-colors"
                    >
                      Détails
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
