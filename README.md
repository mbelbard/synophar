# Synophar — Gestion des commandes

Prototype frontend en HTML, CSS et JavaScript, sans dépendances et sans installation.

## Ouvrir
Ouvrir `index.html` dans un navigateur récent. Les fichiers `styles.css`, `app.js` et le dossier `assets` doivent rester à côté.

## Parcours révisé (2 décembre 2026)
1. Réception de la commande
2. Identification du client
3. Vérification de la situation du client
4. Traitement de la commande :
   - 4.1 Sélection des produits / code
   - 4.2 Saisie des quantités
   - 4.3 Application du tarif
   - 4.4 Application de la remise
   - 4.5 Édition du bon de préparation
   - 4.6 Contrôle du stock
   - 4.7 Préparation
   - 4.8 Édition du BL
   - 4.9 Facturation

## Fonctionnalités
- Tableau de bord et compteurs calculés à partir des commandes de démonstration.
- Navigation : commandes, clients, produits et tarifs, stock et lots, livraisons, facturation, paramètres.
- Recherche, filtres par client / statut, export CSV.
- Formulaire guidé en quatre étapes, avec date et référence du BC.
- Situation client avant traitement, recalcul de l’encours prévisionnel et blocage simulé à la soumission si dépassement (hors brouillon), sauf double accord DC / DAF.
- Checklist de traitement manuelle sauvegardée par commande, sans validation automatique.
- Contrôle de disponibilité fictif qui cumule les quantités des lignes d’un même code produit.
- Formulaire multiligne, grilles PGHT/PFHT/PPH HT, calcul HT et remises.
- Brouillons, soumission et modification du statut dans la démonstration.
- Double confirmation DC et DAF pour simuler la sortie d'un blocage.
- Consultation et impression d'un récapitulatif de commande.
- Sauvegarde locale des commandes ; réinitialisation depuis les paramètres.
- Responsive et contrôles accessibles au clavier.

## Limites
Toutes les données produits, clients, tarifs, lots et encours sont fictives. La liste officielle des 56 grossistes reste à importer.
Le PPC est consultable dans le catalogue et n'est pas utilisé comme prix HT dans le formulaire.
Aucune API, authentification, réception e-mail, intégration WhatsApp ou boîte mail n'est configurée.
Les validations, crédits, réservations de stock, affectations FEFO et transitions de statuts sont des démonstrations. Le contrôle des habilitations et les blocages doivent être appliqués côté serveur.
Les vues Documents affichent des aperçus imprimables sans valeur commerciale (BP, BL, facture, bon de sortie), sans numérotation ni validation. Elles ne génèrent pas de BL ou de factures réels. Le backend devra gérer la génération, la numérotation et le lien facture / BL.
Le localStorage est propre au navigateur et à son origine ; il ne synchronise pas plusieurs utilisateurs. Sous file://, sa disponibilité dépend du navigateur.

## Fichiers
- index.html : structure
- styles.css : présentation responsive
- app.js : données de démonstration et interactions
- domain.js : calculs de montant, situation client et disponibilité cumulée
- assets/logo.png : logo fourni
