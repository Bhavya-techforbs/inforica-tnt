-- AlterTable
ALTER TABLE `Employee` ADD COLUMN `timeliveId` INTEGER NULL,
    MODIFY `firstName` VARCHAR(100) NOT NULL,
    MODIFY `lastName` VARCHAR(100) NOT NULL,
    MODIFY `middleName` VARCHAR(100) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Employee_timeliveId_key` ON `Employee`(`timeliveId`);
