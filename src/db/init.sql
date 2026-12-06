IF DB_ID('drivespot') IS NULL
    CREATE DATABASE drivespot;
GO

USE drivespot;
GO

IF OBJECT_ID('Searches', 'U') IS NULL
BEGIN
    CREATE TABLE Searches(
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        latitude DECIMAL(9,6) NOT NULL,
        longitude DECIMAL(9,6) NOT NULL,
        label VARCHAR(255) NOT NULL,
        coordinates VARCHAR(255) NOT NULL,      
        north_bound DECIMAL(9,6) NOT NULL,
        south_bound DECIMAL(9,6) NOT NULL,
        east_bound DECIMAL(9,6) NOT NULL,
        west_bound DECIMAL(9,6) NOT NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'EN_COURS'
            CHECK (status IN ('EN_COURS', 'TERMINE')),
        CONSTRAINT UQ_Searches_Coordinates UNIQUE (coordinates)
    );
END
GO

IF OBJECT_ID('Clusters', 'U') IS NULL
BEGIN
    CREATE TABLE Clusters(
        id VARCHAR(255) NOT NULL,
        latitude DECIMAL(9,6) NOT NULL,
        longitude DECIMAL(9,6) NOT NULL,
        grid_latitude DECIMAL(9,3) NOT NULL,
        grid_longitude DECIMAL(9,3) NOT NULL,
        category_count INT NOT NULL,
        count INT NOT NULL,
        id_search INT NOT NULL,
        CONSTRAINT FK_Clusters_Searches_id
            FOREIGN KEY (id_search) REFERENCES Searches(id),
        CONSTRAINT PK_Clusters PRIMARY KEY CLUSTERED (id_search, id)
    )
END
GO

IF OBJECT_ID('Pois', 'U') IS NULL
BEGIN
    CREATE TABLE Pois(
        id VARCHAR(255) NOT NULL PRIMARY KEY,
        osm_type VARCHAR(5) NOT NULL
            CHECK (osm_type IN ('way', 'node')),
        osm_id BIGINT NOT NULL,
        name VARCHAR(255) NOT NULL,
        category VARCHAR(64) NOT NULL,
        category_label VARCHAR(64) NOT NULL,
        latitude DECIMAL(9,6) NOT NULL,
        longitude DECIMAL(9,6) NOT NULL,
        source VARCHAR(64),
        CONSTRAINT UQ_Pois_OsmType_OsmId
            UNIQUE(osm_type, osm_id)
    );
END
GO

IF OBJECT_ID('Tags', 'U') IS NULL
BEGIN
    CREATE TABLE Tags(
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        type NVARCHAR(64) NOT NULL,
        value NVARCHAR(255) NOT NULL,
        CONSTRAINT UQ_Tags_Type_Value
            UNIQUE (type, value)
    )
END
GO

IF OBJECT_ID('Tags_Pois', 'U') IS NULL
BEGIN
    CREATE TABLE Tags_Pois(
        id_tag INT NOT NULL,
        id_poi VARCHAR(255) NOT NULL,
        CONSTRAINT FK_Tags_Pois_Pois_id
            FOREIGN KEY (id_poi) REFERENCES Pois(id),
        CONSTRAINT FK_Tags_Pois_Tags_id
            FOREIGN KEY (id_tag) REFERENCES Tags(id),
        CONSTRAINT PK_Tags_Pois PRIMARY KEY CLUSTERED (id_poi, id_tag)
    )
END
GO

IF OBJECT_ID('Pois_Searches', 'U') IS NULL
BEGIN
    CREATE TABLE Pois_Searches(
        id_poi VARCHAR(255) NOT NULL,
        id_search INT NOT NULL,
        -- Cluster auquel appartient le POI pour cette recherche (NULL si hors cluster).
        -- Rempli par le trigger TR_Searches_ImportTermine, lu par findSavedClusters.
        id_cluster VARCHAR(255) NULL,
        CONSTRAINT FK_Pois_Searches_Searches_id 
            FOREIGN KEY (id_search) REFERENCES Searches(id),
        CONSTRAINT FK_Pois_Searches_Pois_id 
            FOREIGN KEY (id_poi) REFERENCES Pois(id),
        CONSTRAINT PK_Pois_Searches PRIMARY KEY CLUSTERED (id_search, id_poi)
    )
END
GO

-- Base créée avant l'ajout de id_cluster : on ajoute la colonne.
IF COL_LENGTH('Pois_Searches', 'id_cluster') IS NULL
    ALTER TABLE Pois_Searches ADD id_cluster VARCHAR(255) NULL;
GO

-- Retrouve directement les POI d'un cluster sans recalculer ROUND à la lecture.
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_Pois_Searches_Cluster'
      AND object_id = OBJECT_ID('Pois_Searches')
)
    CREATE INDEX IX_Pois_Searches_Cluster
        ON Pois_Searches (id_search, id_cluster);
GO 

CREATE OR ALTER TRIGGER TR_Searches_ImportTermine
ON Searches
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    -- Les recherches dont le statut vient de passer à 'TERMINE'

    -- On crée une variable table qui ne contient qu'une colonne id
    DECLARE @termine TABLE (id INT PRIMARY KEY);

    -- On met dans la table les recherche qui n'étaient pas sur TERMINE 
    -- avant modification, et qui viennent de passer sur TERMINE après modification
    INSERT INTO @termine (id)
    SELECT i.id
    -- inserted = l'état après modification = les lignes search après l'update
    FROM inserted i
    -- deleted = l'état avant modification = les lignes search avant l'update
    JOIN deleted d ON d.id = i.id
    WHERE i.status = 'TERMINE' AND d.status <> 'TERMINE';

    -- 1. Supprimer leurs anciens clusters
    DELETE c
    FROM Clusters c
    JOIN @termine t ON t.id = c.id_search;

    -- 2. Recalculer et insérer (la requête de saveClusters)
    WITH poiCells AS (
        SELECT
            ps.id_search,
            p.category, p.latitude, p.longitude,
            cell.grid_lat, cell.grid_lon,
            CONCAT(cell.grid_lat, ':', cell.grid_lon) AS id_cluster
        FROM Pois p
        JOIN Pois_Searches ps ON ps.id_poi = p.id
        JOIN @termine t ON t.id = ps.id_search
        CROSS APPLY (
            SELECT CAST(ROUND(p.latitude, 3) AS DECIMAL(9,3)) AS grid_lat,
                   CAST(ROUND(p.longitude, 3) AS DECIMAL(9,3)) AS grid_lon
        ) AS cell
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
        id_cluster, 
        AVG(latitude), 
        AVG(longitude), 
        grid_lat, 
        grid_lon,
        COUNT(DISTINCT category), 
        COUNT(*), id_search
    FROM poiCells
    GROUP BY id_search, id_cluster, grid_lat, grid_lon
    -- Le seuil de catégories de POI différentes pour regrouper en cluster est de 3, 
    -- écrit en dur
    HAVING COUNT(DISTINCT category) >= 3;

    -- 3. Mémoriser le cluster de chaque POI (NULL si sa case n'est pas un cluster)
    UPDATE ps
    SET id_cluster = c.id
    FROM Pois_Searches ps
    JOIN @termine t ON t.id = ps.id_search
    JOIN Pois p ON p.id = ps.id_poi
    CROSS APPLY (
        SELECT CONCAT(
            CAST(ROUND(p.latitude, 3) AS DECIMAL(9,3)), ':',
            CAST(ROUND(p.longitude, 3) AS DECIMAL(9,3))
        ) AS id_cluster
    ) AS cell
    LEFT JOIN Clusters c
        ON c.id_search = ps.id_search AND c.id = cell.id_cluster;
END
GO