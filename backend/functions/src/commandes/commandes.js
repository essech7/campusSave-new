
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");

const { db } = require("../config/firebase");
const { BUYER_ROLES } = require("../constants/roles");

const {
  STATUT_COMMANDE,
  STATUT_OFFRE,
  DUREE_RESERVATION_MIN,
} = require("../constants/statuts");

const {
  requireRole,
  requireApprovedMerchant,
} = require("../auth/guards");

const { handle } = require("../utils/handler");
const { serialiser } = require("../utils/serialize");
const { annulerCommandeEtRestaurerStock } = require("./service");

// ------------------------------------------------------
// UTILITAIRES
// ------------------------------------------------------

function obtenirDateEnMillisecondes(date) {
  if (!date) return 0;

  if (typeof date.toMillis === "function") {
    return date.toMillis();
  }

  if (typeof date.toDate === "function") {
    return date.toDate().getTime();
  }

  const resultat = new Date(date).getTime();

  return Number.isNaN(resultat) ? 0 : resultat;
}

function trierParDateDescendant(a, b, champ = "dateCommande") {
  return (
    obtenirDateEnMillisecondes(b[champ]) -
    obtenirDateEnMillisecondes(a[champ])
  );
}

function decouperEnGroupes(tableau, taille = 30) {
  const groupes = [];

  for (let i = 0; i < tableau.length; i += taille) {
    groupes.push(tableau.slice(i, i + taille));
  }

  return groupes;
}

// ------------------------------------------------------
// READ : HISTORIQUE DES COMMANDES DE L'ACHETEUR
// ------------------------------------------------------

exports.listerMesCommandes = onCall(
  handle("listerMesCommandes", async (req) => {
    const acheteurId = requireRole(req, ...BUYER_ROLES);

    const limite = Number.isInteger(req.data?.limite)
      ? Math.min(Math.max(req.data.limite, 1), 100)
      : 100;

    const snap = await db
      .collection("commandes")
      .where("etudiantId", "==", acheteurId)
      .get();

    const commandes = snap.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .sort((a, b) => trierParDateDescendant(a, b))
      .slice(0, limite);

    if (commandes.length === 0) {
      return { commandes: [] };
    }

    const offreIds = [
      ...new Set(
        commandes.flatMap((cmd) =>
          Array.isArray(cmd.lignes)
            ? cmd.lignes.map((ligne) => ligne.offreId).filter(Boolean)
            : []
        )
      ),
    ];

    const commercantIds = [
      ...new Set(
        commandes.map((cmd) => cmd.commercantId).filter(Boolean)
      ),
    ];

    const [offresSnaps, commercesSnaps, qrSnaps] =
      await Promise.all([
        offreIds.length
          ? db.getAll(
              ...offreIds.map((id) => db.doc(`offres/${id}`))
            )
          : Promise.resolve([]),

        commercantIds.length
          ? db.getAll(
              ...commercantIds.map((id) =>
                db.doc(`commercants/${id}`)
              )
            )
          : Promise.resolve([]),

        db.getAll(
          ...commandes.map((cmd) =>
            db.doc(`qrcodes/${cmd.id}`)
          )
        ),
      ]);

    const offresParId = new Map(
      offresSnaps
        .filter((snap) => snap.exists)
        .map((snap) => [snap.id, snap.data()])
    );

    const commercesParId = new Map(
      commercesSnaps
        .filter((snap) => snap.exists)
        .map((snap) => [snap.id, snap.data()])
    );

    const qrParCommande = new Map(
      qrSnaps
        .filter((snap) => snap.exists)
        .map((snap) => [snap.id, snap.data()])
    );

    const commandesEnrichies = commandes.map((cmd) => {
      const commerce = commercesParId.get(cmd.commercantId) || {};
      const qr = qrParCommande.get(cmd.id);

      const lignes = (
        Array.isArray(cmd.lignes) ? cmd.lignes : []
      ).map((ligne) => {
        const offre = offresParId.get(ligne.offreId) || {};

        return {
          ...ligne,
          titre: offre.titre || "Offre indisponible",
          photo: offre.photo || "",
          prixInitial:
            typeof offre.prixInitial === "number"
              ? offre.prixInitial
              : ligne.prixUnitaire,
          horaireRecuperation:
            offre.horaireRecuperation || "",
        };
      });

      return {
        ...cmd,
        lignes,
        nomCommerce: commerce.nomCommerce || "",
        adresseCommerce: commerce.adresse || "",
        specialiteCommerce: commerce.specialite || "",
        qrToken: qr?.codeUnique || null,
      };
    });

    return {
      commandes: commandesEnrichies.map(serialiser),
    };
  })
);

// ------------------------------------------------------
// READ : COMMANDES DU COMMERÇANT CONNECTÉ
// ------------------------------------------------------

exports.listerCommandesCommercant = onCall(
  handle("listerCommandesCommercant", async (req) => {
    // Seul un commerçant validé peut consulter ses commandes.
    const { uid: commercantId } = await requireApprovedMerchant(req);

    const limite = Number.isInteger(req.data?.limite)
      ? Math.min(Math.max(req.data.limite, 1), 100)
      : 100;

    // Récupérer uniquement les commandes appartenant à ce commerce.
    const snap = await db
      .collection("commandes")
      .where("commercantId", "==", commercantId)
      .get();

    const commandes = snap.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .sort((a, b) => trierParDateDescendant(a, b))
      .slice(0, limite);

    if (commandes.length === 0) {
      return { commandes: [] };
    }

    // Identifiants des offres et des étudiants.
    const offreIds = [
      ...new Set(
        commandes.flatMap((cmd) =>
          Array.isArray(cmd.lignes)
            ? cmd.lignes.map((ligne) => ligne.offreId).filter(Boolean)
            : []
        )
      ),
    ];

    const etudiantIds = [
      ...new Set(
        commandes.map((cmd) => cmd.etudiantId).filter(Boolean)
      ),
    ];

    // Récupérer les offres, profils étudiants et QR codes.
    const [offresSnaps, etudiantsSnaps, qrSnaps] =
      await Promise.all([
        offreIds.length
          ? db.getAll(
              ...offreIds.map((id) => db.doc(`offres/${id}`))
            )
          : Promise.resolve([]),

        etudiantIds.length
          ? db.getAll(
              ...etudiantIds.map((id) => db.doc(`users/${id}`))
            )
          : Promise.resolve([]),

        db.getAll(
          ...commandes.map((cmd) =>
            db.doc(`qrcodes/${cmd.id}`)
          )
        ),
      ]);

    const offresParId = new Map(
      offresSnaps
        .filter((snap) => snap.exists)
        .map((snap) => [snap.id, snap.data()])
    );

    const etudiantsParId = new Map(
      etudiantsSnaps
        .filter((snap) => snap.exists)
        .map((snap) => [snap.id, snap.data()])
    );

    const qrParCommande = new Map(
      qrSnaps
        .filter((snap) => snap.exists)
        .map((snap) => [snap.id, snap.data()])
    );

    // Récupérer les paiements par groupes de 30 commandes.
    // Cela permet de gérer plusieurs commandes sans dépasser
    // la limite des requêtes Firestore "in".
    const paiementsParCommande = new Map();

    const groupesCommandes = decouperEnGroupes(
      commandes.map((cmd) => cmd.id),
      30
    );

    const paiementsSnapsGroupes = await Promise.all(
      groupesCommandes.map((ids) =>
        db
          .collection("paiements")
          .where("commandeId", "in", ids)
          .get()
      )
    );

    for (const paiementSnap of paiementsSnapsGroupes) {
      for (const doc of paiementSnap.docs) {
        const paiement = {
          id: doc.id,
          ...doc.data(),
        };

        const commandeId = paiement.commandeId;

        if (!paiementsParCommande.has(commandeId)) {
          paiementsParCommande.set(commandeId, []);
        }

        paiementsParCommande.get(commandeId).push(paiement);
      }
    }

    // Enrichissement des commandes.
    const commandesEnrichies = commandes.map((cmd) => {
      const etudiant =
        etudiantsParId.get(cmd.etudiantId) || {};

      const qr = qrParCommande.get(cmd.id);

      const paiements = (
        paiementsParCommande.get(cmd.id) || []
      ).sort((a, b) =>
        trierParDateDescendant(a, b, "datePaiement")
      );

      // Priorité au paiement réussi.
      const paiement =
        paiements.find(
          (item) => item.statutPaiement === "reussi"
        ) || paiements[0] || null;

      // Une commande conserve toutes ses lignes de produits.
      const lignes = (
        Array.isArray(cmd.lignes) ? cmd.lignes : []
      ).map((ligne) => {
        const offre = offresParId.get(ligne.offreId) || {};

        return {
          ...ligne,
          titre: offre.titre || "Offre indisponible",
          photo: offre.photo || "",
          horaireRecuperation:
            offre.horaireRecuperation || "",
        };
      });

      return {
        ...cmd,
        lignes,

        // Informations de l'étudiant.
        studentName: etudiant.nom || "Étudiant",
        studentEmail: etudiant.email || "",
        studentPhone: etudiant.telephone || "",

        // Informations de paiement.
        statutPaiement: paiement?.statutPaiement || null,
        modePaiement: paiement?.modePaiement || "",
        datePaiement: paiement?.datePaiement || null,

        // QR code de la commande.
        qrToken: qr?.codeUnique || null,

        // Informations utiles pour le frontend.
        nombreArticles: lignes.reduce(
          (total, ligne) =>
            total + (ligne.quantiteDemandee || 0),
          0
        ),
      };
    });

    return {
      commandes: commandesEnrichies.map(serialiser),
    };
  })
);

// ------------------------------------------------------
// CREATE : CRÉER UNE COMMANDE
// Étudiant OU association
// ------------------------------------------------------

exports.creerCommande = onCall(
  handle("creerCommande", async (req) => {
    const acheteurId = requireRole(req, ...BUYER_ROLES);

    const brutes = req.data?.lignes;

    if (!Array.isArray(brutes) || brutes.length === 0) {
      throw new HttpsError("invalid-argument", "Panier vide");
    }

    // Fusionner les lignes concernant la même offre.
    const quantites = new Map();

    for (const ligne of brutes) {
      if (
        !ligne ||
        typeof ligne.offreId !== "string" ||
        !ligne.offreId
      ) {
        throw new HttpsError(
          "invalid-argument",
          "offreId manquant"
        );
      }

      if (
        !Number.isInteger(ligne.quantite) ||
        ligne.quantite < 1
      ) {
        throw new HttpsError(
          "invalid-argument",
          "Quantité invalide"
        );
      }

      quantites.set(
        ligne.offreId,
        (quantites.get(ligne.offreId) || 0) + ligne.quantite
      );
    }

    return db.runTransaction(async (tx) => {
      let total = 0;
      let commercantId = null;

      const lignesFinales = [];
      const maj = [];

      // Toutes les lectures avant les écritures.
      for (const [offreId, quantite] of quantites) {
        const ref = db.doc(`offres/${offreId}`);
        const snap = await tx.get(ref);

        if (!snap.exists) {
          throw new HttpsError(
            "not-found",
            "Offre introuvable"
          );
        }

        const offre = snap.data();

        if (offre.statut === STATUT_OFFRE.INACTIVE) {
          throw new HttpsError(
            "failed-precondition",
            `Offre indisponible : ${offre.titre}`
          );
        }

        if (offre.quantiteDisponible < quantite) {
          throw new HttpsError(
            "failed-precondition",
            `Stock insuffisant : ${offre.titre}`
          );
        }

        if (
          commercantId &&
          commercantId !== offre.commercantId
        ) {
          throw new HttpsError(
            "invalid-argument",
            "Une commande ne peut contenir que les offres d'un seul commerçant"
          );
        }

        commercantId = offre.commercantId;
        total += offre.prixReduit * quantite;

        lignesFinales.push({
          offreId,
          quantiteDemandee: quantite,
          prixUnitaire: offre.prixReduit,
        });

        maj.push({
          ref,
          nouveauStock: offre.quantiteDisponible - quantite,
        });
      }

      total = Math.round(total * 1000) / 1000;

      // Écritures de la transaction.
      maj.forEach((item) => {
        tx.update(item.ref, {
          quantiteDisponible: item.nouveauStock,
        });
      });

      const cmdRef = db.collection("commandes").doc();

      tx.set(cmdRef, {
        etudiantId: acheteurId,
        commercantId,
        statut: STATUT_COMMANDE.EN_ATTENTE,
        total,
        lignes: lignesFinales,
        offreIds: lignesFinales.map(
          (ligne) => ligne.offreId
        ),
        dateCommande: FieldValue.serverTimestamp(),
        dateExpirationReservation: Timestamp.fromMillis(
          Date.now() + DUREE_RESERVATION_MIN * 60 * 1000
        ),
      });

      return {
        commandeId: cmdRef.id,
        total,
      };
    });
  })
);

// ------------------------------------------------------
// SCHEDULE : ANNULER LES COMMANDES EXPIRÉES
// ------------------------------------------------------

exports.annulerCommandesExpirees = onSchedule(
  {
    schedule: "every 5 minutes",
    timeZone: "Africa/Tunis",
  },
  async () => {
    const snap = await db
      .collection("commandes")
      .where("statut", "==", STATUT_COMMANDE.EN_ATTENTE)
      .where(
        "dateExpirationReservation",
        "<",
        Timestamp.now()
      )
      .limit(100)
      .get();

    for (const doc of snap.docs) {
      try {
        await annulerCommandeEtRestaurerStock(
          doc.id,
          "reservation_expiree"
        );
      } catch (err) {
        console.error(
          "ERREUR annulerCommandesExpirees :",
          doc.id,
          err
        );
      }
    }

    console.log(
      `annulerCommandesExpirees : ${snap.size} commande(s) examinée(s)`
    );
  }
);
