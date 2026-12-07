-- CreateTable
CREATE TABLE IF NOT EXISTS `TeamsIntegration` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employeeId` INTEGER NOT NULL,
    `teamsUserId` VARCHAR(191) NOT NULL,
    `teamsUserName` VARCHAR(191) NULL,
    `teamsTenantId` VARCHAR(191) NULL,
    `conversationId` VARCHAR(500) NULL,
    `serviceUrl` VARCHAR(500) NULL,
    `pairingCode` VARCHAR(50) NULL,
    `pairingExpires` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `TeamsIntegration_employeeId_key`(`employeeId`),
    UNIQUE INDEX `TeamsIntegration_teamsUserId_key`(`teamsUserId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TeamsIntegration` ADD CONSTRAINT `TeamsIntegration_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
