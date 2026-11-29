export function createCachedProvider({ osmProvider, repository }) {
  let lastSource = osmProvider.source;
  return {
    get source() {
      return lastSource;
    },
    async fetchPois({ center, bounds, signal }) {
      const search = await repository.findSearch(center);
      if (search) {
        lastSource = "SQL Server";
        return repository.findPois(search.id);
      }
      const pois = await osmProvider.fetchPois({
        center,
        bounds,
        signal,
      });
      lastSource = osmProvider.source;

      repository
        .saveSearch({ center, bounds, pois })
        .catch((error) =>
          console.error("Sauvegarde du cache impossible :", error),
        );
        
      return pois;
    },
    async fetchClusters({ center }) {
      const search = await repository.findSearch(center);
      if (!search) return;
      return repository.findSavedClusters(search.id);
    },
  };
}
