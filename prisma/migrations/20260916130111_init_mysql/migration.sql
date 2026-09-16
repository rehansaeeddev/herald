-- CreateTable
CREATE TABLE `Session` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `state` VARCHAR(191) NOT NULL,
    `isOnline` BOOLEAN NOT NULL DEFAULT false,
    `scope` TEXT NULL,
    `expires` DATETIME(3) NULL,
    `accessToken` TEXT NOT NULL,
    `userId` BIGINT NULL,
    `firstName` VARCHAR(191) NULL,
    `lastName` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `accountOwner` BOOLEAN NOT NULL DEFAULT false,
    `locale` VARCHAR(191) NULL,
    `collaborator` BOOLEAN NULL DEFAULT false,
    `emailVerified` BOOLEAN NULL DEFAULT false,
    `refreshToken` TEXT NULL,
    `refreshTokenExpires` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WhatsAppConnection` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'disconnected',
    `connectedVia` VARCHAR(191) NULL,
    `phoneNumberId` VARCHAR(191) NULL,
    `wabaId` VARCHAR(191) NULL,
    `phoneNumber` VARCHAR(191) NULL,
    `displayName` VARCHAR(191) NULL,
    `businessCategory` VARCHAR(191) NULL,
    `timezone` VARCHAR(191) NULL,
    `businessDescription` TEXT NULL,
    `accessTokenEncrypted` TEXT NULL,
    `tokenExpiresAt` DATETIME(3) NULL,
    `webhookVerifyToken` VARCHAR(191) NULL,
    `requireOptIn` BOOLEAN NOT NULL DEFAULT true,
    `allowUtility` BOOLEAN NOT NULL DEFAULT true,
    `allowMarketing` BOOLEAN NOT NULL DEFAULT true,
    `defaultLanguage` VARCHAR(191) NOT NULL DEFAULT 'en',
    `quietHours` VARCHAR(191) NULL,
    `signatureVerification` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `WhatsAppConnection_shop_key`(`shop`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Contact` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `waId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `optIn` BOOLEAN NOT NULL DEFAULT false,
    `consentStatus` VARCHAR(191) NOT NULL DEFAULT 'none',
    `optInSource` VARCHAR(191) NULL,
    `optInAt` DATETIME(3) NULL,
    `shopifyCustomerId` VARCHAR(191) NULL,
    `ordersCount` INTEGER NOT NULL DEFAULT 0,
    `totalSpendCents` INTEGER NOT NULL DEFAULT 0,
    `tags` JSON NULL,
    `lastMessageAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Contact_shop_idx`(`shop`),
    INDEX `Contact_shop_optIn_idx`(`shop`, `optIn`),
    INDEX `Contact_shop_consentStatus_idx`(`shop`, `consentStatus`),
    UNIQUE INDEX `Contact_shop_waId_key`(`shop`, `waId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Conversation` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `contactId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `assignedToId` VARCHAR(191) NULL,
    `unread` BOOLEAN NOT NULL DEFAULT false,
    `lastMessagePreview` TEXT NULL,
    `lastMessageAt` DATETIME(3) NULL,
    `windowExpiresAt` DATETIME(3) NULL,
    `tags` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Conversation_shop_idx`(`shop`),
    INDEX `Conversation_shop_status_idx`(`shop`, `status`),
    INDEX `Conversation_shop_unread_idx`(`shop`, `unread`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Message` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `conversationId` VARCHAR(191) NOT NULL,
    `waMessageId` VARCHAR(191) NULL,
    `direction` VARCHAR(191) NOT NULL,
    `fromBot` BOOLEAN NOT NULL DEFAULT false,
    `type` VARCHAR(191) NOT NULL DEFAULT 'text',
    `body` TEXT NULL,
    `templateName` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'sent',
    `errorReason` TEXT NULL,
    `sentByUserId` VARCHAR(191) NULL,
    `timestamp` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Message_shop_idx`(`shop`),
    INDEX `Message_conversationId_idx`(`conversationId`),
    INDEX `Message_waMessageId_idx`(`waMessageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Automation` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL DEFAULT 'custom',
    `trigger` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'draft',
    `config` JSON NULL,
    `sendsCount` INTEGER NOT NULL DEFAULT 0,
    `revenueCents` INTEGER NOT NULL DEFAULT 0,
    `lastSentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Automation_shop_idx`(`shop`),
    INDEX `Automation_shop_status_idx`(`shop`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AutomationStep` (
    `id` VARCHAR(191) NOT NULL,
    `automationId` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL,
    `templateName` VARCHAR(191) NULL,
    `delayMinutes` INTEGER NOT NULL DEFAULT 0,
    `body` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AutomationStep_automationId_idx`(`automationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Template` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL DEFAULT 'utility',
    `language` VARCHAR(191) NOT NULL DEFAULT 'en',
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `body` TEXT NOT NULL,
    `footer` TEXT NULL,
    `buttons` JSON NULL,
    `variablesExample` JSON NULL,
    `metaTemplateId` VARCHAR(191) NULL,
    `rejectionReason` TEXT NULL,
    `sendsCount` INTEGER NOT NULL DEFAULT 0,
    `lastUsedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Template_shop_idx`(`shop`),
    UNIQUE INDEX `Template_shop_name_language_key`(`shop`, `name`, `language`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Segment` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `criteria` JSON NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `cachedCount` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Segment_shop_idx`(`shop`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Campaign` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'draft',
    `segmentId` VARCHAR(191) NULL,
    `templateName` VARCHAR(191) NULL,
    `scheduledAt` DATETIME(3) NULL,
    `sentAt` DATETIME(3) NULL,
    `sentCount` INTEGER NOT NULL DEFAULT 0,
    `deliveredCount` INTEGER NOT NULL DEFAULT 0,
    `repliedCount` INTEGER NOT NULL DEFAULT 0,
    `revenueCents` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Campaign_shop_idx`(`shop`),
    INDEX `Campaign_shop_status_idx`(`shop`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TeamMember` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'agent',
    `status` VARCHAR(191) NOT NULL DEFAULT 'invited',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `TeamMember_shop_idx`(`shop`),
    UNIQUE INDEX `TeamMember_shop_email_key`(`shop`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ActivityEvent` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `tone` VARCHAR(191) NOT NULL DEFAULT 'info',
    `text` TEXT NOT NULL,
    `meta` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ActivityEvent_shop_idx`(`shop`),
    INDEX `ActivityEvent_shop_category_idx`(`shop`, `category`),
    INDEX `ActivityEvent_shop_createdAt_idx`(`shop`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChatbotConfig` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `botName` VARCHAR(191) NOT NULL DEFAULT 'Herald Assistant',
    `tone` VARCHAR(191) NOT NULL DEFAULT 'friendly',
    `language` VARCHAR(191) NOT NULL DEFAULT 'en',
    `role` VARCHAR(191) NOT NULL DEFAULT 'hybrid',
    `systemPrompt` TEXT NULL,
    `dataAccess` JSON NULL,
    `escalateOnAsk` BOOLEAN NOT NULL DEFAULT true,
    `escalateOnFail` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ChatbotConfig_shop_key`(`shop`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Checkout` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `checkoutId` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `waId` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `lineItems` JSON NULL,
    `totalCents` INTEGER NOT NULL DEFAULT 0,
    `currency` VARCHAR(191) NULL,
    `abandonedAt` DATETIME(3) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `contactedAt` DATETIME(3) NULL,
    `recoveredAt` DATETIME(3) NULL,
    `recoveredOrderId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Checkout_shop_status_idx`(`shop`, `status`),
    UNIQUE INDEX `Checkout_shop_checkoutId_key`(`shop`, `checkoutId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ShopOrder` (
    `id` VARCHAR(191) NOT NULL,
    `shop` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `orderNumber` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `waId` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `lineItems` JSON NULL,
    `totalCents` INTEGER NOT NULL DEFAULT 0,
    `currency` VARCHAR(191) NULL,
    `financialStatus` VARCHAR(191) NULL,
    `fulfillmentStatus` VARCHAR(191) NULL,
    `isCod` BOOLEAN NOT NULL DEFAULT false,
    `codStatus` VARCHAR(191) NOT NULL DEFAULT 'none',
    `checkoutId` VARCHAR(191) NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ShopOrder_shop_idx`(`shop`),
    INDEX `ShopOrder_shop_isCod_idx`(`shop`, `isCod`),
    UNIQUE INDEX `ShopOrder_shop_orderId_key`(`shop`, `orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Conversation` ADD CONSTRAINT `Conversation_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_conversationId_fkey` FOREIGN KEY (`conversationId`) REFERENCES `Conversation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AutomationStep` ADD CONSTRAINT `AutomationStep_automationId_fkey` FOREIGN KEY (`automationId`) REFERENCES `Automation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Campaign` ADD CONSTRAINT `Campaign_segmentId_fkey` FOREIGN KEY (`segmentId`) REFERENCES `Segment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
