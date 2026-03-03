# Export des données - Presence CCRB

Ce dossier contient l'export complet des données du projet Presence CCRB.

## Structure

```
export_data_YYYY-MM-DD_HH-MM-SS/
├── tables/          # Tables exportées de la base de données Supabase (format JSON)
└── medias/          # Fichiers médias copiés depuis le dossier Media/
```

## Contenu

### Tables
Les tables de la base de données sont exportées au format JSON dans le dossier `tables/`.

Chaque table est sauvegardée dans un fichier `nom_table.json` contenant un tableau JSON de tous les enregistrements.

Un fichier `_metadata.json` contient les métadonnées de l'export (date, statistiques, etc.).

**Note:** Les tables n'ont pas pu être exportées car le projet Supabase a dépassé le quota de stockage (`exceed_storage_size_quota`). Le service est actuellement restreint.

Pour résoudre ce problème:
1. Contactez le support Supabase: https://supabase.help
2. Libérez de l'espace dans votre projet (supprimez les données anciennes/inutiles)
3. Ou mettez à niveau votre plan Supabase

Une fois le quota résolu, vous pourrez relancer l'export avec:
```bash
node export_data_complete.js --output-dir export_data_YYYY-MM-DD
```

### Médias
Tous les fichiers du dossier `Media/` ont été copiés dans le dossier `medias/`, en préservant la structure des sous-dossiers:
- Images du site web
- Logo_Partenaires/
- screenshot_app/

## Comment utiliser

Pour exporter à nouveau les données, exécutez:

```bash
node export_data_complete.js
```

Ou avec un nom de dossier personnalisé:

```bash
node export_data_complete.js --output-dir mon_export
```

## Date de l'export

Date: 2026-01-01 14:17:45 UTC

