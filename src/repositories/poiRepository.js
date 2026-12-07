import { log } from "node:console";
import { connectDB, pool } from "../db/connection.js";
import sql from "mssql";
import { AppError } from "../errors.js";
import { CLUSTER_CATEGORY_THRESHOLD } from "../services/clusters.js";

export function geographyKey(latitude, longitude) {
  let geoKey = "";

  const latNorm = Number(latitude).toFixed(5);
  const longNorm = Number(longitude).toFixed(5);

  geoKey = latNorm + "_" + longNorm;
  return geoKey;
}

export function createPoiRepository() {
  return {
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
            SELECT SCOPE_IDENTITY() AS searchId`;

        const resultSearch = await request.query(searchQuery);
        const searchId = resultSearch.recordset[0].searchId;
        console.log(
          `Recherche enregistrée avec succès! (ID : ${searchId}, Clé : ${searchKey})`,
        );

        if (pois && pois.length > 0) {
          // On les applatit les tags des POIs en une seule liste sous la forme d'un objet JSON tableau
          const tagsJson = JSON.stringify(
            pois.flatMap((poi) =>
              Object.entries(poi.tags ?? {})
                .filter(
                  ([type, value]) =>
                    type.length <= 64 && String(value).length <= 255,
                )
                .map(([type, value]) => ({
                  poiId: `${poi.osmType}/${poi.osmId}`,
                  type,
                  value: String(value),
                })),
            ),
          );

          // Convertir tous les POIs dans un objet JSON à insérer directement (au lieu d'une boucle for)
          // On donne à SQL Server tous les POIs d'un coup
          const poisJson = JSON.stringify(
            pois.map((poi) => ({
              id: `${poi.osmType}/${poi.osmId}`,
              osmType: poi.osmType,
              osmId: poi.osmId,
              name: poi.name,
              category: poi.category,
              categoryLabel: poi.categoryLabel,
              latitude: poi.latitude,
              longitude: poi.longitude,
              source: poi.source ?? null,
            })),
          );

          const poisRequest = new sql.Request(transaction);
          poisRequest.input("pois", sql.NVarChar(sql.MAX), poisJson);
          poisRequest.input("searchId", sql.Int, searchId);

          // On utilise OPENJSON de SQL Server pour traiter le JSON reçu
          // OPENJSON convertit un objet JSON en lignes : 1 ligne par objet
          // On définit quelles colonnes des lignes construire et avec quelles valeur par objet du JSON
          // e.g. dans : id VARCHAR(255) '$.id', id est le nom de la colonne, VARCHAR(255) le type de la colonne et '$.id' est la clé id de l'objet d'un POI dans le JSON
          // Enfin, on insert toutes les lignes de OPENJSON dans Pois
          // Puis, on fait la même chose avec Pois_Searches mais on a besoin que de récupérer l'id de chaque POI
          await poisRequest.query(`
            ;WITH src AS (
            SELECT * FROM OPENJSON(@pois) WITH (
                id             VARCHAR(255) '$.id',
                osm_type       VARCHAR(5)   '$.osmType',
                osm_id         BIGINT       '$.osmId',
                name           VARCHAR(255) '$.name',
                category       VARCHAR(64)  '$.category',
                category_label VARCHAR(64)  '$.categoryLabel',
                latitude       DECIMAL(9,6) '$.latitude',
                longitude      DECIMAL(9,6) '$.longitude',
                source         VARCHAR(64)  '$.source'
              )
            )
            INSERT INTO Pois (
              id, 
              osm_type, 
              osm_id, 
              name, 
              category, 
              category_label, 
              latitude, 
              longitude, 
              source
            )
            SELECT 
              id, 
              osm_type, 
              osm_id, 
              name, 
              category, 
              category_label, 
              latitude, 
              longitude, 
              source
            FROM src
            WHERE NOT EXISTS (
              SELECT 1 
              FROM Pois p 
              WHERE p.id = src.id
            );

            INSERT INTO Pois_Searches (id_poi, id_search)
            SELECT j.id, @searchId
            FROM OPENJSON(@pois) WITH (id VARCHAR(255) '$.id') j
            WHERE NOT EXISTS (
              SELECT 1
              FROM Pois_Searches ps
              WHERE ps.id_search = @searchId
              AND ps.id_poi = j.id
            );
          `);

          console.log(
            `${pois.length} POIs et liaisons enregistrés avec succès !`,
          );

          const tagsRequest = new sql.Request(transaction);
          tagsRequest.input("tags", sql.NVarChar(sql.MAX), tagsJson);

          await tagsRequest.query(`
              ;WITH src AS (
                SELECT DISTINCT type, value
                FROM OPENJSON(@tags) WITH (
                  type  NVARCHAR(64)  '$.type',
                  value NVARCHAR(255) '$.value'
                )
              )
              INSERT INTO Tags (type, value)
              SELECT type, value
              FROM src
              WHERE NOT EXISTS (
                SELECT 1 FROM Tags t WHERE t.type = src.type AND t.value = src.value
              );

              INSERT INTO Tags_Pois (id_tag, id_poi)
              SELECT DISTINCT t.id, j.poiId
              FROM OPENJSON(@tags) WITH (
                poiId VARCHAR(255)  '$.poiId',
                type  NVARCHAR(64)  '$.type',
                value NVARCHAR(255) '$.value'
              ) j
              JOIN Tags t ON t.type = j.type AND t.value = j.value
              WHERE NOT EXISTS (
                SELECT 1 FROM Tags_Pois tp WHERE tp.id_tag = t.id AND tp.id_poi = j.poiId
              );
          `);
        }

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

    async countPois() {
      try {
        const request = pool.request();
        const result = await request.query(
          "SELECT COUNT(*) AS total FROM Pois",
        );

        return result.recordset[0].total;
      } catch (error) {
        console.error("Erreur lors du comptage des POIs :", error);
        throw error;
      }
    },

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

    // Approche alternative du TP (§6.2) : calcul des clusters déclenché depuis Node.js.
    // Non utilisée par l'application : le calcul est fait par le trigger
    // TR_Searches_ImportTermine (init.sql). Les deux requêtes doivent rester identiques.
    async saveClusters(searchId) {
      const transaction = new sql.Transaction(pool);
      try {
        await transaction.begin();

        const request = new sql.Request(transaction);
        request.input("searchId", sql.Int, searchId);
        request.input("threshold", sql.Int, CLUSTER_CATEGORY_THRESHOLD);

        const result = await request.query(`
          DELETE FROM Clusters WHERE id_search = @searchId;
          WITH poiCells AS (
              SELECT
                  p.category, 
                  p.latitude, 
                  p.longitude,
                  cell.grid_lat, cell.grid_lon,
                  CONCAT(cell.grid_lat, ':', cell.grid_lon) AS id_cluster
              FROM Pois p
              JOIN Pois_Searches ps ON ps.id_poi = p.id
              CROSS APPLY (
                  SELECT CAST(ROUND(p.latitude, 3) AS DECIMAL(9,3)) AS grid_lat,
                        CAST(ROUND(p.longitude, 3) AS DECIMAL(9,3)) AS grid_lon
              ) AS cell
              WHERE ps.id_search = @searchId
          )
          INSERT INTO Clusters (
            id, 
            latitude, 
            longitude, 
            grid_latitude, 
            grid_longitude, 
            category_count, 
            count,
            id_search
          )
          SELECT
              id_cluster AS id, 
              AVG(latitude) AS latitude,
              AVG(longitude) AS longitude,
              grid_lat AS grid_latitude, 
              grid_lon AS grid_longitude,
              COUNT(DISTINCT category) AS category_count,
              COUNT(*) AS count,
              @searchId
          FROM poiCells
          GROUP BY id_cluster, grid_lat, grid_lon
          HAVING COUNT(DISTINCT category) >= @threshold;

          UPDATE ps
          SET id_cluster = c.id
          FROM Pois_Searches ps
          JOIN Pois p ON p.id = ps.id_poi
          CROSS APPLY (
              SELECT CONCAT(
                  CAST(ROUND(p.latitude, 3) AS DECIMAL(9,3)), ':',
                  CAST(ROUND(p.longitude, 3) AS DECIMAL(9,3))
              ) AS id_cluster
          ) AS cell
          LEFT JOIN Clusters c
              ON c.id_search = ps.id_search AND c.id = cell.id_cluster
          WHERE ps.id_search = @searchId;
        `);
        // rowsAffected : [DELETE, INSERT Clusters, UPDATE Pois_Searches]
        const clusterCount = result.rowsAffected[1];
        console.log(
          `${clusterCount} Clusters de la recherche ${searchId} enregistrés avec succès !`,
        );

        await transaction.commit();
        return clusterCount;
      } catch (error) {
        try {
          await transaction.rollback();
        } catch {}
        throw error;
      }
    },

    // Récupération des clusters déjà sauvegardés depuis la base.
    // Les POI sont retrouvés par Pois_Searches.id_cluster (index IX_Pois_Searches_Cluster)
    // au lieu de recalculer ROUND sur tous les POI pour chaque cluster.
    async findSavedClusters(searchId) {
      try {
        const request = pool.request();
        request.input("searchId", sql.Int, searchId);

        const query = `
          SELECT
            c.id,
            c.latitude,
            c.longitude,
            c.grid_latitude AS gridLatitude,
            c.grid_longitude AS gridLongitude,
            c.category_count AS categoryCount,
            c.count,
            (
              SELECT 
                p.id, 
                p.osm_type AS osmType, 
                p.osm_id AS osmId, 
                p.name,
                p.category, 
                p.category_label AS categoryLabel,
                p.latitude, p.longitude
              FROM Pois_Searches ps
              JOIN Pois p ON p.id = ps.id_poi
              WHERE ps.id_search = c.id_search
              AND ps.id_cluster = c.id
              FOR JSON PATH
            ) AS pois
          FROM Clusters c
          WHERE c.id_search = @searchId
          ORDER BY c.id;
        `;

        const result = await request.query(query);
        return result.recordset.map((row) => ({
          ...row,
          gridLatitude: Number(row.gridLatitude),
          gridLongitude: Number(row.gridLongitude),
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
          pois: JSON.parse(row.pois ?? "[]"),
        }));
      } catch (error) {
        console.error("Erreur lors de la récupération des clusters :", error);
        throw error;
      }
    },

    // Calcul SQL des clusters à la volée depuis la table des POIs
    // Non utilisée pour le fonctionnement de l'app mais utilisé par les tests
    async findClusters(searchId) {
      try {
        const request = pool.request();
        request.input("searchId", sql.Int, searchId);

        request.input("threshold", sql.Int, CLUSTER_CATEGORY_THRESHOLD);

        const query = `
          WITH poiCells AS (
              SELECT
                  p.id, 
                  p.osm_type, 
                  p.osm_id, 
                  p.name, 
                  p.category, 
                  p.category_label,
                  p.latitude, 
                  p.longitude,
                  cell.grid_lat, cell.grid_lon,
                  CONCAT(cell.grid_lat, ':', cell.grid_lon) AS id_cluster
              FROM Pois p
              JOIN Pois_Searches ps ON ps.id_poi = p.id
              CROSS APPLY (
                  SELECT CAST(ROUND(p.latitude, 3) AS DECIMAL(9,3)) AS grid_lat,
                        CAST(ROUND(p.longitude, 3) AS DECIMAL(9,3)) AS grid_lon
              ) AS cell
              WHERE ps.id_search = @searchId
          ),
          cells AS (
              SELECT
                  id_cluster AS id, 
                  grid_lat AS gridLatitude, 
                  grid_lon AS gridLongitude,
                  COUNT(DISTINCT category) AS categoryCount,
                  COUNT(*) AS count,
                  AVG(latitude) AS latitude,
                  AVG(longitude) AS longitude
              FROM poiCells
              GROUP BY id_cluster, grid_lat, grid_lon
              HAVING COUNT(DISTINCT category) >= @threshold
          )
          SELECT
              c.*,
              (
                  SELECT 
                    pc.id, 
                    pc.osm_type AS osmType, 
                    pc.osm_id AS osmId, 
                    pc.name,
                    pc.category, 
                    pc.category_label AS categoryLabel,
                    pc.latitude, pc.longitude
                  FROM poiCells pc
                  WHERE pc.id_cluster = c.id
                  FOR JSON PATH
              ) AS pois
          FROM cells c
          ORDER BY c.id;
        `;

        const result = await request.query(query);
        return result.recordset.map((row) => ({
          ...row,
          gridLatitude: Number(row.gridLatitude),
          gridLongitude: Number(row.gridLongitude),
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
          pois: JSON.parse(row.pois ?? "[]"),
        }));
      } catch (error) {
        console.error("Erreur lors de la récupération des clusters :", error);
        throw error;
      }
    },

    // Simule un nouvel import : le passage à TERMINE redéclenche le trigger.
    async refreshClusters(searchId) {
      const request = pool.request();
      request.input("searchId", sql.Int, searchId);
      await request.query(`
        UPDATE Searches 
        SET status = 'EN_COURS' 
        WHERE id = @searchId;

        UPDATE Searches 
        SET status = 'TERMINE'  
        WHERE id = @searchId;
      `);
    },
  };
}
