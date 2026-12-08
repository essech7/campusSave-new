import { useState, useMemo } from 'react';
import type { StudentNavigateOptions } from '@/types/navigation';
import type { Restaurant, StudentOffer } from '@/types/student';
import { EmptyState } from '@/components/common/EmptyState';
import { Search, Tag, ArrowDownUp } from 'lucide-react';
import { calcDiscountPercent, formatPrice } from '@/utils/format';
import { SafeImage } from '@/components/common/SafeImage';

const CATEGORIES = [
  'Tous',
  'Plats chauds',
  'Sandwichs & Paninis',
  'Viennoiseries & Pâtisseries',
  'Salades & Bowls',
  'Paniers Surprise'
];

interface ExploreOffersPageProps {
  offers: StudentOffer[];
  restaurants: Restaurant[];
  initialSearchProduct: string;
  initialSearchRestaurant: string;
  initialCategory: string;
  onNavigate: (page: string, options?: StudentNavigateOptions) => void;
}

export function ExploreOffersPage({ offers, restaurants, initialSearchProduct, initialSearchRestaurant, initialCategory, onNavigate }: ExploreOffersPageProps) {
  const [searchProduct, setSearchProduct] = useState(initialSearchProduct);
  const [searchRestaurant, setSearchRestaurant] = useState(initialSearchRestaurant);
  const [category, setCategory] = useState(initialCategory);
  
  // Nouveaux états pour le prix et le tri
  const [maxPrice, setMaxPrice] = useState<number>(20); // Prix max par défaut
  const [sortBy, setSortBy] = useState('pertinence'); // 'pertinence', 'prix-asc', 'prix-desc'

  // Menu déroulant des restaurants
  const restaurantOptions = useMemo(() => {
    return ['Tous', ...restaurants.map(r => r.name)];
  }, [restaurants]);

  // Logique de filtrage et de tri
  const filteredAndSortedOffers = useMemo(() => {
    const result = offers.filter(offer => {
      const matchProduct = offer.title.toLowerCase().includes(searchProduct.toLowerCase());
      const matchRestaurant = searchRestaurant === 'Tous' || restaurants.find(r => r.id === offer.restaurantId)?.name === searchRestaurant;
      const matchCategory = category === 'Tous' || offer.category === category;
      const matchPrice = offer.reducedPrice <= maxPrice;
      return matchProduct && matchRestaurant && matchCategory && matchPrice;
    });

    // Application du tri
    if (sortBy === 'prix-asc') {
      result.sort((a, b) => a.reducedPrice - b.reducedPrice);
    } else if (sortBy === 'prix-desc') {
      result.sort((a, b) => b.reducedPrice - a.reducedPrice);
    }

    return result;
  }, [offers, restaurants, searchProduct, searchRestaurant, category, maxPrice, sortBy]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900">Explorer les offres anti-gaspi</h1>
        <p className="text-sm text-stone-500 mt-1">Filtrez par produit, restaurant, catégorie ou budget étudiant.</p>
      </div>

      {/* BARRE DE FILTRES */}
      <div className="bg-white p-4 rounded-2xl border border-[#E9C98B] shadow-sm flex flex-col xl:flex-row gap-3">
        
        {/* 1. Recherche texte */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
          <input 
            type="text" 
            placeholder="Nom du produit..." 
            value={searchProduct}
            onChange={(e) => setSearchProduct(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-stone-200 text-sm outline-none focus:border-[#A84F32]"
          />
        </div>

        {/* 2. Dropdown RESTAURANT */}
        <select 
          value={searchRestaurant} 
          onChange={(e) => setSearchRestaurant(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-stone-200 text-sm outline-none focus:border-[#A84F32] bg-white text-stone-700 min-w-[150px]"
        >
          {restaurantOptions.map(name => (
            <option key={name} value={name}>{name === 'Tous' ? 'Tous les restaurants' : name}</option>
          ))}
        </select>

        {/* 3. Dropdown CATEGORIE */}
        <select 
          value={category} 
          onChange={(e) => setCategory(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-stone-200 text-sm outline-none focus:border-[#A84F32] bg-white text-stone-700 min-w-[150px]"
        >
          {CATEGORIES.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        {/* 4. Filtre PRIX MAX */}
        <div className="flex items-center gap-3 px-4 py-2 rounded-xl border border-stone-200 bg-white min-w-[200px]">
          <span className="text-xs font-bold text-stone-700 whitespace-nowrap">Prix max :</span>
          <input 
            type="range" 
            min="1" 
            max="30" 
            step="0.5"
            value={maxPrice} 
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="w-full accent-[#A84F32]"
          />
          <span className="text-xs font-bold text-[#A84F32] whitespace-nowrap">{maxPrice.toFixed(2)} DT</span>
        </div>

        {/* 5. Trier */}
        <div className="relative min-w-[150px]">
          <ArrowDownUp className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
          <select 
            value={sortBy} 
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-stone-200 text-sm outline-none focus:border-[#A84F32] bg-white text-stone-700 appearance-none"
          >
            <option value="pertinence">Trier : Pertinence</option>
            <option value="prix-asc">Prix croissant</option>
            <option value="prix-desc">Prix décroissant</option>
          </select>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <span className="text-sm font-bold text-stone-500">{filteredAndSortedOffers.length} offre(s) trouvée(s)</span>
        <button onClick={() => { setSearchProduct(''); setSearchRestaurant('Tous'); setCategory('Tous'); setMaxPrice(20); setSortBy('pertinence'); }} className="text-sm font-bold text-[#A84F32] hover:underline">
          Réinitialiser les filtres
        </button>
      </div>

      {filteredAndSortedOffers.length === 0 ? (
        <EmptyState icon={Tag} title="Aucune offre disponible" description="Essayez de modifier vos filtres de recherche." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredAndSortedOffers.map(offer => {
            const rest = restaurants.find(r => r.id === offer.restaurantId);
            const discount = calcDiscountPercent(offer.initialPrice, offer.reducedPrice);
            return (
              <div key={offer.id} onClick={() => onNavigate('offer-details', { offerId: offer.id, quantity: 1 })} className="group bg-white rounded-2xl border border-[#E9C98B]/50 overflow-hidden shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col">
                <div className="relative h-44 overflow-hidden bg-stone-100">
                  <SafeImage src={offer.image} alt={offer.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#A84F32] text-white text-xs font-extrabold shadow-sm">-{discount}%</span>
                  <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-white/95 text-stone-800 text-xs font-bold shadow-sm">{offer.quantity} restant{offer.quantity > 1 ? 's' : ''}</span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#D98245] mb-1 truncate">{rest?.name}</p>
                    <h3 className="font-bold text-stone-900 text-sm leading-snug line-clamp-2">{offer.title}</h3>
                    <p className="text-xs text-stone-400 mt-1">{offer.category}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-stone-400 line-through block">{formatPrice(offer.initialPrice)}</span>
                      <span className="text-base font-extrabold text-[#4C6749]">{formatPrice(offer.reducedPrice)}</span>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-[#F8F1E7] group-hover:bg-[#A84F32] group-hover:text-white text-stone-800 text-xs font-bold transition-colors">Voir l'offre</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}