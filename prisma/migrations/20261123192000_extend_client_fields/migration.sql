-- AlterTable
ALTER TABLE `Client` ADD COLUMN `address2` VARCHAR(500) NULL,
    ADD COLUMN `fax` VARCHAR(50) NULL,
    ADD COLUMN `notes` TEXT NULL,
    ADD COLUMN `telephone2` VARCHAR(50) NULL,
    ADD COLUMN `timeliveId` INTEGER NULL,
    ADD COLUMN `website` VARCHAR(255) NULL,
    MODIFY `name` VARCHAR(191) NOT NULL,
    MODIFY `nickname` VARCHAR(191) NULL,
    MODIFY `address` VARCHAR(500) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Client_timeliveId_key` ON `Client`(`timeliveId`);
