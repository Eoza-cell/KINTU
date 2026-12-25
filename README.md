# KINTU — LES CHRONIQUES DE L'OMBRE

Bot WhatsApp multijoueur pour une simulation sociale et un thriller réaliste en Afrique contemporaine.

## État du projet

Cette première fondation fournit :
- connexion WhatsApp via Baileys (liaison par code numérique) ;
- PostgreSQL comme source persistante commune ;
- création de profil et inventaire de départ ;
- cahiers personnels, pages sauvegardées et illustration PNG ;
- commandes WhatsApp simples ;
- séparation des données par joueur et journalisation des événements.

Les systèmes avancés (simulation temporelle, PNJ autonomes, économie, administration par pays, enquêtes et confidentialité avancée) sont prévus dans l'architecture, mais ne sont pas déclarés terminés.

## Prérequis

- Node.js 24+
- PostgreSQL 15+
- Un numéro WhatsApp dédié au bot, recommandé
- Un stockage persistant pour le dossier de session WhatsApp

## Installation

```bash
npm install
cp .env.example .env
```

Renseigner les variables dans `.env`, puis créer les tables :

```bash
psql "$DATABASE_URL" -f db/schema.sql
npm start
```

Au premier lancement, KINTU affiche un code de liaison dans les logs. Sur le téléphone associé au compte : WhatsApp > Appareils connectés > Connecter un appareil > Connecter avec un numéro de téléphone, puis saisir le code. Le numéro doit être fourni dans `WHATSAPP_PHONE_NUMBER` au format international, chiffres uniquement, sans signe + ni espaces (ex. indicatif pays suivi du numéro). Ne partage jamais le code de liaison ni le dossier `auth/`.

## Commandes

- `/start` — créer son profil
- `/profil` — afficher son personnage
- `/inventaire` — voir ses objets
- `/cahier` — afficher le cahier et ses pages
- `/ecrire texte à inscrire` — écrire dans le cahier et recevoir une illustration PNG fidèle au texte
- `/aide` — afficher les commandes

Le premier prototype crée un cahier de départ. Le texte est conservé en base et dessiné en SVG puis converti en PNG avec Sharp : l'image ne demande pas à un générateur d'inventer les mots.

## Intelligence artificielle — NVIDIA Nemotron

Le moteur narratif utilise NVIDIA NIM via le SDK OpenAI compatible :
- modèle par défaut : `nvidia/nemotron-3.5-lightning-30b-a3b` ;
- endpoint : `https://integrate.api.nvidia.com/v1` ;
- variable secrète obligatoire : `NVIDIA_API_KEY` ;
- streaming activé ; le raisonnement interne n'est pas transmis aux joueurs ;
- historique récent des conversations conservé dans PostgreSQL.

Configurer `NVIDIA_API_KEY` dans les variables d'environnement Render. Ne jamais placer la clé dans le dépôt. Le service peut démarrer sans clé, mais les messages RP libres ne pourront pas être générés avant sa configuration.

## Déploiement

Sur Render, utiliser un Background Worker avec Node 24, une base PostgreSQL et un disque persistant monté pour `AUTH_DIR`. Ne pas lancer plusieurs instances du même compte WhatsApp avec le même dossier de session.

Variables requises :
- `DATABASE_URL`
- `AUTH_DIR` (par défaut `./auth`)
- `WHATSAPP_PHONE_NUMBER` (format international, chiffres uniquement)
- `NVIDIA_API_KEY` pour activer les réponses IA

## Architecture

- `src/index.js` : démarrage
- `src/whatsapp.js` : connexion WhatsApp
- `src/commands.js` : commandes du joueur
- `src/db.js` : accès PostgreSQL
- `src/services/player.js` : identité et inventaire
- `src/services/notebook.js` : cahier et pages
- `src/services/notebook-renderer.js` : rendu exact des pages

## Principes de conception

1. Le monde est partagé, mais les données privées d'un joueur restent privées.
2. Un PNJ ne connaît que les informations auxquelles il a accès.
3. Les faits, témoignages, indices et hypothèses doivent rester distincts.
4. Les événements importants sont persistés et horodatés.
5. Les documents générés sont des accessoires fictifs clairement identifiés, jamais des reproductions utilisables de pièces officielles.
6. Aucun secret, code de liaison, identifiant de session ou mot de passe ne doit être commité.

## Sécurité et limites

Ce dépôt est un socle de développement, pas encore un service prêt pour une ouverture publique. Avant toute partie publique : configurer sauvegardes PostgreSQL, modération, consentement des joueurs, limites anti-spam, contrôle d'accès, politique de conservation des données et tests multi-joueurs.

## Licence

À définir par le propriétaire du projet.
