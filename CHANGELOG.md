# Changelog

Tous les changements notables de ce projet seront documentés dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
et ce projet adhère au [Semantic Versioning](https://semver.org/lang/fr/).

## [Non publié] - En développement

### Ajouté
- Fonctionnalité de relations personnage-groupe dans les formulaires de création et d'édition
- Sélecteur de type de cible (Character/Group) dans les relations
- Type de relation "Member of (Group)" pour lier directement un personnage à un groupe
- Visualisation des relations personnage-groupe dans le graphique D3.js
- Initialisation automatique des dropdowns de relations au chargement des données

### Modifié
- Amélioration de la fonction `collectRelationships()` pour gérer les groupes
- Mise à jour de la visualisation pour afficher les relations `member_of` avec style distinctif (orange, pointillés)
- Amélioration de la fonction `updateRelationshipTargetDropdown()` pour gérer les deux types de cibles

## [1.2.0] - 2025

### Ajouté
- **Gestion complète des univers** : Modal de gestion avec liste, sélection et suppression sécurisée
- **Système de groupes** : Remplacement des organisations par des groupes avec sélection multiple de membres
- **Journal d'activité avec annulation** : Suivi des actions récentes avec possibilité d'annuler (undo)
- **Migration automatique** : Conversion automatique des anciennes données (organizations → groups)
- **Visualisation améliorée** : Groupes visuellement distincts dans le graphique avec liens vers leurs membres
- **Dashboard dynamique** : Mise à jour automatique des statistiques et de l'activité récente

### Modifié
- Refonte complète du système d'organisations en groupes
- Amélioration de la structure de données pour supporter les membres de groupes
- Mise à jour de tous les formulaires et modales pour les groupes
- Amélioration de la visualisation D3.js pour représenter les groupes et leurs relations

## [1.1.0] - 2025

### Ajouté
- **Unification des IDs** : Migration vers un système cohérent d'identifiants (UUID v4)
- **Migration automatique** : Conversion des anciennes données (homeworld nom → homeworldId)
- **Modales d'édition complètes** : Modales d'édition pour organisations et événements
- **Délégation d'événements** : Optimisation des listeners d'événements sur les tableaux
- **Tri robuste de timeline** : Parser de dates amélioré supportant BCE/CE et formats variés
- **Debounce sur recherche** : Recherche optimisée avec debounce pour meilleures performances
- **UUID v4** : Génération d'IDs uniques pour éviter les collisions

### Modifié
- Refonte du système de références (homeworld utilise maintenant des IDs)
- Amélioration des performances avec délégation d'événements
- Amélioration de l'expérience utilisateur avec recherche plus fluide

### Corrigé
- Incohérences dans les références entre entités (mélange IDs/noms)
- Problèmes de performance avec les listeners d'événements multiples
- Tri incorrect des événements de timeline

## [1.0.0] - 2025

### Ajouté
- **Version initiale** : Application de base fonctionnelle
- **Gestion de personnages** : CRUD complet avec relations inter-personnages
- **Gestion de lieux** : CRUD complet avec relations géographiques
- **Gestion d'organisations** : CRUD de base (remplacé par groupes en v1.2.0)
- **Gestion d'événements** : CRUD avec timeline
- **Visualisation D3.js** : Graphiques interactifs des relations
- **Import/Export JSON** : Sauvegarde et chargement d'univers
- **Interface utilisateur moderne** : Design responsive avec sidebar et navigation
- **Recherche** : Fonctionnalité de recherche dans les tableaux
- **LocalStorage** : Persistance des données côté client

---

## Prochaines étapes prévues

### Version 1.3.0 (Planifiée)

#### Fonctionnalités prévues
- **Validation de formulaires** : Validation en temps réel avec messages d'erreur contextuels
- **Internationalisation (i18n)** : Support multilingue (FR/EN) avec détection automatique
- **Mode sombre** : Thème sombre avec persistance de préférence
- **Amélioration de l'accessibilité** : Support ARIA complet, navigation clavier, contrastes WCAG
- **Tri et pagination des tableaux** : Tri par colonnes et pagination pour grandes listes
- **Champs personnalisés** : Templates de champs selon le type d'univers
- **Tags et filtres** : Système de tags pour filtrer les entités
- **Duplication d'entités** : Fonction de copie/duplication rapide
- **Recherche globale** : Barre de recherche unique avec surlignage des résultats

#### Améliorations techniques
- **Modularisation** : Refactoring en modules ES6 pour meilleure maintenabilité
- **TypeScript** : Migration vers TypeScript pour type safety
- **Tests unitaires** : Suite de tests pour les fonctions critiques
- **Documentation API** : Documentation complète des fonctions et méthodes

### Version 1.4.0 (Future)

#### Fonctionnalités avancées
- **Timeline visuelle** : Frise chronologique interactive avec zoom et filtres
- **Relations pondérées** : Poids et directionnalité des relations
- **Pièces jointes** : Support d'images et fichiers pour les entités
- **Export avancé** : Export en PDF, Markdown, ou formats personnalisés
- **Import partiel** : Fusion d'univers ou import sélectif d'entités
- **Sauvegarde de layout** : Persistance des positions des nœuds dans la visualisation
- **Collaboration** : Partage d'univers et édition collaborative (nécessite backend)

#### Améliorations de performance
- **IndexedDB** : Migration vers IndexedDB pour volumes de données plus importants
- **Virtualisation** : Virtualisation des listes pour grandes collections
- **Web Workers** : Calculs de layout D3.js dans des workers pour meilleure réactivité
- **Lazy loading** : Chargement progressif des données

### Version 2.0.0 (Vision long terme)

#### Architecture
- **Backend API** : Serveur pour synchronisation cloud et collaboration
- **Base de données** : Migration vers base de données relationnelle
- **Authentification** : Système de comptes utilisateurs
- **PWA** : Application Progressive Web App avec support offline

#### Fonctionnalités premium
- **Templates d'univers** : Bibliothèque de templates pré-construits
- **Statistiques avancées** : Analytics et insights sur votre univers
- **Génération automatique** : IA pour suggérer des relations et événements
- **Export multimédia** : Génération de wikis, cartes interactives, livres

---

## Notes de développement

### Structure du code
- `index.html` : Structure HTML principale
- `style.css` : Styles et thème de l'application
- `script.js` : Logique applicative (monolithique, à modulariser)

### Conventions
- IDs utilisent le format `entityType_uuid` (ex: `char_xxx`, `loc_xxx`)
- Relations stockent `{type, target, targetType}` pour distinguer personnages et groupes
- LocalStorage key : `universes` (objet avec IDs comme clés)

### Dépendances externes
- D3.js v7 (CDN)
- Font Awesome 6.4.0 (CDN)

---

*Dernière mise à jour : 10/11/2025*

