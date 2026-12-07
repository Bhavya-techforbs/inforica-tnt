-- AlterTable
ALTER TABLE `Project` ADD COLUMN `timeliveId` INTEGER NULL,
    ADD COLUMN `projectType` VARCHAR(100) NULL,
    ADD COLUMN `estimatedDuration` DOUBLE NULL,
    ADD COLUMN `isDisabled` BOOLEAN NOT NULL DEFAULT false,
    MODIFY `name` VARCHAR(191) NOT NULL,
    MODIFY `clientName` VARCHAR(191) NOT NULL,
    MODIFY `description` TEXT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Project_timeliveId_key` ON `Project`(`timeliveId`);
