-- Vide toutes les tables de drivespot sans les supprimer (schéma, contraintes et trigger conservés).
USE drivespot;
GO

SET NOCOUNT ON;

DECLARE @tables TABLE (name NVARCHAR(300));
INSERT INTO @tables (name)
SELECT QUOTENAME(SCHEMA_NAME(schema_id)) + '.' + QUOTENAME(name)
FROM sys.tables
WHERE is_ms_shipped = 0;

DECLARE @sql NVARCHAR(MAX) = N'';

-- 1. Désactiver les clés étrangères pour supprimer dans n'importe quel ordre
SELECT @sql += N'ALTER TABLE ' + name + N' NOCHECK CONSTRAINT ALL;' FROM @tables;
-- 2. Supprimer les lignes (TRUNCATE est interdit sur une table référencée par une clé étrangère)
SELECT @sql += N'DELETE FROM ' + name + N';' FROM @tables;
-- 3. Réactiver et revérifier les clés étrangères
SELECT @sql += N'ALTER TABLE ' + name + N' WITH CHECK CHECK CONSTRAINT ALL;' FROM @tables;
-- 4. Repartir de 1 pour les colonnes IDENTITY déjà utilisées
SELECT @sql += N'DBCC CHECKIDENT (''' + QUOTENAME(OBJECT_SCHEMA_NAME(object_id)) + '.' + QUOTENAME(OBJECT_NAME(object_id)) + N''', RESEED, 0) WITH NO_INFOMSGS;'
FROM sys.identity_columns
WHERE OBJECTPROPERTY(object_id, 'IsMSShipped') = 0 AND last_value IS NOT NULL;

BEGIN TRANSACTION;
EXEC sp_executesql @sql;
COMMIT;
GO
