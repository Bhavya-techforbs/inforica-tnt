-- AlterTable
ALTER TABLE `Employee` ADD COLUMN `taskAssignmentNotifications` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `taskUpdateNotifications` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `taskStatusNotifications` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `taskMentionNotifications` BOOLEAN NOT NULL DEFAULT true;
