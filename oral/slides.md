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
- Éditions complètes payantes

---

### Présentation du SGBD

#### Modèle de données
Système de gestion de base de données relationnel

#### Principe de fonctionnement
- Langage : T-SQL
- Comme du SQL mais avec des choses en plus
- Conditions natives
- Certaines clauses différentes
- Nouveaux types plus précis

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

## Intégration à l'application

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

### Intégration à l'application

#### Connexion à la base de données

---

<!-- _class: lead -->

## Démonstration et extrait de code

---

### Démonstration et extrait de code

---

<!-- _class: lead -->

## Calcul et stockage des clusters

---

### Calcul et stockage des clusters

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