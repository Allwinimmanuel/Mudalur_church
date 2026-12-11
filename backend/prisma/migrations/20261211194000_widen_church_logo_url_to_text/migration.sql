-- AlterTable: widen churches.logo_url from VARCHAR(500) to TEXT (non-destructive, preserves all existing values)
ALTER TABLE `churches` MODIFY COLUMN `logo_url` TEXT NULL;
