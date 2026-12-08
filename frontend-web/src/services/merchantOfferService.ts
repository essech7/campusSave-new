
import { httpsCallable } from 'firebase/functions';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { auth, functions, storage } from '@/config/firebase';
import type { MerchantOffer, OfferFormSubmission } from '@/types/merchant';

interface BackendOffer {
  id: string;
  titre?: string;
  description?: string;
  prixInitial?: number;
  prixReduit?: number;
  quantiteDisponible?: number;
  horaireRecuperation?: string;
  photo?: string;
  statut?: string;
  dateCreation?: string;
}

interface OffersResponse {
  offres: BackendOffer[];
}

const listerMesOffres = httpsCallable<Record<string, never>, OffersResponse>(
  functions,
  'listerMesOffres'
);

const creerOffre = httpsCallable<
  Record<string, unknown>,
  { ok: boolean; offreId: string }
>(functions, 'creerOffre');

const modifierOffre = httpsCallable<Record<string, unknown>, { ok: boolean }>(
  functions,
  'modifierOffre'
);

const supprimerOffre = httpsCallable<
  { offreId: string },
  { ok: boolean }
>(functions, 'supprimerOffre');

// Upload the image to Firebase Storage and return its download URL.
async function uploadOfferPhoto(photo: string): Promise<string> {
  if (!photo) return '';

  // Keep an existing URL instead of uploading it again.
  if (!photo.startsWith('data:image/')) return photo;

  const user = auth.currentUser;

  if (!user) {
    throw new Error('Vous devez être connecté pour ajouter une photo.');
  }

  const imageRef = ref(
    storage,
    `offres/${user.uid}/${crypto.randomUUID()}`
  );

  await uploadString(imageRef, photo, 'data_url');

  return await getDownloadURL(imageRef);
}

function toMerchantOffer(data: BackendOffer): MerchantOffer {
  const horaires = (data.horaireRecuperation || '').split(' - ');
  const quantity = Number(data.quantiteDisponible ?? 0);

  const status =
    data.statut === 'inactive'
      ? 'Inactive'
      : quantity === 0
        ? 'Épuisée'
        : quantity <= 2
          ? 'Stock faible'
          : 'Active';

  return {
    id: data.id,
    name: data.titre || '',
    description: data.description || '',
    category: 'Autre',
    photo: data.photo || '',
    initialPrice: Number(data.prixInitial ?? 0),
    reducedPrice: Number(data.prixReduit ?? 0),
    quantity,
    pickupStart: horaires[0] || '',
    pickupEnd: horaires[1] || '',
    status,
    createdAt: data.dateCreation
      ? new Date(data.dateCreation).toLocaleString('fr-FR')
      : 'Récemment',
  };
}

async function toBackendOffer(data: OfferFormSubmission) {
  const photo = await uploadOfferPhoto(data.photo || '');

  return {
    titre: data.name.trim(),
    description: data.description.trim(),
    prixInitial: Number(data.initialPrice),
    prixReduit: Number(data.reducedPrice),
    quantiteDisponible: Number(data.quantity),
    horaireRecuperation: `${data.pickupStart} - ${data.pickupEnd}`,
    photo,
    statut: 'active',
  };
}

export async function fetchMerchantOffers(): Promise<MerchantOffer[]> {
  const result = await listerMesOffres({});
  return (result.data.offres || []).map(toMerchantOffer);
}

export async function createMerchantOffer(
  data: OfferFormSubmission
): Promise<string> {
  const backendData = await toBackendOffer(data);
  const result = await creerOffre(backendData);
  return result.data.offreId;
}

export async function updateMerchantOffer(
  data: OfferFormSubmission
): Promise<void> {
  if (!data.id) throw new Error("Identifiant de l'offre manquant.");

  const backendData = await toBackendOffer(data);

  await modifierOffre({
    offreId: data.id,
    ...backendData,
  });
}

export async function deleteMerchantOffer(offerId: string): Promise<void> {
  await supprimerOffre({ offreId: offerId });
}
