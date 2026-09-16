-- CreateTable
CREATE TABLE `ScheduledJob` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `automationId` VARCHAR(191) NULL,
    `campaignId` VARCHAR(191) NULL,
    `waId` VARCHAR(191) NULL,
    `contactName` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `templateName` VARCHAR(191) NULL,
    `language` VARCHAR(191) NOT NULL DEFAULT 'en_US',
    `variables` JSON NULL,
    `runAt` DATETIME(3) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `lastError` TEXT NULL,
    `dedupeKey` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ScheduledJob_status_runAt_idx`(`status`, `runAt`),
    INDEX `ScheduledJob_shop_idx`(`shop`),
    UNIQUE INDEX `ScheduledJob_dedupeKey_key`(`dedupeKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
