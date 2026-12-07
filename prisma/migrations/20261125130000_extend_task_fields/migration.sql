-- AlterTable
ALTER TABLE `Task` ADD COLUMN `code` VARCHAR(50) NULL,
    ADD COLUMN `taskType` VARCHAR(50) NULL,
    ADD COLUMN `milestone` VARCHAR(100) NULL,
    ADD COLUMN `completedPercent` DOUBLE NULL DEFAULT 0,
    ADD COLUMN `isCompleted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `estimatedCost` DOUBLE NULL,
    ADD COLUMN `actualCost` DOUBLE NULL,
    ADD COLUMN `billableHours` DOUBLE NULL,
    ADD COLUMN `nonBillableHours` DOUBLE NULL,
    ADD COLUMN `duration` VARCHAR(191) NULL,
    MODIFY `projectName` VARCHAR(191) NOT NULL,
    MODIFY `name` VARCHAR(191) NOT NULL,
    MODIFY `description` TEXT NULL;
