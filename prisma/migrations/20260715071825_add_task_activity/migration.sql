-- CreateTable
CREATE TABLE IF NOT EXISTS `TaskActivity` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `taskId` INTEGER NOT NULL,
    `userName` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `details` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TaskActivity` ADD CONSTRAINT `TaskActivity_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `Task`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Update Task and TaskComment columns to JSON for MySQL compatibility (previously TEXT[] in Postgres)
ALTER TABLE `Task` MODIFY COLUMN `attachmentFileNames` JSON NOT NULL DEFAULT (JSON_ARRAY());
ALTER TABLE `TaskComment` MODIFY COLUMN `attachmentFileNames` JSON NOT NULL DEFAULT (JSON_ARRAY());
