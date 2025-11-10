# Univers Creator

Une application web complète pour créer et gérer des univers de fiction, incluant des personnages, lieux, groupes, événements et leurs relations complexes.

## Description

Univers Creator est un outil de worldbuilding qui permet aux créateurs de contenu (auteurs, game masters, créateurs de jeux vidéo, etc.) de construire et organiser leurs univers fictifs de manière structurée. L'application offre une interface intuitive pour gérer les entités de votre univers et visualiser leurs relations via des graphiques interactifs.

## Fonctionnalités principales

- **Gestion multi-univers** : Créez et gérez plusieurs univers indépendants
- **Personnages** : Créez des personnages avec leurs caractéristiques, espèces, mondes d'origine et relations
- **Lieux** : Définissez des planètes, lunes, stations spatiales, villes et régions avec leurs relations géographiques
- **Groupes** : Organisez vos personnages en groupes (guildes, clans, ordres, etc.) avec sélection multiple de membres
- **Événements** : Construisez une timeline avec des événements historiques et leurs impacts
- **Relations complexes** : Établissez des relations entre personnages (alliés, ennemis, famille, mentor/élève) et entre personnages et groupes
- **Visualisation interactive** : Visualisez les relations via des graphiques D3.js interactifs avec zoom et navigation
- **Import/Export** : Sauvegardez et partagez vos univers en format JSON
- **Historique et annulation** : Suivez vos actions récentes et annulez-les si nécessaire
- **Recherche** : Recherchez rapidement dans vos entités

## Technologies utilisées

- **HTML5** : Structure sémantique
- **CSS3** : Design moderne et responsive
- **JavaScript (ES6+)** : Logique applicative
- **D3.js v7** : Visualisation de graphiques de relations
- **Font Awesome 6.4.0** : Icônes
- **LocalStorage** : Persistance des données côté client

## Installation

Aucune installation n'est requise ! L'application fonctionne entièrement dans le navigateur.

1. Téléchargez ou clonez ce repository
2. Ouvrez `index.html` dans votre navigateur web moderne
3. Commencez à créer votre premier univers !

## Utilisation

### Créer un univers

1. Cliquez sur "New Universe" dans le header
2. Remplissez le nom, la description et le type d'univers
3. Cliquez sur "Create Universe"

### Gérer vos univers

1. Cliquez sur "Manage" dans le header pour voir tous vos univers
2. Sélectionnez un univers pour le charger
3. Supprimez un univers si nécessaire (action irréversible)

### Ajouter des personnages

1. Naviguez vers la page "Characters"
2. Remplissez le formulaire avec les informations du personnage
3. Ajoutez des relations avec d'autres personnages ou groupes
4. Cliquez sur "Save Character"

### Créer des groupes

1. Naviguez vers la page "Groups"
2. Entrez le nom et le type du groupe (libre ou suggestions)
3. Sélectionnez les membres du groupe (Ctrl/Cmd + clic pour sélection multiple)
4. Ajoutez les objectifs et la description
5. Cliquez sur "Save Group"

### Visualiser les relations

1. Naviguez vers la page "Visualization"
2. Choisissez le type de visualisation (Personnages, Lieux, Groupes, ou Tous)
3. Cliquez sur "Update Visualization"
4. Utilisez les contrôles de zoom pour naviguer
5. Cliquez et glissez les nœuds pour réorganiser le graphique

### Importer/Exporter

- **Exporter** : Cliquez sur "Export" dans le header pour télécharger votre univers en JSON
- **Importer** : Cliquez sur "Import" et sélectionnez un fichier JSON d'univers

## Structure des données

Les univers sont sauvegardés dans le LocalStorage du navigateur au format JSON. Chaque univers contient :

- `id` : Identifiant unique
- `name` : Nom de l'univers
- `description` : Description
- `type` : Type d'univers (fantasy, scifi, modern, historical, mixed)
- `characters` : Liste des personnages
- `locations` : Liste des lieux
- `groups` : Liste des groupes
- `events` : Liste des événements
- `activityLog` : Journal des activités récentes

## Compatibilité

- Chrome/Edge (recommandé)
- Firefox
- Safari
- Opéra

## Limitations

- Les données sont stockées localement dans le navigateur (LocalStorage)
- La limite de stockage dépend du navigateur (généralement 5-10 MB)
- Pas de synchronisation cloud (fonctionnalité à venir)

## Roadmap

Voir [CHANGELOG.md](CHANGELOG.md) pour l'historique des changements et les prochaines fonctionnalités prévues.

## Support

Pour signaler un bug ou suggérer une fonctionnalité, veuillez créer une issue dans le repository.

---

## Copyright

**© 2025 Nathanaël Leang**

**Rôle dans le projet** : Auteur, créateur

**Contact** : nathanael.leang@gmail.com

---

*Développé avec passion pour les créateurs d'univers fictifs.*
*Contenu co-créé avec l'IA*

