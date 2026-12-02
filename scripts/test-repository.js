import { connectDB, pool } from "../src/db/connection.js";
import * as repository from "../src/repositories/poiRepository.js";
import { loadConfig } from "../src/config.js";
import { createGeocodingService } from "../src/services/geocoding.js";
import { createOsmProvider } from "../src/providers/osmProvider.js";
import { calculateBoundingBox } from "../src/services/bounds.js";
import { groupPois } from "../src/services/clusters.js";

// L'objet fourni par la professeure
const testSearch = {
  center: { latitude: 45.758, longitude: 4.855 },
  bounds: {
    south: 45.7445,
    west: 4.8357,
    north: 45.7715,
    east: 4.8743,
  },
  pois: [
    {
      id: "node/900001",
      osmType: "node",
      osmId: 900001,
      name: "Feu tricolore",
      category: "feu_tricolore",
      categoryLabel: "Feu tricolore",
      latitude: 45.7581,
      longitude: 4.8551,
      source: "OpenStreetMap",
      tags: { highway: "traffic_signals" },
    },
    {
      id: "node/900002",
      osmType: "node",
      osmId: 900002,
      name: "Stop",
      category: "stop",
      categoryLabel: "Stop",
      latitude: 45.7583,
      longitude: 4.8554,
      source: "OpenStreetMap",
      tags: { highway: "stop" },
    },
  ],
};

function clusterSummary(clusters) {
  return clusters
    .map(({ id, count, categoryCount }) => ({ id, count, categoryCount }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function compareClusters(labelA, a, labelB, b) {
  const same = JSON.stringify(a) === JSON.stringify(b);
  console.log(
    same
      ? `${labelA} et ${labelB} sont identiques (${a.length} clusters).`
      : `Différence entre ${labelA} et ${labelB} :`,
    same ? "" : { [labelA]: a, [labelB]: b },
  );
}

async function runTestScript() {
  try {
    await connectDB();
    console.log("Connecté à la BDD pour le test du repository.");

    const poiRepo = repository.createPoiRepository();

    console.log("Exécution de saveSearch via le repository...");

    const searchId = await poiRepo.saveSearch(testSearch);
    console.log("Recherche enregistrée (ID :", searchId, ")");

    console.log("Exécution de countPois via le repository...");
    const count = await poiRepo.countPois();
    console.log("POI enregistrés :", count);

    console.log("Retrouver une recherche via son centre via le repository...");
    const searchFound = await poiRepo.findSearch(testSearch.center);
    console.log("Recherche trouvée :", searchFound);

    console.log(
      "Rechercher uen recherche non enregistrée via le repository...",
    );
    const searchNotFound = await poiRepo.findSearch({
      latitude: 50.4553,
      longitude: 10.5567,
    });
    console.log("Recherche non trouvée :", searchNotFound);

    console.log("Exécution de findPois via le repository...");
    const idToTest = searchFound.id ?? 5;
    const pois = await poiRepo.findPois(idToTest);
    console.log("POI retrouvés :", pois);

    console.log(
      "Tentative de réinsertion de la même recherche (test doublon)...",
    );
    await poiRepo.saveSearch(testSearch);

    const countAfterDuplicate = await poiRepo.countPois();
    console.log("POI enregistrés après doublon :", countAfterDuplicate);

    const poisAfterDuplicate = await poiRepo.findPois(idToTest);
    console.log("POI retrouvés après doublon :", poisAfterDuplicate.length);

    console.log("Calcul des clusters sur une vraie adresse...");
    const config = loadConfig();
    const address = "79 Rue du Dauphiné, 69003 Lyon";

    // 1. Mêmes coordonnées que l'application, donc même clé en base.
    const center = await createGeocodingService(config).geocodeFirst(address);
    console.log("Centre géocodé :", center);

    // 2. Recherche déjà en base ?
    let realSearch = await poiRepo.findSearch(center);

    // 3. Sinon : OSM, puis enregistrement
    if (!realSearch) {
      console.log("Recherche absente de la base : appel à Overpass...");
      const bounds = calculateBoundingBox(center.latitude, center.longitude);
      const osmPois = await createOsmProvider(config).fetchPois({ bounds });
      await poiRepo.saveSearch({ center, bounds, pois: osmPois });
      realSearch = await poiRepo.findSearch(center);
    }
    console.log("Recherche utilisée : ID", realSearch.id);

    // 4. Clusters SQL contre clusters JS sur les mêmes POI.
    const realPois = await poiRepo.findPois(realSearch.id);
    console.log(`POIs : ${realPois.length}`);

    const sqlCalculatedClusters = await poiRepo.findClusters(realSearch.id);

    const sqlCalculatedInfos = clusterSummary(sqlCalculatedClusters);
    const jsInfos = clusterSummary(groupPois(realPois));

    compareClusters("SQL à la volée", sqlCalculatedInfos, "calcul JS", jsInfos);

    console.log("Exemple de cluster SQL calculés :", sqlCalculatedClusters[0]);

    // 5. Clusters calculés par le trigger pendant saveSearch
    const triggerInfos = clusterSummary(
      await poiRepo.findSavedClusters(realSearch.id),
    );
    compareClusters(
      "trigger",
      triggerInfos,
      "SQL à la volée",
      sqlCalculatedInfos,
    );

    // 6. Approche alternative : calcul déclenché depuis Node.js
    await poiRepo.saveClusters(realSearch.id);
    const nodeInfos = clusterSummary(
      await poiRepo.findSavedClusters(realSearch.id),
    );
    compareClusters("saveClusters", nodeInfos, "trigger", triggerInfos);

    // 7. Nouvel import : le trigger doit remplacer les clusters, sans doublons
    await poiRepo.refreshClusters(realSearch.id);
    const refreshedInfos = clusterSummary(
      await poiRepo.findSavedClusters(realSearch.id),
    );
    compareClusters(
      "après nouvel import",
      refreshedInfos,
      "trigger",
      triggerInfos,
    );
  } catch (error) {
    console.error("Erreur dans le script de test :", error);
  } finally {
    await pool.close();
    console.log("Connexion fermée.");
  }
}

runTestScript();
