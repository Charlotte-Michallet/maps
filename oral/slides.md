---
marp: true
# size: 16:9
theme: drivespots
paginate: true
title: DriveSpot avec SQL Server
author: Magali MAI & Charlotte MICHALLET-FERRIER
lang: fr
header: TP DriveSpot SQL Server – Développement SQL & NoSQL
footer: Magali MAI & Charlotte MICHALLET-FERRIER
---

<!-- _header: 'Développement SQL & NoSQL' -->
<!-- _class: start -->

# TP DriveSpots SQL Server

---

<!-- _class: lead -->

## Présentation du SGBD

---

### Présentation du SGBD

#### Nom
Microsoft SQL Server

#### Année de création
Première version sortie le 24 avril 1989

#### Logiciel propriétaire
- Code source appartenant à Microsoft
- Éditions complètes payantes <br>(standard ou entreprise)

![w:400 sqlserver](../assets/microsoft-sql-server.png)

---

### Présentation du SGBD

#### Modèle de données
Système de gestion de base de données relationnel

#### Principe de fonctionnement
- Architecture client-serveur : l'appli envoie <br>ses requêtes au serveur
- Langage **T-SQL** (Transact-SQL) : SQL <br>standard + extensions Microsoft
- Logique native : variables, `IF` / `WHILE`, <br>`TRY…CATCH`, procédures stockées
- Syntaxe propre : `TOP` au lieu de `LIMIT`, <br>`IDENTITY` au lieu de `AUTO_INCREMENT`
- Types précis : `DATETIME2`, `NVARCHAR` <br>(Unicode), `DECIMAL(9,6)` (coordonnées GPS)

![w:400 sqlserver](../assets/microsoft-sql-server.png)

---

<!-- _class: lead -->

## Modèle de données DriveSpot

---

### Modèle de données DriveSpots

#### Format de la réponse : Recherche

```json
{
  "center": {
    "latitude": 46.332165,
    "longitude": 6.385514,
    "label": "50 Allée du léman, 74140 Sciez"
  },
  "bounds": {
    "south": 46.31869033237514,
    "west": 6.36599897115947,
    "north": 46.345639667624866,
    "east": 6.405029028840529
  },
  "pois": [···
  ],
  "clusters": [···
  ],
  "source": "OpenStreetMap",
  "serverDurationMs": 1065
}
```

---

### Modèle de données DriveSpots

#### Format de la réponse : POIs

```json
{
    "pois": [
        {
            "id": "node/260341071",
            "osmType": "node",
            "osmId": 260341071,
            "name": "Passage piéton",
            "category": "passage_pieton",
            "categoryLabel": "Passage piéton",
            "latitude": 46.3407568,
            "longitude": 6.3921244,
            "source": "OpenStreetMap",
            "tags": {
                "crossing": "uncontrolled",
                "crossing:island": "no",
                "crossing:markings": "zebra",
                "highway": "crossing",
                "kerb": "lowered",
                "tactile_paving": "no"
            }
        },
        ···
    ]
}
```

---

### Modèle de données DriveSpots

#### Format de la réponse : Clusters

```json
{
  "clusters": [
    {
      "id": "46.333:6.370",
      "gridLatitude": 46.333,
      "gridLongitude": 6.37,
      "pois": [···
      ],
      "categoryCount": 3,
      "count": 18,
      "latitude": 46.33268195,
      "longitude": 6.370041922222223
    },
    ···
  ]
}
```

---

### Modèle de données DriveSpots

#### Modèle conceptuel<br>de données

![w:900 mcd](../assets/mcd.png)

---

### Modèle de données DriveSpots

#### Modèle relationnel<br>de données

![w:1100 mld](../assets/mld.svg)

---

<!-- _class: lead -->

## Utilisation de SQL Server
Comparatif selon l'OS

---

### Utilisation de SQL Server

#### Lancer une BDD SQL Server sur sa machine

| Méthode | Windows | Linux | macOS | Prix |
| --- | --- | --- | --- | --- |
| Installeur natif | ✔ | ✔ (Ubuntu, RHEL, SLES) | ✘ | Gratuit (Developer / Express) |
| LocalDB | ✔ | ✘ | ✘ | Gratuit |
| Docker / Podman | ✔ (via WSL2) | ✔ | ✔ (émulé sur Apple Silicon) | Gratuit |
| WSL2 + paquet Linux | ✔ | ✘ | ✘ | Gratuit |
| VM Windows | ✔ | ✔ | ✘ (non supporté sur Apple Silicon) | Gratuit + licence Windows |
| Cloud (Azure SQL) | ✔ | ✔ | ✔ | Offre gratuite (32 Go), puis à l'usage |

---

### Utilisation de SQL Server

#### Les différentes éditions de SQL server
(la licence ne dépend pas de la méthode d'installation)

| Édition | Usage autorisé | Limites | Prix |
| --- | --- | --- | --- |
| Developer | Dev et tests uniquement | Aucune (= Enterprise) | Gratuit |
| Express | Tout, y compris production | 10 Go / base, CPU et RAM réduits | Gratuit |
| Standard | Production | Cœurs et RAM limités | ~3 500 à 4 000 € / 2 cœurs |
| Enterprise | Production critique | Aucune | ~13 000 à 15 000 € / 2 cœurs |

---

### Utilisation de SQL Server

#### Interface d'interaction avec le SGBD

| Outil | Éditeur | Windows | Linux | macOS | Prix |
| --- | --- | --- | --- | --- | --- |
| SSMS | Microsoft | ✔ | ✘ | ✘ | Gratuit |
| VS Code + MSSQL | Microsoft | ✔ | ✔ | ✔ | Gratuit |
| sqlcmd, bcp, SqlPackage | Microsoft | ✔ | ✔ | ✔ | Gratuit |
| Query editor Azure | Microsoft | ✔ | ✔ | ✔ | Gratuit (Azure SQL uniquement) |
| DBeaver | Tiers | ✔ | ✔ | ✔ | Community gratuite, PRO payante |
| DataGrip | JetBrains | ✔ | ✔ | ✔ | Payant (gratuit étudiants) |
| DbVisualizer | Tiers | ✔ | ✔ | ✔ | Gratuit limité, Pro payant |
| TablePlus | Tiers | ✔ | ✔ | ✔ | Gratuit limité, licence payante |
| HeidiSQL | Tiers | ✔ | ✘ (Wine) | ✘ | Gratuit |

---

<!-- _class: lead -->

## Intégration à l'application

---

### Intégration à l'application

#### Connexion à la base de données (édition Developer (par défaut en local))

![w:900 connection](../assets/connection.drawio.svg)

---

### Intégration à l'application

![w:1100 global](../assets/app.drawio.svg)

---

### Intégration à l'application

![w:1030 sequence1](../assets/sequence-1.svg)

---

### Intégration à l'application

![w:1030 sequence2](../assets/sequence-2.svg)

---

<!-- _class: lead -->

## Démonstration et extrait de code

---

### Démonstration et extrait de code

---

<!-- _class: lead -->

## Calcul et stockage des clusters

---

### Calcul des clusters

#### Étapes du calcul JS

1. Arrondir la latitude et longitude du POI à 3 chiffres après la virgule
2. Construire une clé stable `latitude:longitude` des arrondis
3. Ajouter dans un dictionnaire indexé un nouveau cluster s'il n'existe pas encore avec le POI ou dans un cluster déjà existant le POI (clusters uniques sans doublons)
4. Formater le résultat en ne renvoyant que des clusters regroupant >au 3 catégories de POIs différentes avec leurs POIs

#### Le calcul de l'arrondi de la latitude et de la longitude

- Arrondi à 3 chiffres pour faire entrer le POI dans une case.
- Calculé de sorte de faire un arrondi symétrique pour les <br>valeurs négatives avec les valeurs positives

---

### Calcul des clusters

#### De la boucle JS à une requête SQL



---

### Calcul des clusters

#### La requête de calcul


---

### Stockage des clusters

#### Ce qu'on enregistre


---

### Stockage des clusters

#### Déclenchement du calcul


---

<!-- _class: lead -->

## Performances

---

### Performances

---

<!-- _class: lead -->

## Avantages du SGBD pour DriveSpots

---

### Avantages du SGBD pour DriveSpots

---

<!-- _class: lead -->

## Inconvénients du SGBD pour DriveSpots

---

### Inconvénients du SGBD pour DriveSpots

---

<!-- _class: lead -->

## Bilan du binôme

---

### Bilan du binôme