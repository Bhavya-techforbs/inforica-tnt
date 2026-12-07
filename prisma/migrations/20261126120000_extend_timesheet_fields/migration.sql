-- AlterTable
ALTER TABLE `Timesheet` ADD COLUMN `timeliveId` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Timesheet_timeliveId_key` ON `Timesheet`(`timeliveId`);

-- CreateIndex
CREATE UNIQUE INDEX `Timesheet_employeeId_weekStart_key` ON `Timesheet`(`employeeId`, `weekStart`);
