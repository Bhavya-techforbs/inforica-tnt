-- CreateTable
CREATE TABLE IF NOT EXISTS `Organization` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `domain` VARCHAR(100) NULL,
    `microsoftTenantId` VARCHAR(100) NULL,
    `googleDomain` VARCHAR(100) NULL,
    `logoUrl` VARCHAR(500) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Organization_slug_key`(`slug`),
    UNIQUE INDEX `Organization_microsoftTenantId_key`(`microsoftTenantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable Employee
ALTER TABLE `Employee`
    ADD COLUMN `organizationId` VARCHAR(191) NULL,
    ADD COLUMN `authProvider` VARCHAR(20) NOT NULL DEFAULT 'LOCAL',
    ADD COLUMN `microsoftOid` VARCHAR(100) NULL,
    ADD COLUMN `googleSub` VARCHAR(100) NULL;

-- AlterTable Department
DROP INDEX `Department_name_key` ON `Department`;
ALTER TABLE `Department`
    MODIFY `name` VARCHAR(100) NOT NULL,
    ADD COLUMN `organizationId` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `Department_name_organizationId_key` ON `Department`(`name`, `organizationId`);

-- AlterTable Client
ALTER TABLE `Client`
    ADD COLUMN `organizationId` VARCHAR(191) NULL;

-- AlterTable Project
DROP INDEX `Project_code_key` ON `Project`;
ALTER TABLE `Project`
    ADD COLUMN `organizationId` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `Project_code_organizationId_key` ON `Project`(`code`, `organizationId`);

-- AlterTable Task
ALTER TABLE `Task`
    ADD COLUMN `organizationId` VARCHAR(191) NULL;

-- AlterTable Timesheet
ALTER TABLE `Timesheet`
    ADD COLUMN `organizationId` VARCHAR(191) NULL;

-- AddForeignKeys
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Department` ADD CONSTRAINT `Department_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Client` ADD CONSTRAINT `Client_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Project` ADD CONSTRAINT `Project_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Task` ADD CONSTRAINT `Task_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Timesheet` ADD CONSTRAINT `Timesheet_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

