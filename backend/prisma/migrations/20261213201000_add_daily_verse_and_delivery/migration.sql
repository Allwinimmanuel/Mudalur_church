-- CreateTable: daily_verses
CREATE TABLE `daily_verses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `verse_date` VARCHAR(10) NOT NULL,
    `book_index` INTEGER NOT NULL,
    `book_name` VARCHAR(100) NOT NULL,
    `chapter` INTEGER NOT NULL,
    `verse` INTEGER NOT NULL,
    `reference` VARCHAR(120) NOT NULL,
    `verse_text` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `daily_verses_verse_date_key`(`verse_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: daily_verse_deliveries
CREATE TABLE `daily_verse_deliveries` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `verse_date` VARCHAR(10) NOT NULL,
    `church_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `member_id` INTEGER NOT NULL,
    `reference` VARCHAR(120) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    `attempt_count` INTEGER NOT NULL DEFAULT 0,
    `failure_reason` VARCHAR(255) NULL,
    `delivered_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `daily_verse_deliveries_verse_date_church_id_user_id_key`(`verse_date`, `church_id`, `user_id`),
    INDEX `daily_verse_deliveries_church_id_verse_date_idx`(`church_id`, `verse_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
