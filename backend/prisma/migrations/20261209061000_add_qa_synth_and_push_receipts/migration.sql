-- AlterTable: add explicit synthetic QA test marker to members
ALTER TABLE `members` ADD COLUMN `is_synthetic_qa_test` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable: persistent Expo push ticket and receipt tracking
CREATE TABLE `push_delivery_receipts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `member_id` INTEGER NOT NULL,
    `occasion_type` VARCHAR(30) NOT NULL,
    `occasion_year` INTEGER NOT NULL,
    `ticket_id` VARCHAR(120) NOT NULL,
    `device_token_id` INTEGER NOT NULL,
    `push_status` VARCHAR(30) NOT NULL DEFAULT 'ACCEPTED',
    `receipt_status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    `provider_error_code` VARCHAR(80) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_checked_at` DATETIME(3) NULL,

    UNIQUE INDEX `push_delivery_receipts_ticket_id_key`(`ticket_id`),
    INDEX `push_delivery_receipts_receipt_status_created_at_idx`(`receipt_status`, `created_at`),
    INDEX `push_delivery_receipts_church_id_user_id_idx`(`church_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
