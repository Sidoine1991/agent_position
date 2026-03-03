# 🧹 Script de Nettoyage du Bucket Photos Supabase

Ce script permet de supprimer massivement les fichiers du bucket "photos" de Supabase qui dépasse la limite de quota (1 Go).

## 📋 Prérequis

- Node.js installé sur votre ordinateur
- Votre clé `SERVICE_ROLE_KEY` de Supabase (pas l'anon key !)

## 🚀 Installation

1. **Installer les dépendances** :
   ```bash
   npm install
   ```

2. **Configurer les clés** (optionnel si vous avez déjà un `.env` à la racine) :
   
   Le script cherche automatiquement le fichier `.env` dans cet ordre :
   - `nettoyage-supabase/.env` (priorité)
   - `.env` à la racine du projet (si vous avez déjà un `.env` à la racine)
   
   **✅ Si vous avez déjà un `.env` à la racine** avec `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`, 
   le script l'utilisera automatiquement ! Aucune configuration supplémentaire nécessaire.
   
   **Sinon**, créez un `.env` dans ce dossier :
   ```bash
   copy env.template .env
   ```
   (Sur Linux/Mac : `cp env.template .env`)
   - Ouvrez `.env` et remplacez `VOTRE_SUPABASE_SERVICE_ROLE_KEY_ICI` par votre vraie `SERVICE_ROLE_KEY`

## ▶️ Utilisation

Lancez le script :
```bash
npm start
```

ou directement :
```bash
node clean.js
```

## ⚠️ Que faire si le script affiche une erreur "Quota" ?

Si même avec la `SERVICE_ROLE_KEY`, le script affiche une erreur disant que vous avez dépassé le quota lors de l'étape "Lister", alors vous êtes totalement bloqué techniquement.

Dans ce cas précis, la seule solution gratuite est de répondre à l'email du support que vous avez reçu :

```
Hello,

I have identified that my 'photos' bucket is 2.8GB. I have the script ready to delete the files,
but the API restricts me from LISTING the files to delete them because of the quota hard-lock.
Can you please enable API access for 1 hour so I can run my cleanup script? I cannot afford Pro.

Thank you.
```

## ✅ Après le nettoyage réussi

1. **Attendez 24h** que le dashboard Supabase se mette à jour
2. **Changez vos clés API Supabase** immédiatement !
3. **Changez votre mot de passe Gmail** si nécessaire !

## 📝 Notes

- Le script supprime les fichiers par paquets de 100
- Il continue automatiquement jusqu'à ce que le bucket soit vide
- Les erreurs sont affichées en temps réel
- Le total de fichiers supprimés est affiché à la fin

