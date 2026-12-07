-- AlterTable
ALTER TABLE `Employee` ADD COLUMN `twoFactorEnabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `twoFactorOtp` VARCHAR(191) NULL,
    ADD COLUMN `twoFactorOtpExpires` DATETIME(3) NULL;
