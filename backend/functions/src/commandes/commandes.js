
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
const { requireRole } = require("../auth/guards");
const { handle } = require("../utils/handler");
const { serialiser } = require("../utils/serialize");
const { annulerCommandeEtRestaurerStock } = require("./service");

// ---- READ : historique des commandes de l'acheteur connecté ----
exports.listerMesCommandes = onCall(
  handle("listerMesCommandes", async (req) => {
    const acheteurId = requireRole(req, ...BUYER_ROLES);

    const limite = Number.isInteger(req.data?.limite)
      ? Math.min(Math.max(req.data.limite, 1), 100)
      : 100;

    // Chaque acheteur consulte uniquement ses propres commandes.
    // Le tri est effectué en JavaScript pour éviter un index composite.
    const snap = await db
      .collection("commandes")
      .where("etudiantId", "==", acheteurId)
      .get();

    const commandes = snap.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .sort((a, b) => {
        const dateA = a.dateCommande?.toMillis
          ? a.dateCommande.toMillis()
          : new Date(a.dateCommande || 0).getTime();

        const dateB = b.dateCommande?.toMillis
          ? b.dateCommande.toMillis()
          : new Date(b.dateCommande || 0).getTime();

        return dateB - dateA;
      })
      .slice(0, limite);

    if (commandes.length === 0) {
      return { commandes: [] };
    }

    // Identifiants uniques des offres et des commerces.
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

    // Récupération des offres, commerces et QR codes.
    const [offresSnaps, commercesSnaps, qrSnaps] = await Promise.all([
      offreIds.length
        ? db.getAll(...offreIds.map((id) => db.doc(`offres/${id}`)))
        : Promise.resolve([]),

      commercantIds.length
        ? db.getAll(...commercantIds.map((id) => db.doc(`commercants/${id}`)))
        : Promise.resolve([]),

      db.getAll(
        ...commandes.map((cmd) => db.doc(`qrcodes/${cmd.id}`))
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

    // Enrichissement des commandes sans modifier Firestore.
    const commandesEnrichies = commandes.map((cmd) => {
      const commerce = commercesParId.get(cmd.commercantId) || {};
      const qr = qrParCommande.get(cmd.id);

      const lignes = (Array.isArray(cmd.lignes) ? cmd.lignes : []).map(
        (ligne) => {
          const offre = offresParId.get(ligne.offreId) || {};

          return {
            ...ligne,
            titre: offre.titre || "Offre indisponible",
            photo: offre.photo || "",
            prixInitial:
              typeof offre.prixInitial === "number"
                ? offre.prixInitial
                : ligne.prixUnitaire,
            horaireRecuperation: offre.horaireRecuperation || "",
          };
        }
      );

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

// ---- CREATE : créer une commande ----
// Étudiant OU association (l'association achète comme un étudiant).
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
        throw new HttpsError("invalid-argument", "offreId manquant");
      }

      if (!Number.isInteger(ligne.quantite) || ligne.quantite < 1) {
        throw new HttpsError("invalid-argument", "Quantité invalide");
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
          throw new HttpsError("not-found", "Offre introuvable");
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

        if (commercantId && commercantId !== offre.commercantId) {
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
        offreIds: lignesFinales.map((ligne) => ligne.offreId),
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

// ---- SCHEDULE : annuler les commandes expirées ----
exports.annulerCommandesExpirees = onSchedule(
  {
    schedule: "every 5 minutes",
    timeZone: "Africa/Tunis",
  },
  async () => {
    const snap = await db
      .collection("commandes")
      .where("statut", "==", STATUT_COMMANDE.EN_ATTENTE)
      .where("dateExpirationReservation", "<", Timestamp.now())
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
