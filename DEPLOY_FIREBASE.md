# Guide de déploiement et de configuration — RL-Miziki

## 1. Architecture Spark gratuite (coût zéro)
RL-Miziki est conçu pour fonctionner sur le forfait **Firebase Spark gratuit** :
- **Cloud Firestore** : synchronisation temps réel entre l’espace Client, la Régie DJ et l’Écran TV.
- **Firebase Authentication** : authentification **Google** pour le DJ / gérant et authentification **Anonyme** pour les clients du bar.
- **IndexedDB (navigateur DJ)** : les fichiers audio locaux (`.mp3`, `.wav`, `.m4a`, etc.) restent stockés uniquement sur l’ordinateur de la régie sans consommer Firebase Storage.
- **YouTube Data API v3 + IFrame Player API** : recherche officielle et lecture vidéo intégrée conforme aux conditions YouTube.

## 2. Activer l’authentification Anonyme pour les clients
1. Ouvrez la [Console Firebase](https://console.firebase.google.com/) de votre projet.
2. Allez dans **Authentication → Sign-in method**.
3. Activez le fournisseur **Anonyme** (en plus de **Google** déjà activé pour la Régie DJ).
   - *Sans l’activation de l’authentification anonyme, les clients devront se connecter avec un compte Google.*

## 3. Configurer la clé YouTube Data API v3
1. Ouvrez [Google Cloud Console](https://console.cloud.google.com/) sur votre projet.
2. Activez l’API **YouTube Data API v3** dans *APIs & Services → Library*.
3. Créez une clé API dans *APIs & Services → Credentials* :
   - **En mode Full-Stack (`server.ts` / AI Studio)** : ajoutez `YOUTUBE_API_KEY` dans les secrets serveur (`.env` ou panneau Secrets). La clé reste privée côté serveur avec mise en cache (15 min) et limitation de débit pour économiser le quota gratuit de 10 000 unités/jour.
   - **En mode statique Firebase Hosting** : définissez `VITE_YOUTUBE_API_KEY` lors du `npm run build` et **restreignez obligatoirement la clé par référent HTTP** (`https://votre-domaine.web.app/*`) dans Google Cloud Console.

## 4. Déployer les règles Firestore et Firebase Hosting
```bash
npm install
npm run build
npx firebase login
npx firebase deploy --only firestore:rules --project gen-lang-client-0781790362
```
Les règles de sécurité dans `firestore.rules` ciblent la base nommée `ai-studio-muzikibyrl-7b8cd318-577d-447d-a91f-107e6c1e0e44` (configurée dans `firebase.json`) et autorisent les comptes Gérant/DJ par mot de passe (`staffAccounts`) tout en protégeant la file et la lecture contre les modifications clients non autorisées.
