-- AlterTable
ALTER TABLE `Employee` MODIFY `firstName` VARCHAR(50) NOT NULL,
    MODIFY `lastName` VARCHAR(50) NOT NULL,
    MODIFY `middleName` VARCHAR(50) NULL;

-- AlterTable
ALTER TABLE `Client` MODIFY `name` VARCHAR(50) NOT NULL,
    MODIFY `nickname` VARCHAR(50) NULL;

-- AlterTable
ALTER TABLE `Project` MODIFY `name` VARCHAR(50) NOT NULL,
    MODIFY `clientName` VARCHAR(50) NOT NULL,
    MODIFY `startDate` DATE NULL,
    MODIFY `endDate` DATE NULL,
    MODIFY `description` VARCHAR(750) NULL;

-- AlterTable
ALTER TABLE `Task` MODIFY `projectName` VARCHAR(50) NOT NULL,
    MODIFY `name` VARCHAR(50) NOT NULL,
    MODIFY `startDate` DATE NOT NULL,
    MODIFY `dueDate` DATE NULL,
    MODIFY `description` VARCHAR(750) NULL,
    MODIFY `workDescription` VARCHAR(1250) NULL;

-- AlterTable
ALTER TABLE `Timesheet` MODIFY `weekStart` DATE NOT NULL,
    MODIFY `rejectionComment` VARCHAR(1250) NULL;

-- AlterTable
ALTER TABLE `DailyTime` MODIFY `date` DATE NOT NULL;

-- AlterTable
ALTER TABLE `TaskComment` MODIFY `content` VARCHAR(1250) NOT NULL;
