/**
 * =====================================================
 *  ROUTE /stripe-approval — À déployer sur Vercel (GRATUIT)
 * =====================================================
 *
 * ÉTAPES D'INSTALLATION :
 * 1. Créer un compte sur https://vercel.com (gratuit)
 * 2. Créer un nouveau projet Node.js sur Vercel
 * 3. Copier ce fichier dans : api/stripe-approval.js
 * 4. Ajouter la variable d'environnement BASE44_API_KEY sur Vercel
 *    (récupère ta clé API dans ton dashboard Base44 → Settings → API Keys)
 * 5. Déployer → ton URL sera : https://ton-projet.vercel.app/api/stripe-approval
 *    → C'est cette URL que tu colles dans ton dashboard Stripe Issuing
 *
 * TAUX DE CONVERSION : 1 EUR = 650 FCFA
 * =====================================================
 */

// ⬇️ Ce fichier va dans api/stripe-approval.js dans ton projet Vercel

const BASE44_API_URL = "https://api.base44.com/api/apps"; // URL de base de l'API Base44
const APP_ID = "69dfeeedbc533bf33300ca3a"; // 👈 Remplace par ton App ID (visible dans l'URL de ton app)
// eslint-disable-next-line no-undef
const BASE44_API_KEY = typeof process !== "undefined" ? process.env.BASE44_API_KEY : undefined; // Clé API Base44 (variable d'env sur Vercel)

const EUR_TO_FCFA = 650;

export default async function handler(req, res) {
  // Stripe envoie uniquement des POST
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body;

  // 1. Extraire les données de Stripe Issuing
  const amountInCents = body?.amount; // en centimes d'euros
  const userId = body?.card?.metadata?.user_id;

  if (!amountInCents || !userId) {
    // Stripe exige HTTP 200 même pour les refus
    return res.status(200).json({ approve: false });
  }

  // 2. Convertir le montant en FCFA
  const amountInEuros = amountInCents / 100;
  const amountInFCFA = amountInEuros * EUR_TO_FCFA;

  try {
    // 3. Récupérer l'utilisateur depuis Base44
    const userResponse = await fetch(
      `${BASE44_API_URL}/${APP_ID}/entities/User/${userId}`,
      {
        headers: {
          Authorization: `Bearer ${BASE44_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!userResponse.ok) {
      return res.status(200).json({ approve: false });
    }

    const user = await userResponse.json();
    const currentBalance = user?.balance || 0;

    // 4. Vérifier si le solde est suffisant
    if (currentBalance < amountInFCFA) {
      return res.status(200).json({ approve: false });
    }

    // 5. Débiter le solde de l'utilisateur
    const newBalance = currentBalance - amountInFCFA;

    await fetch(
      `${BASE44_API_URL}/${APP_ID}/entities/User/${userId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${BASE44_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ balance: newBalance }),
      }
    );

    // 6. Approuver la transaction
    return res.status(200).json({ approve: true });

  } catch (error) {
    // En cas d'erreur, refuser par sécurité
    return res.status(200).json({ approve: false });
  }
}
