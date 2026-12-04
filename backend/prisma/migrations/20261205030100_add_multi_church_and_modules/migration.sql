-- AlterTable
ALTER TABLE `announcements` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `attendance` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `donations` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `events` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `families` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `gallery` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `members` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `ministries` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `notifications` ADD COLUMN `category` VARCHAR(60) NOT NULL DEFAULT 'GENERAL',
    ADD COLUMN `church_id` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `dedup_key` VARCHAR(180) NULL,
    ADD COLUMN `read_at` DATETIME(3) NULL,
    ADD COLUMN `scheduled_for` DATETIME(3) NULL,
    ADD COLUMN `status` VARCHAR(30) NOT NULL DEFAULT 'SENT';

-- AlterTable
ALTER TABLE `pastoral_visits` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `prayer_requests` ADD COLUMN `church_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `must_change_password` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `worship_schedules` ADD COLUMN `church_id` INTEGER NULL;

-- CreateTable
CREATE TABLE `notification_preferences` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `church_id` INTEGER NOT NULL,
    `category` VARCHAR(60) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `notification_preferences_church_id_user_id_idx`(`church_id`, `user_id`),
    UNIQUE INDEX `notification_preferences_user_id_church_id_category_key`(`user_id`, `church_id`, `category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `device_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `church_id` INTEGER NOT NULL,
    `token` VARCHAR(255) NOT NULL,
    `platform` VARCHAR(30) NOT NULL DEFAULT 'android',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `device_tokens_church_id_user_id_idx`(`church_id`, `user_id`),
    UNIQUE INDEX `device_tokens_user_id_church_id_token_key`(`user_id`, `church_id`, `token`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `church_invitations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `code` VARCHAR(64) NOT NULL,
    `invited_email` VARCHAR(200) NULL,
    `invited_name` VARCHAR(200) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    `expires_at` DATETIME(3) NOT NULL,
    `created_by` INTEGER NOT NULL,
    `accepted_by_user_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `church_invitations_code_key`(`code`),
    INDEX `church_invitations_church_id_status_idx`(`church_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `offerings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `payment_method` VARCHAR(60) NOT NULL,
    `offering_date` DATE NOT NULL,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `offerings_church_id_idx`(`church_id`),
    INDEX `offerings_offering_date_idx`(`offering_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expenses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NULL,
    `category` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `payment_method` VARCHAR(60) NOT NULL,
    `expense_date` DATE NOT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `expenses_church_id_idx`(`church_id`),
    INDEX `expenses_expense_date_idx`(`expense_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `churches` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `denomination` VARCHAR(120) NULL,
    `state` VARCHAR(100) NOT NULL,
    `district` VARCHAR(100) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `address` TEXT NULL,
    `logo_url` VARCHAR(500) NULL,
    `pastor_name` VARCHAR(150) NULL,
    `pastor_phone` VARCHAR(30) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `registration_status` VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
    `rejection_reason` VARCHAR(500) NULL,
    `approved_at` DATETIME(3) NULL,
    `approved_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `churches_church_code_key`(`church_code`),
    INDEX `churches_state_district_city_idx`(`state`, `district`, `city`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `member_churches` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `church_id` INTEGER NOT NULL,
    `membership_type` VARCHAR(20) NOT NULL DEFAULT 'PRIMARY',
    `membership_no` VARCHAR(50) NULL,
    `approval_status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `member_churches_church_id_approval_status_idx`(`church_id`, `approval_status`),
    UNIQUE INDEX `member_churches_user_id_church_id_key`(`user_id`, `church_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders_of_service` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `service_date` DATETIME(3) NOT NULL,
    `service_time` VARCHAR(50) NULL,
    `worship_type` VARCHAR(100) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `orders_of_service_church_id_status_service_date_idx`(`church_id`, `status`, `service_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_of_service_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `item_type` VARCHAR(60) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `assigned_person` VARCHAR(150) NULL,
    `bible_reference` VARCHAR(150) NULL,
    `song_info` VARCHAR(255) NULL,
    `notes` TEXT NULL,

    INDEX `order_of_service_items_order_id_sort_order_idx`(`order_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `volunteer_departments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` VARCHAR(300) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `volunteer_departments_church_id_idx`(`church_id`),
    UNIQUE INDEX `volunteer_departments_church_id_name_key`(`church_id`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `volunteer_memberships` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `department_id` INTEGER NOT NULL,
    `member_id` INTEGER NOT NULL,
    `role` VARCHAR(80) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `volunteer_memberships_church_id_member_id_idx`(`church_id`, `member_id`),
    UNIQUE INDEX `volunteer_memberships_department_id_member_id_key`(`department_id`, `member_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `volunteer_assignments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `department_id` INTEGER NOT NULL,
    `member_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `assignment_date` DATETIME(3) NOT NULL,
    `start_time` VARCHAR(30) NULL,
    `end_time` VARCHAR(30) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'SCHEDULED',
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `volunteer_assignments_church_id_assignment_date_idx`(`church_id`, `assignment_date`),
    INDEX `volunteer_assignments_member_id_idx`(`member_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `baptism_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `member_id` INTEGER NULL,
    `member_name` VARCHAR(200) NOT NULL,
    `baptism_date` DATETIME(3) NOT NULL,
    `baptism_place` VARCHAR(200) NULL,
    `officiating_pastor` VARCHAR(200) NULL,
    `baptism_type` VARCHAR(50) NOT NULL DEFAULT 'INFANT',
    `certificate_number` VARCHAR(100) NOT NULL,
    `parents_names` VARCHAR(300) NULL,
    `notes` TEXT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `baptism_records_church_id_baptism_date_idx`(`church_id`, `baptism_date`),
    INDEX `baptism_records_member_id_idx`(`member_id`),
    UNIQUE INDEX `baptism_records_church_id_certificate_number_key`(`church_id`, `certificate_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `confirmation_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `member_id` INTEGER NULL,
    `member_name` VARCHAR(200) NOT NULL,
    `confirmation_date` DATETIME(3) NOT NULL,
    `confirmation_place` VARCHAR(200) NULL,
    `officiating_bishop` VARCHAR(200) NULL,
    `certificate_number` VARCHAR(100) NOT NULL,
    `remarks` TEXT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `confirmation_records_church_id_confirmation_date_idx`(`church_id`, `confirmation_date`),
    INDEX `confirmation_records_member_id_idx`(`member_id`),
    UNIQUE INDEX `confirmation_records_church_id_certificate_number_key`(`church_id`, `certificate_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `marriage_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `groom_member_id` INTEGER NULL,
    `groom_name` VARCHAR(200) NOT NULL,
    `bride_member_id` INTEGER NULL,
    `bride_name` VARCHAR(200) NOT NULL,
    `marriage_date` DATETIME(3) NOT NULL,
    `certificate_number` VARCHAR(100) NOT NULL,
    `marriage_venue` VARCHAR(200) NULL,
    `officiating_pastor` VARCHAR(200) NULL,
    `witness_names` VARCHAR(300) NULL,
    `remarks` TEXT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `marriage_records_church_id_marriage_date_idx`(`church_id`, `marriage_date`),
    INDEX `marriage_records_groom_member_id_idx`(`groom_member_id`),
    INDEX `marriage_records_bride_member_id_idx`(`bride_member_id`),
    UNIQUE INDEX `marriage_records_church_id_certificate_number_key`(`church_id`, `certificate_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `funeral_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `member_id` INTEGER NULL,
    `deceased_name` VARCHAR(200) NOT NULL,
    `date_of_death` DATETIME(3) NOT NULL,
    `funeral_date` DATETIME(3) NULL,
    `funeral_venue` VARCHAR(200) NULL,
    `burial_location` VARCHAR(200) NULL,
    `officiating_pastor` VARCHAR(200) NULL,
    `certificate_number` VARCHAR(100) NOT NULL,
    `next_of_kin_name` VARCHAR(200) NULL,
    `next_of_kin_contact` VARCHAR(100) NULL,
    `remarks` TEXT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `funeral_records_church_id_date_of_death_idx`(`church_id`, `date_of_death`),
    INDEX `funeral_records_member_id_idx`(`member_id`),
    UNIQUE INDEX `funeral_records_church_id_certificate_number_key`(`church_id`, `certificate_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `church_documents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `category` VARCHAR(80) NOT NULL DEFAULT 'Other',
    `visibility` ENUM('ADMIN_ONLY', 'PASTOR_AND_ADMIN', 'ALL_APPROVED_MEMBERS') NOT NULL DEFAULT 'ADMIN_ONLY',
    `expiry_date` DATETIME(3) NULL,
    `review_date` DATETIME(3) NULL,
    `review_status` ENUM('PENDING', 'REVIEWED', 'OVERDUE') NOT NULL DEFAULT 'PENDING',
    `last_reviewed_at` DATETIME(3) NULL,
    `last_reviewed_by` INTEGER NULL,
    `renewal_of_document_id` INTEGER NULL,
    `renewal_notes` TEXT NULL,
    `original_file_name` VARCHAR(255) NOT NULL,
    `storage_key` VARCHAR(500) NOT NULL,
    `mime_type` VARCHAR(120) NOT NULL,
    `file_size` INTEGER NOT NULL,
    `uploaded_by` INTEGER NOT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `church_documents_church_id_category_idx`(`church_id`, `category`),
    INDEX `church_documents_church_id_visibility_idx`(`church_id`, `visibility`),
    INDEX `church_documents_church_id_expiry_date_idx`(`church_id`, `expiry_date`),
    INDEX `church_documents_church_id_review_status_idx`(`church_id`, `review_status`),
    INDEX `church_documents_church_id_created_at_idx`(`church_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `document_reviews` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `church_id` INTEGER NOT NULL,
    `document_id` INTEGER NOT NULL,
    `reviewed_by` INTEGER NOT NULL,
    `review_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `status` ENUM('PENDING', 'REVIEWED', 'OVERDUE') NOT NULL DEFAULT 'REVIEWED',
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `document_reviews_church_id_document_id_idx`(`church_id`, `document_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `announcements_church_id_idx` ON `announcements`(`church_id`);

-- CreateIndex
CREATE INDEX `attendance_church_id_idx` ON `attendance`(`church_id`);

-- CreateIndex
CREATE INDEX `donations_church_id_idx` ON `donations`(`church_id`);

-- CreateIndex
CREATE INDEX `events_church_id_idx` ON `events`(`church_id`);

-- CreateIndex
CREATE INDEX `families_church_id_idx` ON `families`(`church_id`);

-- CreateIndex
CREATE INDEX `gallery_church_id_idx` ON `gallery`(`church_id`);

-- CreateIndex
CREATE INDEX `members_church_id_idx` ON `members`(`church_id`);

-- CreateIndex
CREATE INDEX `ministries_church_id_idx` ON `ministries`(`church_id`);

-- CreateIndex
CREATE INDEX `notifications_church_id_user_id_is_read_idx` ON `notifications`(`church_id`, `user_id`, `is_read`);

-- CreateIndex
CREATE UNIQUE INDEX `notifications_church_id_user_id_dedup_key_key` ON `notifications`(`church_id`, `user_id`, `dedup_key`);

-- CreateIndex
CREATE INDEX `pastoral_visits_church_id_idx` ON `pastoral_visits`(`church_id`);

-- CreateIndex
CREATE INDEX `prayer_requests_church_id_idx` ON `prayer_requests`(`church_id`);

-- CreateIndex
CREATE INDEX `worship_schedules_church_id_idx` ON `worship_schedules`(`church_id`);

-- AddForeignKey
ALTER TABLE `member_churches` ADD CONSTRAINT `member_churches_church_id_fkey` FOREIGN KEY (`church_id`) REFERENCES `churches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders_of_service` ADD CONSTRAINT `orders_of_service_church_id_fkey` FOREIGN KEY (`church_id`) REFERENCES `churches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_of_service_items` ADD CONSTRAINT `order_of_service_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders_of_service`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `volunteer_memberships` ADD CONSTRAINT `volunteer_memberships_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `volunteer_departments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `volunteer_assignments` ADD CONSTRAINT `volunteer_assignments_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `volunteer_departments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `church_documents` ADD CONSTRAINT `church_documents_church_id_fkey` FOREIGN KEY (`church_id`) REFERENCES `churches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `church_documents` ADD CONSTRAINT `church_documents_renewal_of_document_id_fkey` FOREIGN KEY (`renewal_of_document_id`) REFERENCES `church_documents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `document_reviews` ADD CONSTRAINT `document_reviews_document_id_fkey` FOREIGN KEY (`document_id`) REFERENCES `church_documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

