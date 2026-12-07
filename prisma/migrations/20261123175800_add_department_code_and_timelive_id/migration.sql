-- AlterTable
ALTER TABLE `Department` ADD COLUMN `code` VARCHAR(50) NULL,
    ADD COLUMN `timeliveId` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Department_timeliveId_key` ON `Department`(`timeliveId`);
