---
marp: true
theme: drivespots
paginate: true
title: DriveSpots avec SQL Server
author: Magali MAI & Charlotte MICHALLET-FERRIER
lang: fr
header: TP DriveSpots SQL Server – Développement SQL & NoSQL
footer: Magali MAI & Charlotte MICHALLET-FERRIER
---

<!-- _header: 'Développement SQL & NoSQL' -->
<!-- _class: start -->

# TP DriveSpots avec SQL Server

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

<!--
Notes :
- SGBD historique créé en 1989, développé par Microsoft.
- Point important : logiciel propriétaire, avec des éditions gratuites pour débuter/développer mais des licences coûteuses dès qu'on passe sur des éditions complètes en entreprise.
-->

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

<!--
Notes :
- Moteur & mémoire : SQL Server exécute les requêtes via un optimiseur qui génère un plan d'exécution, réutilisable via le cache de plans, et le buffer pool garde les pages de données en RAM pour éviter de relire le disque à chaque fois (d'où la différence entre un premier appel et les suivants + garanties ACID).
- Particularités T-SQL : lots séparés par GO, tables virtuelles inserted et deleted dans les triggers AFTER UPDATE, syntaxe propre (TOP, IDENTITY, CROSS APPLY, FOR JSON PATH) et absence de type ENUM natif.
- Intégration : conteneur Docker pour SQL Server + connexion depuis Node.js (et outils comme DBeaver / VS Code MSSQL).
-->

---

<!-- _class: lead -->

## Modèle de données DriveSpots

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

| Méthode             | Windows      | Linux                  | macOS                              | Prix                                   |
| ------------------- | ------------ | ---------------------- | ---------------------------------- | -------------------------------------- |
| Installeur natif    | ✔            | ✔ (Ubuntu, RHEL, SLES) | ✘                                  | Gratuit (Developer / Express)          |
| LocalDB             | ✔            | ✘                      | ✘                                  | Gratuit                                |
| Docker / Podman     | ✔ (via WSL2) | ✔                      | ✔ (émulé sur Apple Silicon)        | Gratuit                                |
| WSL2 + paquet Linux | ✔            | ✘                      | ✘                                  | Gratuit                                |
| VM Windows          | ✔            | ✔                      | ✘ (non supporté sur Apple Silicon) | Gratuit + licence Windows              |
| Cloud (Azure SQL)   | ✔            | ✔                      | ✔                                  | Offre gratuite (32 Go), puis à l'usage |

---

### Utilisation de SQL Server

#### Les différentes éditions de SQL Server

(la licence ne dépend pas de la méthode d'installation)

| Édition    | Usage autorisé             | Limites                          | Prix                         |
| ---------- | -------------------------- | -------------------------------- | ---------------------------- |
| Developer  | Dev et tests uniquement    | Aucune (= Enterprise)            | Gratuit                      |
| Express    | Tout, y compris production | 10 Go / base, CPU et RAM réduits | Gratuit                      |
| Standard   | Production                 | Cœurs et RAM limités             | ~3 500 à 4 000 € / 2 cœurs   |
| Enterprise | Production critique        | Aucune                           | ~13 000 à 15 000 € / 2 cœurs |

---

### Utilisation de SQL Server

#### Interface d'interaction avec le SGBD

| Outil                   | Éditeur   | Windows | Linux    | macOS | Prix                            |
| ----------------------- | --------- | ------- | -------- | ----- | ------------------------------- |
| SSMS                    | Microsoft | ✔       | ✘        | ✘     | Gratuit                         |
| VS Code + MSSQL         | Microsoft | ✔       | ✔        | ✔     | Gratuit                         |
| sqlcmd, bcp, SqlPackage | Microsoft | ✔       | ✔        | ✔     | Gratuit                         |
| Query editor Azure      | Microsoft | ✔       | ✔        | ✔     | Gratuit (Azure SQL uniquement)  |
| DBeaver                 | Tiers     | ✔       | ✔        | ✔     | Community gratuite, PRO payante |
| DataGrip                | JetBrains | ✔       | ✔        | ✔     | Payant (gratuit étudiants)      |
| DbVisualizer            | Tiers     | ✔       | ✔        | ✔     | Gratuit limité, Pro payant      |
| TablePlus               | Tiers     | ✔       | ✔        | ✔     | Gratuit limité, licence payante |
| HeidiSQL                | Tiers     | ✔       | ✘ (Wine) | ✘     | Gratuit                         |

---

<!-- _class: lead -->

## Intégration à l'application

---

### Intégration à l'application

#### Connexion à la base de données : édition Developer (par défaut en local)

![w:900 connection](../assets/connection.drawio.svg)

---

### Intégration à l'application

![w:1100 global](../assets/app.drawio.svg)

---

### Intégration à l'application

![w:1030 sequence](../assets/sequence-1.svg)

---

### Intégration à l'application

![w:1030 sequence](../assets/sequence-2.svg)

---

<!-- _class: lead -->

## Démonstration et extrait de code

---

### Démonstration : 1ʳᵉ recherche (OSM)

**Place de la Comédie, Lyon** → appel Overpass, affichage carte/clusters et mesure de `serverDurationMs`.

![w:900 map](../assets/recherche1.png)

---

### Démonstration : 2ᵉ recherche (Cache SQL)

**Même adresse** → lecture directe en base SQL Server et gain de temps.

![w:900 map](../assets/rechercheBdd1.png)

---

### Démonstration : `saveSearch` (transaction & création)

**3. Code & SQL** : ouverture transaction, insertion recherche (`SCOPE_IDENTITY()`) et POIs.

```js
async saveSearch({ center, bounds, pois }) {
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();
    const latitude = center.latitude;
    const longitude = center.longitude;
    const label = center.label || "Recherche GPS";
    const north = bounds.north;
    const east = bounds.east;
    const south = bounds.south;
    const west = bounds.west;

    const searchKey = geographyKey(latitude, longitude);

    // const request = pool.request();
    const request = new sql.Request(transaction);

    request.input("lat", sql.Decimal(9, 6), latitude);
    request.input("long", sql.Decimal(9, 6), longitude);
    request.input("label", sql.VarChar(255), label);
    request.input("key", sql.VarChar(255), searchKey);
```

---

### Démonstration : `saveSearch` (transaction & création)

```js
request.input("north", sql.Decimal(9, 6), north);
request.input("east", sql.Decimal(9, 6), east);
request.input("south", sql.Decimal(9, 6), south);
request.input("west", sql.Decimal(9, 6), west);
const searchQuery = `
      INSERT INTO Searches (
          latitude, 
          longitude, 
          label, 
          coordinates, 
          north_bound, 
          south_bound, 
          east_bound, 
          west_bound
      ) 
      VALUES (@lat, @long, @label, @key, @north, @east, @south, @west) 
      SELECT SCOPE_IDENTITY() AS searchId
    `;

const resultSearch = await request.query(searchQuery);
const searchId = resultSearch.recordset[0].searchId;
console.log(
    `Recherche enregistrée avec succès! (ID : ${searchId}, Clé : ${searchKey})`,
);
```

---

### Démonstration : `saveSearch` (passage à `TERMINE`)

Passage à `'TERMINE'` (déclenchement du calcul/stockage des clusters), `commit()` et gestion d'erreurs.

```js
    const statusRequest = new sql.Request(transaction);
    statusRequest.input("searchId", sql.Int, searchId);
    await statusRequest.query(`
      UPDATE Searches
      SET status = 'TERMINE'
      WHERE id = @searchId;
    `);

    await transaction.commit();
    return searchId;
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {}
    if (error.number === 2627 || error.number === 2601) {
      console.warn(error.message);
      return null;
    }
    throw error;
  }
},
```

---

### Démonstration : `findSearch`

Recherche en cache par clé (`coordinates`).

<!-- ![](../assets/findSearch.png) -->

```js
async findSearch(center) {
  const latitude = center.latitude;
  const longitude = center.longitude;
  const key = geographyKey(latitude, longitude);
  try {
    const request = pool.request();
    request.input("key", sql.VarChar(255), key);

    const query = `
      SELECT *
      FROM Searches
      WHERE coordinates = @key;
    `;

    const result = await request.query(query);
    return result.recordset[0] ?? null;
  } catch (error) {
    console.error(
      "Erreur lors de la récupération de la recherche :",
      error,
    );
    throw error;
  }
},
```

---

### Démonstration : `findPois`

Lecture des POIs liés + tags (`FOR JSON PATH`).

<!-- ![](../assets/findPoi.png) -->

```js
async findPois(searchId) {
  try {
  const request = pool.request();
  request.input("searchId", sql.Int, searchId);

  const query = `
    SELECT
      p.id, p.osm_id, p.osm_type, p.name, p.category, p.category_label,
      p.latitude, p.longitude, p.source,
      (
      SELECT t.type, t.value
      FROM Tags_Pois tp
      JOIN Tags t ON t.id = tp.id_tag
      WHERE tp.id_poi = p.id
      FOR JSON PATH
      ) AS tags
    FROM Pois p
    JOIN Pois_Searches ps ON p.id = ps.id_poi
    WHERE ps.id_search = @searchId;
  `;

  const result = await request.query(query);
```

---

### Démonstration : `findPois`

```js
  return result.recordset.map((row) => ({
    id: row.id,
    osmType: row.osm_type,
    osmId: Number(row.osm_id),
    name: row.name,
    category: row.category,
    categoryLabel: row.category_label,
    latitude: row.latitude,
    longitude: row.longitude,
    source: row.source,
    tags: Object.fromEntries(
      JSON.parse(row.tags ?? "[]").map((tag) => [tag.type, tag.value]),
    ),
  }));
  } catch (error) {
    console.error("Erreur lors de la récupération des POIs :", error);
    throw error;
  }
},
```

---

### Démonstration : table `Searches` (BDD)

**Extension SQL Server (`mssql`)** → vérification de la recherche enregistrée et du statut `TERMINE`.

![w:1100](../assets/searches.png)

---

### Démonstration : table `Pois` (BDD)

**Extension SQL Server (`mssql`)** → consultation des points d'intérêt sauvegardés en base.

![w:1100 table](../assets/pois.png)

<!--
Notes pour l'oral :
- Annoncer le plan avant de switcher sur le navigateur/code afin que le jury suive facilement.
- Garder une adresse de secours en tête au cas où Overpass répond lentement le jour J.
- Montrer d'abord le résultat côté appli, puis aller droit aux 3 points de code (saveSearch -> findSearch -> findPois).
-->

---

<!-- _class: lead -->

## Calcul et stockage des clusters

---

### Calcul des clusters

#### Étapes du calcul JS

1. Arrondir la latitude et longitude du POI à 3 chiffres après la virgule
2. Construire une clé stable `latitude:longitude` des arrondis
3. Ajouter dans un dictionnaire indexé un nouveau cluster s'il n'existe pas encore avec le POI ou dans un cluster déjà existant le POI (clusters uniques sans doublons)
4. Formater le résultat en ne renvoyant que des clusters regroupant au 3 catégories de POIs différentes avec leurs POIs

#### Le calcul de l'arrondi de la latitude et de la longitude

- Arrondi à 3 chiffres pour faire entrer le POI dans une case.
- Calculé de sorte de faire un arrondi symétrique pour les <br>valeurs négatives avec les valeurs positives

---

### Calcul des clusters

#### De la boucle JS à une requête SQL

| Étape JS (boucle sur chaque POI)  | Équivalent SQL (en une requête)            |
| --------------------------------- | ------------------------------------------ |
| Arrondir lat / long à 3 décimales | `ROUND(latitude, 3)` dans un `CROSS APPLY` |
| Construire la clé `lat:long`      | `CONCAT(grid_lat, ':', grid_lon)`          |
| Regrouper dans un dictionnaire    | `GROUP BY` sur la clé de case              |
| Garder ≥ 3 catégories différentes | `HAVING COUNT(DISTINCT category) >= 3`     |
| Centre du cluster                 | `AVG(latitude)`, `AVG(longitude)`          |

Pas de boucle : SQL Server traite tous les POI de la recherche d'un coup.

---

### Calcul des clusters

#### La requête de calcul

```sql
WITH poiCells AS (                     -- chaque POI placé dans sa case
  SELECT
    p.category, p.latitude, p.longitude, cell.grid_lat, cell.grid_lon,
    CONCAT(cell.grid_lat, ':', cell.grid_lon) AS id_cluster
  FROM Pois p
  JOIN Pois_Searches ps ON ps.id_poi = p.id
  CROSS APPLY (
    SELECT
      CAST(ROUND(p.latitude, 3)  AS DECIMAL(9,3)) AS grid_lat,
      CAST(ROUND(p.longitude, 3) AS DECIMAL(9,3)) AS grid_lon
  ) cell
  WHERE ps.id_search = @searchId
)
INSERT INTO Clusters (
  id, latitude, longitude, grid_latitude, grid_longitude, category_count, count, id_search
)
SELECT
  id_cluster, AVG(latitude), AVG(longitude), grid_lat, grid_lon,
  COUNT(DISTINCT category), COUNT(*), @searchId
FROM poiCells
GROUP BY id_cluster, grid_lat, grid_lon
HAVING COUNT(DISTINCT category) >= 3;  -- filtre sur les groupes, pas les lignes
```

---

### Stockage des clusters

#### Ce qu'on enregistre

- **Table `Clusters`** : une ligne par cluster et par recherche (clé primaire `(id_search, id)`, avec `id` = `"46.333:6.370"`)
- **Colonne `Pois_Searches.id_cluster`** : le cluster de chaque POI (`NULL` si sa case n'est pas un cluster), remplie par un `UPDATE … LEFT JOIN Clusters`

_Pourquoi stocker plutôt que recalculer ?_

- Calcul fait **une seule fois**, quand l'import est terminé
- À la lecture, plus aucun `ROUND` : <br>`WHERE id_cluster = …` utilise l'index `IX_Pois_Searches_Cluster`
- Recalcul possible : `DELETE` des anciens clusters, puis nouvel `INSERT`

---

### Déclenchement du calcul : le trigger

#### `TR_Searches_ImportTermine` : `AFTER UPDATE ON Searches`

```sql
-- On crée une variable table qui ne contient qu'une colonne id
DECLARE @termine TABLE (id INT PRIMARY KEY);

INSERT INTO @termine (id)
SELECT i.id
FROM inserted i                         -- lignes APRÈS l'update
JOIN deleted d ON d.id = i.id           -- lignes AVANT l'update
WHERE i.status = 'TERMINE' AND d.status <> 'TERMINE';
-- puis DELETE / INSERT / UPDATE des clusters pour les recherches de @termine
```

- Calcul lancé **par la base**, uniquement au passage `EN_COURS → TERMINE`
- Une table `@termine`, car le trigger se déclenche **une fois par instruction**, pas une fois par ligne
- S'exécute dans la transaction de l'`UPDATE` : en cas d'erreur, tout est annulé
- Alternative testée : `saveClusters()` appelée depuis Node (même requête). Limite du trigger : le seuil `3` est écrit en dur

---

<!-- _class: lead -->

## Performances

---

### Performances

#### Méthode de mesure

**3 niveaux mesurés** :

|       |                                             |                                                                                                     |
| ----- | ------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Front | Chronomètre affiché par DriveSpots          | Tout le parcours : **du clic sur « Analyser la zone »** jusqu'à **l'affichage complet de la carte** |
| Node  | `serverDurationMs` dans la réponse de l'API | Uniquement le **traitement serveur**                                                                |
| SGBD  | `SET STATISTICS TIME ON` dans DBeaver       | Uniquement le **temps d'exécution de chaque requête SQL** dans SQL Server                           |

=> sur _5 adresses_ (OSM vs cache SQL)

---

### Performances

#### Adresses testées

| n°  | Adresse                                  | POIs  | Clusters |
| --- | ---------------------------------------- | ----- | -------- |
| 1   | Place Charles Béraudier, Lyon            | 4 959 | 138      |
| 2   | Place de la Comédie, Lyon                | 4 307 | 145      |
| 3   | Rue du Dauphiné, Lyon                    | 3 500 | 85       |
| 4   | Place Bayère, Dardilly                   | 478   | 17       |
| 5   | Place de la Mairie, Saint-Martin-en-Haut | 192   | 7        |

=> Nous retiendrons que :

- Place Charles Béraudier, Lyon
- Place de la Mairie, Saint-Martin-en-Haut

---

### Performances mesurées : Front

#### Source OSM (ms)

| Adresse                                  | POIs  | Charlotte moy. | Magali moy. | Écart     |
| ---------------------------------------- | ----- | -------------- | ----------- | --------- |
| Place Charles Béraudier, Lyon            | 4 959 | 8 971          | 1 376       | 6.5x plus |
| Place de la Mairie, Saint-Martin-en-Haut | 192   | 7 566          | 864         | 8.8x plus |

#### Source cache SQL (ms)

| Adresse                                  | Charlotte moy. | Magali moy. | Écart      |
| ---------------------------------------- | -------------- | ----------- | ---------- |
| Place Charles Béraudier, Lyon            | 503            | 835         | 1.7x moins |
| Place de la Mairie, Saint-Martin-en-Haut | 118            | 210         | 1.8x moins |

**=> Limite :** Dépend fortement de la machine et des influences externes

---

### Performances mesurées : SGBD

#### Avant optimisation

| Adresse                                  | `findPois` moy. | `findSavedClusters` moy. | Total SQL moy. |
| ---------------------------------------- | --------------- | ------------------------ | -------------- |
| Place Charles Béraudier, Lyon            | 158             | 483                      | 641            |
| Place de la Mairie, Saint-Martin-en-Haut | 8               | 26                       | 34             |

#### Après optimisation

| Adresse                                  | `findPois` moy. | `findSavedClusters` moy. | Total SQL moy. |
| ---------------------------------------- | --------------- | ------------------------ | -------------- |
| Place Charles Béraudier, Lyon            | 205             | 27                       | 232            |
| Place de la Mairie, Saint-Martin-en-Haut | 9               | 1                        | 10             |

---

### Performances

- **Goulot identifié** : `findSavedClusters` pesait **70 à 80 %** du temps SQL (recalcul de `ROUND` à chaque cluster)
- **Impact initial** : cache seulement **1,4 à 2,2×** plus rapide qu'OSM côté Node sur les zones denses, et OSM très variable selon Overpass
- **Optimisation** : stockage de `id_cluster` dans `Pois_Searches` + index `(id_search, id_cluster)` via le trigger
- **Notes** : côté navigateur, il reste un coût d'environ 140 à 190 ms

**Comparatif : Cache vs OSM**

| Adresse                                  | Front : OSM -> cache | Node : OSM -> cache |
| ---------------------------------------- | -------------------- | ------------------- |
| Place Charles Béraudier, Lyon            | 2.6x + rapide        | 3.2x + rapide       |
| Place de la Mairie, Saint-Martin-en-Haut | 4.3x + rapide        | 48x + rapide        |

---

<!-- _class: lead -->

## Avantages du SGBD pour DriveSpots

---

### Avantages du SGBD pour DriveSpots

- **Performances & cache** : plans de requêtes mis en cache et moteur rapide
- **Indexation avancée** : index composites (ex. `(id_search, id_cluster)`) accélérant fortement les lectures ciblées
- **Transactions et fiabilité (ACID)** : cohérence garantie lors des opérations groupées (import + trigger)
- **Richesse du T-SQL & automatisation** : variables, logique native, triggers, procédures et vues pour maintenir les données à jour côté base
- **Sécurité et droits** : gestion fine des utilisateurs, rôles et accès au-delà d'un usage local
- **Outils et écosystème** : connexion simple via VS Code (MSSQL) et DBeaver ; moteur complet pour les projets d'entreprise

---

<!-- _class: lead -->

## Inconvénients du SGBD pour DriveSpots

---

### Inconvénients du SGBD pour DriveSpots

- **Poids et lourdeur** : installation lourde (~6 Go), un peu plus léger en Docker (~2,34 Go)
- **Coût** : licences élevées en entreprise pour l'écosystème Microsoft complet.
- **Docker** : mise en route parfois longue ou capricieuse avec Docker
- **Prise en main** : temps d'apprentissage assez long
- **T-SQL verbeux et exigeant** : requêtes et triggers parfois lourds à écrire/déboguer, `GO` entre les lots DDL, blocs à exécuter séparément, pas de type `ENUM`
- **Connexion et portabilité** : configuration Node.js plus délicate (paramètres à séparer plutôt qu'une simple URI) et syntaxe très liée à SQL Server

          <!--
          Notes pour l'oral : Insister sur le coût en production dès qu'on sort des éditions gratuites (Developer réservé au dev/test, Express limité à 10 Go et ressources réduites). Partager les galères concrètes de prise en main (Docker, lots GO, paramètres de connexion Node). -->

---

<!-- _class: lead -->

## Bilan du binôme

---

### Bilan du binôme

- **Verdict : surdimensionné et pas adapté à ce petit projet** - moteur trop lourd et trop puissant pour un TP local, malgré son efficacité sur le cache et le calcul SQL des clusters
- **Mise en place, temps d'apprentissage nécessaire et prise en main complexes** : installation, configuration Node.js, syntaxe T-SQL et lots `GO` demandent plus de temps d'apprentissage qu'une base légère
- **Très intéressant pédagogiquement** : permet de pratiquer un vrai SGBD client-serveur avec transactions, index composites et triggers
- **Pertinent si le projet grandit** : fort potentiel avec beaucoup de volume, de nombreux utilisateurs simultanés ou en contexte entreprise

---

<!-- _header: 'Développement SQL & NoSQL' -->
<!-- _class: end -->

# Merci de nous avoir écouté !
