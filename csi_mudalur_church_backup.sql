-- MySQL dump 10.13  Distrib 8.0.43, for Win64 (x86_64)
--
-- Host: localhost    Database: csi_mudalur_church
-- ------------------------------------------------------
-- Server version	8.0.43

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `activity_logs`
--

DROP TABLE IF EXISTS `activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `action` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_id` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `details` text COLLATE utf8mb4_unicode_ci,
  `ip_address` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `activity_logs_created_at_idx` (`created_at`),
  KEY `activity_logs_user_id_fkey` (`user_id`),
  CONSTRAINT `activity_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=470 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs`
--

LOCK TABLES `activity_logs` WRITE;
/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
INSERT INTO `activity_logs` VALUES (1,1,'LOGIN_OTP','User','1',NULL,'::1','2026-11-27 05:51:46.314'),(2,2,'REGISTER_EMAIL_OTP','Member','1',NULL,'::1','2026-11-27 09:46:47.130'),(3,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-27 09:48:23.532'),(4,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-27 09:58:41.047'),(5,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 10:31:19.529'),(6,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 10:51:16.969'),(7,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 11:20:59.659'),(8,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 12:09:45.228'),(9,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 13:47:51.175'),(10,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 13:52:34.778'),(11,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 13:53:08.067'),(12,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 15:30:01.650'),(13,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 15:34:31.934'),(14,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-27 15:38:37.305'),(15,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 15:40:10.887'),(16,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-27 15:51:37.439'),(17,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-27 16:12:34.482'),(18,4,'REGISTER_EMAIL_OTP','Member','3',NULL,'::1','2026-11-27 16:15:45.296'),(19,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-27 16:16:24.866'),(20,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-27 16:41:14.417'),(21,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 04:00:06.924'),(22,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 04:01:33.904'),(23,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 04:37:11.009'),(24,3,'CREATE_MEMBER','Member','4',NULL,NULL,'2026-11-28 04:41:16.084'),(25,3,'CREATE_FAMILY','Family','1',NULL,'::1','2026-11-28 04:46:13.230'),(26,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 05:01:37.837'),(27,3,'ADD_FAMILY_MEMBER','Family','1','Member 1 -> Member','::1','2026-11-28 05:02:14.589'),(28,3,'ADD_FAMILY_MEMBER','Family','1','Member 4 -> Member','::1','2026-11-28 05:03:15.369'),(29,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 05:32:05.665'),(30,3,'BULK_IMPORT_MEMBERS','Member',NULL,'Imported 2 members from csi_church_member_import_test.xlsx','::1','2026-11-28 05:34:58.265'),(31,3,'GENERATE_MEMBERSHIP_CARD','MembershipCard','1','Member CSIM-807108','::1','2026-11-28 06:02:53.294'),(32,3,'GENERATE_MEMBERSHIP_CARD','MembershipCard','1','Member CSIM-807108','::1','2026-11-28 06:06:31.784'),(33,3,'GENERATE_MEMBERSHIP_CARD','MembershipCard','1','Member CSIM-807108','::1','2026-11-28 06:10:36.063'),(34,3,'REVOKE_MEMBERSHIP_CARD','MembershipCard','1',NULL,'::1','2026-11-28 06:12:17.729'),(35,3,'GENERATE_MEMBERSHIP_CARD','MembershipCard','1','Member CSIM-807108','::1','2026-11-28 06:12:19.405'),(36,3,'GENERATE_MEMBERSHIP_CARD','MembershipCard','1','Member CSIM-807108','::1','2026-11-28 06:21:39.486'),(37,3,'GENERATE_MEMBERSHIP_CARD','MembershipCard','1','Member CSIM-807108','::1','2026-11-28 06:22:29.092'),(38,3,'GENERATE_MEMBERSHIP_CARD','MembershipCard','1','Member CSIM-807108','::1','2026-11-28 06:25:15.534'),(39,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-28 06:36:32.128'),(40,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 06:43:40.424'),(41,3,'APPROVE_BIRTHDAY_UPDATE','Member','1',NULL,'::1','2026-11-28 13:56:33.116'),(42,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 14:48:35.956'),(43,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-28 16:22:56.636'),(44,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 17:24:13.400'),(45,3,'BULK_CHURCH_GREETING','Greeting',NULL,'EASTER_TEST (EN): sent=1, failed=0, skipped=0','::1','2026-11-28 17:48:28.471'),(46,3,'BULK_CHURCH_GREETING','Greeting',NULL,'EASTER_TEST (EN): sent=0, failed=0, skipped=1','::1','2026-11-28 17:50:40.166'),(87,3,'BULK_CHURCH_GREETING','Greeting',NULL,'CHRISTMAS DAY (EN): sent=1, failed=0, skipped=0','::1','2026-11-28 18:24:33.396'),(88,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-28 18:30:21.777'),(89,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-28 18:37:03.200'),(90,3,'APPROVE_BIRTHDAY_UPDATE','Member','1',NULL,'::1','2026-11-28 18:39:07.595'),(91,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-28 18:39:57.484'),(105,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-28 18:51:39.527'),(133,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-29 04:05:32.742'),(134,3,'LOGIN_ADMIN_STATIC','User','3',NULL,'::1','2026-11-29 06:19:14.604'),(148,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 06:40:09.031'),(175,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-29 07:18:02.708'),(176,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-29 07:19:01.713'),(177,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 07:21:43.689'),(178,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-29 07:24:36.359'),(179,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 07:25:47.417'),(180,3,'APPROVE_BIRTHDAY_UPDATE','Member','1',NULL,'::1','2026-11-29 07:26:29.338'),(181,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-29 07:29:18.347'),(195,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 07:49:19.024'),(196,3,'APPROVE_BIRTHDAY_UPDATE','Member','1',NULL,'::1','2026-11-29 07:49:53.094'),(197,2,'LOGIN_EMAIL_OTP','User','2',NULL,'::1','2026-11-29 07:50:41.693'),(198,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 07:53:51.306'),(266,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 09:15:45.579'),(267,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 09:49:33.702'),(320,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 11:12:27.274'),(334,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 11:29:16.896'),(374,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 11:44:24.377'),(375,3,'UPDATE_PRAYER_REQUEST','PrayerRequest','3','Updated status=ANSWERED, assignedTo=','::1','2026-11-29 11:46:36.524'),(376,3,'UPDATE_PRAYER_REQUEST','PrayerRequest','2','Updated status=ARCHIVED, assignedTo=','::1','2026-11-29 11:47:51.773'),(377,3,'DELETE_PRAYER_REQUEST','PrayerRequest','2',NULL,'::1','2026-11-29 11:48:33.599'),(391,3,'LOGIN_ADMIN','User','3',NULL,'::1','2026-11-29 12:05:51.538');
/*!40000 ALTER TABLE `activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `anniversaries`
--

DROP TABLE IF EXISTS `anniversaries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `anniversaries` (
  `id` int NOT NULL AUTO_INCREMENT,
  `member_id` int NOT NULL,
  `anniversary_date` date NOT NULL,
  `anniv_month` int NOT NULL,
  `anniv_day` int NOT NULL,
  `spouse_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_visible` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `anniversaries_member_id_key` (`member_id`),
  KEY `anniversaries_anniv_month_anniv_day_idx` (`anniv_month`,`anniv_day`),
  CONSTRAINT `anniversaries_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `anniversaries`
--

LOCK TABLES `anniversaries` WRITE;
/*!40000 ALTER TABLE `anniversaries` DISABLE KEYS */;
/*!40000 ALTER TABLE `anniversaries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `announcements`
--

DROP TABLE IF EXISTS `announcements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `announcements` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `content` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_audience` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ALL',
  `is_urgent` tinyint(1) NOT NULL DEFAULT '0',
  `published_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expires_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `announcements_published_at_idx` (`published_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `announcements`
--

LOCK TABLES `announcements` WRITE;
/*!40000 ALTER TABLE `announcements` DISABLE KEYS */;
/*!40000 ALTER TABLE `announcements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `app_settings`
--

DROP TABLE IF EXISTS `app_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `app_settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `value` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `app_settings_key_key` (`key`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `app_settings`
--

LOCK TABLES `app_settings` WRITE;
/*!40000 ALTER TABLE `app_settings` DISABLE KEYS */;
INSERT INTO `app_settings` VALUES (1,'youtube_live_config','{\"channelName\":\"Mudalur St Michaels church\",\"channelUrl\":\"https://www.youtube.com/channel/UClLSO8J6hQHY8X5_OMZDfEA\",\"channelId\":\"UClLSO8J6hQHY8X5_OMZDfEA\",\"channelHandle\":\"@தாய்மிகாவேல்ஆலயம்முதலூர்\",\"videoId\":\"\",\"isLive\":false,\"scheduledText\":\"Sunday Worship: 10:30 AM\",\"upcomingStreams\":[{\"id\":\"stream-1795943939843\",\"title\":\"Test Sunday Worship\",\"date\":\"2026-12-20\",\"time\":\"10:30 AM\",\"description\":\"Updated test stream description\",\"youtubeUrl\":\"https://www.youtube.com/watch?v=jfKfPfyJRdk\",\"videoId\":\"jfKfPfyJRdk\",\"embedUrl\":\"https://www.youtube.com/embed/jfKfPfyJRdk\",\"isPublished\":true}],\"recordings\":[{\"id\":\"rec-1795944918212\",\"title\":\"Test Sunday Worship Recording\",\"date\":\"2026-11-22\",\"description\":\"Updated test recording description\",\"youtubeUrl\":\"https://www.youtube.com/watch?v=jfKfPfyJRdk\",\"videoId\":\"jfKfPfyJRdk\",\"embedUrl\":\"https://www.youtube.com/embed/jfKfPfyJRdk\",\"thumbnailUrl\":\"https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg\",\"category\":\"YOUTH_MEETING\",\"isPublished\":true},{\"id\":\"rec-1795945423793\",\"title\":\"Test Sunday Worship Recording\",\"date\":\"2026-11-22\",\"description\":\"Temporary test recording for functionality verification\",\"youtubeUrl\":\"https://www.youtube.com/watch?v=jfKfPfyJRdk\",\"videoId\":\"jfKfPfyJRdk\",\"embedUrl\":\"https://www.youtube.com/embed/jfKfPfyJRdk\",\"thumbnailUrl\":\"https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg\",\"category\":\"SPECIAL_PROGRAMME\",\"isPublished\":true}]}','2026-11-29 09:43:43.795');
/*!40000 ALTER TABLE `app_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `attendance`
--

DROP TABLE IF EXISTS `attendance`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `attendance` (
  `id` int NOT NULL AUTO_INCREMENT,
  `member_id` int NOT NULL,
  `service_date` date NOT NULL,
  `service_type` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ministry` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `present` tinyint(1) NOT NULL DEFAULT '1',
  `check_in_mode` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ADMIN',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `attendance_service_date_idx` (`service_date`),
  KEY `attendance_member_id_idx` (`member_id`),
  CONSTRAINT `attendance_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `attendance`
--

LOCK TABLES `attendance` WRITE;
/*!40000 ALTER TABLE `attendance` DISABLE KEYS */;
/*!40000 ALTER TABLE `attendance` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `birthdays`
--

DROP TABLE IF EXISTS `birthdays`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `birthdays` (
  `id` int NOT NULL AUTO_INCREMENT,
  `member_id` int NOT NULL,
  `birth_date` date NOT NULL,
  `birth_month` int NOT NULL,
  `birth_day` int NOT NULL,
  `is_visible` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `birthdays_member_id_key` (`member_id`),
  KEY `birthdays_birth_month_birth_day_idx` (`birth_month`,`birth_day`),
  CONSTRAINT `birthdays_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `birthdays`
--

LOCK TABLES `birthdays` WRITE;
/*!40000 ALTER TABLE `birthdays` DISABLE KEYS */;
INSERT INTO `birthdays` VALUES (1,4,'2006-08-28',8,28,1,'2026-11-28 04:41:16.073','2026-11-28 04:41:16.073');
/*!40000 ALTER TABLE `birthdays` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `church_media`
--

DROP TABLE IF EXISTS `church_media`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `church_media` (
  `id` int NOT NULL AUTO_INCREMENT,
  `image_title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `image_category` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `image_url` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `source` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `photographer` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `license` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `upload_date` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `approval_status` enum('PENDING','APPROVED','REJECTED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `uploaded_by_id` int DEFAULT NULL,
  `approved_by_id` int DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `church_media_image_category_approval_status_idx` (`image_category`,`approval_status`),
  KEY `church_media_uploaded_by_id_fkey` (`uploaded_by_id`),
  KEY `church_media_approved_by_id_fkey` (`approved_by_id`),
  CONSTRAINT `church_media_approved_by_id_fkey` FOREIGN KEY (`approved_by_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `church_media_uploaded_by_id_fkey` FOREIGN KEY (`uploaded_by_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `church_media`
--

LOCK TABLES `church_media` WRITE;
/*!40000 ALTER TABLE `church_media` DISABLE KEYS */;
INSERT INTO `church_media` VALUES (1,'C.S.I. St. Michael and All Angels Church Tower, Mudalur','HERO','https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%282%29.jpg/1280px-St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%282%29.jpg','Iconic Gothic church tower of C.S.I. St. Michael and All Angels Church, Mudalur.','https://commons.wikimedia.org/wiki/File:St_Michaels_and_All_Angels_Church,_Mudalur,_Tamil_Nadu,_India_(2).jpg','Wikimedia Commons Contributor','CC BY-SA 4.0','2026-11-27 05:33:06.215','APPROVED',NULL,NULL,'2026-11-27 05:33:06.215','2026-11-27 05:33:06.215'),(2,'C.S.I. St. Michael and All Angels Church Exterior, Mudalur','EXTERIOR','https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India.jpg/1280px-St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India.jpg','Exterior view of C.S.I. St. Michael and All Angels Church, Mudalur, Tamil Nadu.','https://commons.wikimedia.org/wiki/File:St_Michaels_and_All_Angels_Church,_Mudalur,_Tamil_Nadu,_India.jpg','Wikimedia Commons Contributor','CC BY-SA 4.0','2026-11-27 05:33:06.215','APPROVED',NULL,NULL,'2026-11-27 05:33:06.215','2026-11-27 05:33:06.215'),(3,'C.S.I. St. Michael and All Angels Church Interior (2012)','INTERIOR','https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/St.Michael%27s_and_all_Angels_Church_%28inside_view%29%2C_Mudalur_2012.JPG/1280px-St.Michael%27s_and_all_Angels_Church_%28inside_view%29%2C_Mudalur_2012.JPG','Sanctuary and nave interior of St. Michael and All Angels Church, Mudalur.','https://commons.wikimedia.org/wiki/File:St.Michael%27s_and_all_Angels_Church_(inside_view),_Mudalur_2012.JPG','Wikimedia Commons Contributor','CC BY-SA 3.0','2026-11-27 05:33:06.215','APPROVED',NULL,NULL,'2026-11-27 05:33:06.215','2026-11-27 05:33:06.215'),(4,'C.S.I. St. Michael and All Angels Church Architecture, Mudalur','ARCHITECTURE','https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%283%29.jpg/1280px-St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%283%29.jpg','Gothic arches and architectural facade of St. Michael and All Angels Church, Mudalur.','https://commons.wikimedia.org/wiki/File:St_Michaels_and_All_Angels_Church,_Mudalur,_Tamil_Nadu,_India_(3).jpg','Wikimedia Commons Contributor','CC BY-SA 4.0','2026-11-27 05:33:06.215','APPROVED',NULL,NULL,'2026-11-27 05:33:06.215','2026-11-27 05:33:06.215');
/*!40000 ALTER TABLE `church_media` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `donations`
--

DROP TABLE IF EXISTS `donations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `donations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `receipt_number` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `member_id` int DEFAULT NULL,
  `donor_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `purpose` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payment_method` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `donation_date` date NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `donations_receipt_number_key` (`receipt_number`),
  KEY `donations_donation_date_idx` (`donation_date`),
  KEY `donations_member_id_fkey` (`member_id`),
  CONSTRAINT `donations_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `donations`
--

LOCK TABLES `donations` WRITE;
/*!40000 ALTER TABLE `donations` DISABLE KEYS */;
/*!40000 ALTER TABLE `donations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `event_posters`
--

DROP TABLE IF EXISTS `event_posters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `event_posters` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_group` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `format` enum('PORTRAIT','LANDSCAPE','SOCIAL') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PORTRAIT',
  `image_url` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `template_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `overlay_text` text COLLATE utf8mb4_unicode_ci,
  `is_published` tinyint(1) NOT NULL DEFAULT '0',
  `is_archived` tinyint(1) NOT NULL DEFAULT '0',
  `event_id` int DEFAULT NULL,
  `festival_id` int DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `event_posters_category_group_idx` (`category_group`),
  KEY `event_posters_event_id_idx` (`event_id`),
  KEY `event_posters_festival_id_idx` (`festival_id`),
  CONSTRAINT `event_posters_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `event_posters_festival_id_fkey` FOREIGN KEY (`festival_id`) REFERENCES `festivals` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `event_posters`
--

LOCK TABLES `event_posters` WRITE;
/*!40000 ALTER TABLE `event_posters` DISABLE KEYS */;
/*!40000 ALTER TABLE `event_posters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `event_registrations`
--

DROP TABLE IF EXISTS `event_registrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `event_registrations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `event_id` int NOT NULL,
  `member_id` int DEFAULT NULL,
  `guest_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `attendance_status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'REGISTERED',
  PRIMARY KEY (`id`),
  KEY `event_registrations_event_id_idx` (`event_id`),
  KEY `event_registrations_member_id_fkey` (`member_id`),
  CONSTRAINT `event_registrations_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `event_registrations_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=104 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `event_registrations`
--

LOCK TABLES `event_registrations` WRITE;
/*!40000 ALTER TABLE `event_registrations` DISABLE KEYS */;
INSERT INTO `event_registrations` VALUES (55,20,NULL,'Alwin','9842040908',NULL,'2026-11-29 11:09:21.740','PRESENT');
/*!40000 ALTER TABLE `event_registrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `events`
--

DROP TABLE IF EXISTS `events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `events` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `start_date` datetime(3) NOT NULL,
  `end_date` datetime(3) DEFAULT NULL,
  `time` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `venue` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `image_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `category` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `responsible_person` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `requires_registration` tinyint(1) NOT NULL DEFAULT '0',
  `status` enum('UPCOMING','ONGOING','COMPLETED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'UPCOMING',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  `category_group` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT '1',
  `latitude` double DEFAULT NULL,
  `longitude` double DEFAULT NULL,
  `map_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `poster_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `events_start_date_idx` (`start_date`),
  KEY `events_category_idx` (`category`)
) ENGINE=InnoDB AUTO_INCREMENT=328 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `events`
--

LOCK TABLES `events` WRITE;
/*!40000 ALTER TABLE `events` DISABLE KEYS */;
INSERT INTO `events` VALUES (1,'Divine Healing Worship Service',NULL,'2026-09-23 00:00:00.000',NULL,'7:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.781','2026-11-27 13:48:06.781','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(2,'Fasting Prayer Meeting',NULL,'2026-09-24 00:00:00.000',NULL,'10:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.787','2026-11-27 13:48:06.787','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(3,'TNDTA Boys and Girls Primary Schools Annual Day',NULL,'2026-09-25 00:00:00.000',NULL,'7:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.791','2026-11-27 13:48:06.791','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(4,'Convention Meeting',NULL,'2026-09-26 00:00:00.000',NULL,'7:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.795','2026-11-27 13:48:06.795','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(5,'Sunday Worship Service',NULL,'2026-09-27 00:00:00.000',NULL,'9:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.801','2026-11-27 13:48:06.801','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(6,'Confirmation Service',NULL,'2026-09-27 00:00:00.000',NULL,'2:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.805','2026-11-27 13:48:06.805','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(7,'Convention Meeting',NULL,'2026-09-27 00:00:00.000',NULL,'7:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.810','2026-11-27 13:48:06.810','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(8,'Harvest Festival and Holy Communion Service',NULL,'2026-09-28 00:00:00.000',NULL,'5:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.814','2026-11-27 13:48:06.814','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(9,'[Verify] Missionary Support Sales Festival',NULL,'2026-09-28 00:00:00.000',NULL,'8:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.818','2026-11-27 13:48:06.818','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(10,'Bible Examination',NULL,'2026-09-28 00:00:00.000',NULL,'2:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.822','2026-11-27 13:48:06.822','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(11,'Church Worship Service',NULL,'2026-09-28 00:00:00.000',NULL,'7:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.825','2026-11-27 13:48:06.825','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(12,'227th Church Dedication Festival and Holy Communion Service',NULL,'2026-09-29 00:00:00.000',NULL,'3:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.829','2026-11-27 13:48:06.829','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(13,'Holy Baptism Service',NULL,'2026-09-29 00:00:00.000',NULL,'5:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.833','2026-11-27 13:48:06.833','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(14,'TNDTA St. Michael Higher Secondary School Annual Day',NULL,'2026-09-29 00:00:00.000',NULL,'7:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.837','2026-11-27 13:48:06.837','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(15,'143rd Asanam Festival and Holy Communion Service',NULL,'2026-09-30 00:00:00.000',NULL,'4:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.841','2026-11-27 13:48:06.841','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(16,'Asanam Feast',NULL,'2026-09-30 00:00:00.000',NULL,'5:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.844','2026-11-27 13:48:06.844','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(17,'Thanksgiving Worship Service',NULL,'2026-09-30 00:00:00.000',NULL,'9:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.848','2026-11-27 13:48:06.848','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(18,'Promise Holy Communion Service',NULL,'2026-10-01 00:00:00.000',NULL,'5:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.852','2026-11-27 13:48:06.852','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(19,'Asanam Remaining Items Auction',NULL,'2026-10-01 00:00:00.000',NULL,'9:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.855','2026-11-27 13:48:06.855','Annual Festival Programme',0,NULL,NULL,NULL,NULL),(20,'Sports and Games','This event brings together church members, youth and families for sports activities, indoor and outdoor games, fellowship and joyful participation.\n\nThe programme encourages teamwork, unity, friendship and healthy competition among participants. All church members, children and youth are warmly invited to participate and enjoy the event.','2026-10-01 00:00:00.000',NULL,'4:00 PM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme','Church Event Coordinator',1,'UPCOMING','2026-11-27 13:48:06.858','2026-11-29 06:15:38.752','Annual Festival Programme',1,NULL,NULL,NULL,NULL),(21,'[Verify] Special Programme / Youth Camp',NULL,'2026-10-02 00:00:00.000',NULL,'10:00 AM','C.S.I. St. Michael and All Angels Church, Mudalur',NULL,'Annual Festival Programme',NULL,0,'UPCOMING','2026-11-27 13:48:06.862','2026-11-27 13:48:44.041','Annual Festival Programme',0,NULL,NULL,NULL,NULL);
/*!40000 ALTER TABLE `events` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `families`
--

DROP TABLE IF EXISTS `families`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `families` (
  `id` int NOT NULL AUTO_INCREMENT,
  `family_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `family_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `head_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `village` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `families_family_code_key` (`family_code`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `families`
--

LOCK TABLES `families` WRITE;
/*!40000 ALTER TABLE `families` DISABLE KEYS */;
INSERT INTO `families` VALUES (1,'FAM-173210','GOD','Jebaselvin Rajakumar',NULL,'Mudalur','2026-11-28 04:46:13.211','2026-11-28 04:46:13.211');
/*!40000 ALTER TABLE `families` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `festivals`
--

DROP TABLE IF EXISTS `festivals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `festivals` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `start_date` datetime(3) NOT NULL,
  `end_date` datetime(3) DEFAULT NULL,
  `time` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `venue` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `poster_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `responsible_person` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('UPCOMING','ONGOING','COMPLETED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'UPCOMING',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  `bible_reference` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `category_group` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT '1',
  `latitude` double DEFAULT NULL,
  `longitude` double DEFAULT NULL,
  `map_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `calendar_year` int DEFAULT NULL,
  `is_calculated` tinyint(1) NOT NULL DEFAULT '0',
  `observance_key` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `festivals_observance_key_calendar_year_key` (`observance_key`,`calendar_year`),
  KEY `festivals_start_date_idx` (`start_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `festivals`
--

LOCK TABLES `festivals` WRITE;
/*!40000 ALTER TABLE `festivals` DISABLE KEYS */;
/*!40000 ALTER TABLE `festivals` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `gallery`
--

DROP TABLE IF EXISTS `gallery`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `gallery` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `category` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `album_year` int DEFAULT NULL,
  `event_date` date DEFAULT NULL,
  `image_url` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('PENDING','APPROVED','REJECTED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `gallery_category_idx` (`category`),
  KEY `gallery_album_year_idx` (`album_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `gallery`
--

LOCK TABLES `gallery` WRITE;
/*!40000 ALTER TABLE `gallery` DISABLE KEYS */;
/*!40000 ALTER TABLE `gallery` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `greeting_logs`
--

DROP TABLE IF EXISTS `greeting_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `greeting_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `member_id` int NOT NULL,
  `occasion_type` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `occasion_year` int NOT NULL,
  `language` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EN',
  `channel` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EMAIL',
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `sent_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `greeting_logs_member_id_occasion_type_occasion_year_key` (`member_id`,`occasion_type`,`occasion_year`),
  KEY `greeting_logs_occasion_year_status_idx` (`occasion_year`,`status`),
  CONSTRAINT `greeting_logs_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=448 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `greeting_logs`
--

LOCK TABLES `greeting_logs` WRITE;
/*!40000 ALTER TABLE `greeting_logs` DISABLE KEYS */;
INSERT INTO `greeting_logs` VALUES (1,1,'EASTER_TEST',2026,'EN','EMAIL','SENT','Happy Easter! This is a test greeting from CSI St. Michael and All Angels Church, Mudalur.',NULL,'2026-11-28 17:48:28.421','2026-11-28 17:48:28.427','2026-11-28 17:48:28.427'),(47,1,'CHRISTMAS DAY',2026,'EN','EMAIL','SENT','Merry Christmas!\n\nMay the birth of our Lord and Saviour Jesus Christ fill your heart and home with love, peace, joy, and hope.\n\nMay God\'s abundant blessings guide you and your family throughout the coming year.\n\nWishing you and your family a blessed and joyful Christmas!\n\nWith prayers and blessings,\nC.S.I. St. Michael & All Angels Church\nMudalur, Tamil Nadu.',NULL,'2026-11-28 18:24:33.354','2026-11-28 18:24:31.797','2026-11-28 18:24:33.356'),(166,1,'BIRTHDAY',2026,'EN','EMAIL','SENT','Happy Birthday Alwin Immanuel! May God bless you abundantly.',NULL,'2026-11-29 07:54:52.786','2026-11-29 07:54:52.501','2026-11-29 07:54:52.788');
/*!40000 ALTER TABLE `greeting_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `import_errors`
--

DROP TABLE IF EXISTS `import_errors`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `import_errors` (
  `id` int NOT NULL AUTO_INCREMENT,
  `import_history_id` int NOT NULL,
  `row_number` int NOT NULL,
  `identifier` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `error_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `import_errors_import_history_id_idx` (`import_history_id`),
  CONSTRAINT `import_errors_import_history_id_fkey` FOREIGN KEY (`import_history_id`) REFERENCES `import_histories` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `import_errors`
--

LOCK TABLES `import_errors` WRITE;
/*!40000 ALTER TABLE `import_errors` DISABLE KEYS */;
INSERT INTO `import_errors` VALUES (1,1,4,'arun.test@example.com','DUPLICATE','Duplicate member (code, phone, or email already exists).');
/*!40000 ALTER TABLE `import_errors` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `import_histories`
--

DROP TABLE IF EXISTS `import_histories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `import_histories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `file_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `uploaded_by` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `total_rows` int NOT NULL,
  `imported_count` int NOT NULL,
  `duplicate_count` int NOT NULL,
  `invalid_count` int NOT NULL,
  `failed_count` int NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `import_histories_created_at_idx` (`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `import_histories`
--

LOCK TABLES `import_histories` WRITE;
/*!40000 ALTER TABLE `import_histories` DISABLE KEYS */;
INSERT INTO `import_histories` VALUES (1,'csi_church_member_import_test.xlsx','Church Administrator',3,2,1,0,0,'2026-11-28 05:34:58.246');
/*!40000 ALTER TABLE `import_histories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `members`
--

DROP TABLE IF EXISTS `members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `members` (
  `id` int NOT NULL AUTO_INCREMENT,
  `member_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` int DEFAULT NULL,
  `full_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `profile_photo` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gender` enum('MALE','FEMALE','OTHER') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `father_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mother_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `spouse_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `wedding_anniversary` date DEFAULT NULL,
  `family_id` int DEFAULT NULL,
  `relationship` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `village` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `occupation` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `baptism_date` date DEFAULT NULL,
  `confirmation_date` date DEFAULT NULL,
  `ministry_id` int DEFAULT NULL,
  `status` enum('ACTIVE','INACTIVE','TRANSFERRED','DECEASED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `registration_date` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `show_birthday_public` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  `children_details` text COLLATE utf8mb4_unicode_ci,
  `locality` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `membership_date` date DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `anniversary_approval_status` enum('PENDING','APPROVED','REJECTED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'APPROVED',
  `anniversary_greeting_consent` tinyint(1) NOT NULL DEFAULT '1',
  `birthday_approval_status` enum('PENDING','APPROVED','REJECTED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'APPROVED',
  `birthday_greeting_consent` tinyint(1) NOT NULL DEFAULT '1',
  `pending_anniversary` date DEFAULT NULL,
  `pending_dob` date DEFAULT NULL,
  `show_anniversary_public` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `members_member_code_key` (`member_code`),
  UNIQUE KEY `members_user_id_key` (`user_id`),
  KEY `members_full_name_idx` (`full_name`),
  KEY `members_phone_idx` (`phone`),
  KEY `members_family_id_idx` (`family_id`),
  KEY `members_ministry_id_idx` (`ministry_id`),
  CONSTRAINT `members_family_id_fkey` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `members_ministry_id_fkey` FOREIGN KEY (`ministry_id`) REFERENCES `ministries` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `members_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=787 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `members`
--

LOCK TABLES `members` WRITE;
/*!40000 ALTER TABLE `members` DISABLE KEYS */;
INSERT INTO `members` VALUES (1,'CSIM-807108',2,'Alwin Immanuel',NULL,'MALE','2005-11-30','+919842040908','2312404@nec.edu.in',NULL,NULL,NULL,NULL,1,'Member','2/ 138 ,2nd street,  mudalur.','mudalur',NULL,NULL,NULL,NULL,'ACTIVE','2026-11-27 09:46:47.110',0,'2026-11-27 09:46:47.110','2026-11-29 07:49:53.072',NULL,NULL,NULL,NULL,'APPROVED',1,'APPROVED',1,NULL,NULL,0),(3,'CSIM-145273',4,'Immanuel',NULL,'MALE','2005-03-18','+919842040900','alwinimmanuel230805@gmail.com',NULL,NULL,NULL,NULL,NULL,NULL,'2/ 138 ,2nd street,  mudalur.','mudalur',NULL,NULL,NULL,NULL,'ACTIVE','2026-11-27 16:15:45.276',1,'2026-11-27 16:15:45.276','2026-11-28 05:16:31.145',NULL,NULL,NULL,NULL,'APPROVED',1,'APPROVED',1,NULL,NULL,0),(4,'CSIM-2026-4043',NULL,'Sam',NULL,'MALE','2006-08-28','9852417125','',NULL,NULL,NULL,NULL,1,'Member',NULL,'Mudalur',NULL,NULL,NULL,NULL,'ACTIVE','2026-11-28 04:41:16.057',1,'2026-11-28 04:41:16.057','2026-11-28 05:03:15.339',NULL,NULL,NULL,NULL,'APPROVED',1,'APPROVED',1,NULL,NULL,0),(5,'TEST-1001',NULL,'Arun Test',NULL,'MALE','1998-04-12','9000000001','arun.test@example.com',NULL,NULL,NULL,NULL,NULL,NULL,'12 Sample Street','Mudalur',NULL,NULL,NULL,NULL,'ACTIVE','2026-11-28 05:34:58.229',1,'2026-11-28 05:34:58.229','2026-11-28 05:34:58.229',NULL,'Test Nagar',NULL,NULL,'APPROVED',1,'APPROVED',1,NULL,NULL,0),(6,'TEST-1002',NULL,'Meena Test',NULL,'FEMALE','2001-09-25','9000000002','meena.test@example.com',NULL,NULL,NULL,NULL,NULL,NULL,'12 Sample Street','Mudalur',NULL,NULL,NULL,NULL,'ACTIVE','2026-11-28 05:34:58.240',1,'2026-11-28 05:34:58.240','2026-11-28 05:34:58.240',NULL,'Test Nagar',NULL,NULL,'APPROVED',1,'APPROVED',1,NULL,NULL,0);
/*!40000 ALTER TABLE `members` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `membership_cards`
--

DROP TABLE IF EXISTS `membership_cards`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `membership_cards` (
  `id` int NOT NULL AUTO_INCREMENT,
  `member_id` int NOT NULL,
  `token_hash` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_revoked` tinyint(1) NOT NULL DEFAULT '0',
  `issued_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `revoked_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `membership_cards_member_id_key` (`member_id`),
  UNIQUE KEY `membership_cards_token_hash_key` (`token_hash`),
  CONSTRAINT `membership_cards_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `membership_cards`
--

LOCK TABLES `membership_cards` WRITE;
/*!40000 ALTER TABLE `membership_cards` DISABLE KEYS */;
INSERT INTO `membership_cards` VALUES (1,1,'8d509ea16db3d05121b52ff34c6d37b477f5c3ec9666baabcaa688df81389579',0,'2026-11-28 06:25:15.513',NULL,'2026-11-28 06:02:53.277','2026-11-28 06:25:15.516');
/*!40000 ALTER TABLE `membership_cards` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ministries`
--

DROP TABLE IF EXISTS `ministries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ministries` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `leader_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ministries_name_key` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ministries`
--

LOCK TABLES `ministries` WRITE;
/*!40000 ALTER TABLE `ministries` DISABLE KEYS */;
/*!40000 ALTER TABLE `ministries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `announcement_id` int DEFAULT NULL,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `channel` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'IN_APP',
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `notifications_user_id_is_read_idx` (`user_id`,`is_read`),
  KEY `notifications_announcement_id_fkey` (`announcement_id`),
  CONSTRAINT `notifications_announcement_id_fkey` FOREIGN KEY (`announcement_id`) REFERENCES `announcements` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `otp_verifications`
--

DROP TABLE IF EXISTS `otp_verifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `otp_verifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `otp_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime(3) NOT NULL,
  `attempts` int NOT NULL DEFAULT '0',
  `verified` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `otp_verifications_phone_expires_at_idx` (`phone`,`expires_at`),
  KEY `otp_verifications_email_expires_at_idx` (`email`,`expires_at`)
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `otp_verifications`
--

LOCK TABLES `otp_verifications` WRITE;
/*!40000 ALTER TABLE `otp_verifications` DISABLE KEYS */;
INSERT INTO `otp_verifications` VALUES (1,'+919876543210','fd91c0dc2c5427a678b20c54150f8fef442f8e45954aa24c7751ec12f1ec1114','2026-11-27 05:43:21.809',0,0,'2026-11-27 05:38:21.810',NULL),(2,'+919842040908','b20156b46bdfee04563e20e57721f53409890497bc6dd569072cbc897d3ffe10','2026-11-27 05:48:38.122',0,0,'2026-11-27 05:43:38.131',NULL),(3,'+09842040908','aa8da3fbb5b758585b47c8a6f228036e5d1e2468a3e81126904accc6ae40b877','2026-11-27 05:52:53.539',0,1,'2026-11-27 05:47:53.546',NULL),(4,'+09842040908','9798d33ed22b5af8abf1327ec93fd93e22747cf9789d4d738448a2603863e9df','2026-11-27 05:57:04.512',0,0,'2026-11-27 05:52:04.514',NULL),(5,'+919842040908','6117689c867f6ca7bff535e81096c41ad56b838ff70ecf2c55c9e1f615b7d163','2026-11-27 08:07:21.875',0,0,'2026-11-27 08:02:21.882',NULL),(6,'+919842040908','69bbdd73658b69422b1f675841e9e2f3ef49814682ab2fc502498fd4f1247296','2026-11-27 08:12:09.256',0,0,'2026-11-27 08:07:09.259',NULL),(7,NULL,'fdc9a0ea7f1fa05cd458eff7e16e545b4ec4b7969366cd6971a7d6ed99529884','2026-11-27 09:50:44.577',0,1,'2026-11-27 09:45:44.581','2312404@nec.edu.in'),(8,NULL,'4523a3cd41264c50db4ac0e37e6012ee1f53ad2234a41ac1f6dfac8876bd0b11','2026-11-27 09:52:50.864',0,1,'2026-11-27 09:47:50.866','2312404@nec.edu.in'),(9,NULL,'a1336335ae251a3ab2399ed5865eb0a662391bd7b6d3fa6ef5c9038fde65e1ed','2026-11-27 10:02:33.242',0,1,'2026-11-27 09:57:33.247','alwinimmanuel9842@gmail.com'),(10,NULL,'d93c2dad7dbb5c5ea4ec47ed7dc1eacf8d4b8eca9294e3481315eeae0989327b','2026-11-27 10:03:11.280',0,1,'2026-11-27 09:58:11.282','2312404@nec.edu.in'),(11,NULL,'09b029a9e35666e1bd2ed60111448a6213bdd6c747028eae9de1a574f6043452','2026-11-27 15:42:56.843',0,1,'2026-11-27 15:37:56.849','2312404@nec.edu.in'),(12,NULL,'8a20935b6fb6eff80edea1834b0bc2d60600f3df1877a63b6be7c9629635be16','2026-11-27 15:56:16.039',0,1,'2026-11-27 15:51:16.041','2312404@nec.edu.in'),(13,NULL,'f36db55c3be250fa0b4c946b053c55e4fa005b41d491322cbc49f2a998038514','2026-11-27 16:05:33.783',2,0,'2026-11-27 16:00:33.785','alwinimmanuel9842@gmail.com'),(14,NULL,'fe9bed7fab2017083a55aeecb2daf5832c1ca2ae23ed5dc27cc91ed40543a651','2026-11-27 16:11:23.667',0,1,'2026-11-27 16:06:23.670','alwinimmanuel230805@gmail.com'),(15,NULL,'7b97674cef3a3c2e7aaa344517b445521c6a07d520eca0c45d87354725f0560d','2026-11-27 16:13:24.766',0,1,'2026-11-27 16:08:24.769','alwinimmanuel230805@gmail.com'),(16,NULL,'6653ca3670edf83992709b3559839d26241491716ea9dc23db2da31912efcc4e','2026-11-27 16:17:13.183',0,1,'2026-11-27 16:12:13.185','2312404@nec.edu.in'),(17,NULL,'1f530881e0ecb513c09212c15c23e5b04815c8da51ab06288bc618aa626cff1d','2026-11-27 16:19:58.802',0,1,'2026-11-27 16:14:58.805','alwinimmanuel230805@gmail.com'),(18,NULL,'49c4826f15da37aa6f92c15bb847e7701685b31d0c8e342ef857bf6418eb91a8','2026-11-27 16:44:22.421',0,1,'2026-11-27 16:39:22.426','2312404@nec.edu.in'),(19,NULL,'94052c78c0c5dd181f304d3c463f198ca644142d4417d48e4f377e2a362ae73f','2026-11-27 16:45:59.319',0,1,'2026-11-27 16:40:59.321','2312404@nec.edu.in'),(20,NULL,'38df8c78dc424536fc8bb48e2bdc3ec1fe7f200a339d56a77e08acafc97fc1bf','2026-11-27 16:47:31.581',0,1,'2026-11-27 16:42:31.584','2312404@nec.edu.in'),(21,NULL,'53a36e059fc01bb9afead38613dcf3d6db00b9869fda6aacc28c86f75830c582','2026-11-27 16:49:10.767',0,1,'2026-11-27 16:44:10.771','2312404@nec.edu.in'),(22,NULL,'7a5afb56a14128f625cfd84c31f4ca7ce3ba14ef5af681bff57d5e8beab559dd','2026-11-28 06:41:10.635',0,1,'2026-11-28 06:36:10.637','2312404@nec.edu.in'),(23,NULL,'95d6fb2e74f56002006f276930b5558da483ed1e4da60599b136b986b063b54a','2026-11-28 16:27:26.233',0,1,'2026-11-28 16:22:26.234','2312404@nec.edu.in'),(24,NULL,'435f6a910bcd48ed08de8346381fb93bf109853d7c2674252d2423f19a0c5450','2026-11-28 18:35:05.175',0,1,'2026-11-28 18:30:05.178','2312404@nec.edu.in'),(25,NULL,'52a388d87085c8cb3fa19a1e775b71ee272c9156f8c0cc82469014800ae3252c','2026-11-28 18:44:43.890',0,1,'2026-11-28 18:39:43.891','2312404@nec.edu.in'),(26,NULL,'6961c8e5179be392d4277c51ea04878de86f81c9d187bfc500e2b9f5d34e3d03','2026-11-28 18:56:21.811',0,1,'2026-11-28 18:51:21.813','2312404@nec.edu.in'),(27,NULL,'a6cba0cec7b90ca2c5e6920f7c9d0348dcee948f2e72e2502c00ea7385762ce1','2026-11-29 07:22:41.114',0,1,'2026-11-29 07:17:41.120','2312404@nec.edu.in'),(28,NULL,'46b7ee1fb124b2dd086fb31eb6eef2a328c6f90fbea33236ebc783362a677fd0','2026-11-29 07:23:48.868',0,1,'2026-11-29 07:18:48.870','2312404@nec.edu.in'),(29,NULL,'2cd994c46fc25cc9a67972080a3a6f255b94a44fdc76db94863307ee7766f783','2026-11-29 07:29:21.578',0,1,'2026-11-29 07:24:21.580','2312404@nec.edu.in'),(30,NULL,'41016b0a0d8380c187ae525d8925fe74048e86ac849da5202f77372ad5e08024','2026-11-29 07:34:05.477',0,1,'2026-11-29 07:29:05.478','2312404@nec.edu.in'),(31,NULL,'9c39b38e9c739a9b7748740fb5deb92e1bcc92f28219582f45cca8cce5641463','2026-11-29 07:55:28.836',0,1,'2026-11-29 07:50:28.839','2312404@nec.edu.in');
/*!40000 ALTER TABLE `otp_verifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pastoral_visits`
--

DROP TABLE IF EXISTS `pastoral_visits`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pastoral_visits` (
  `id` int NOT NULL AUTO_INCREMENT,
  `family_id` int DEFAULT NULL,
  `member_id` int DEFAULT NULL,
  `assigned_to` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `visit_date` date NOT NULL,
  `visit_time` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purpose` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `status` enum('PENDING','SCHEDULED','COMPLETED','RESCHEDULED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `completed_by` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `completed_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `pastoral_visits_visit_date_idx` (`visit_date`),
  KEY `pastoral_visits_status_idx` (`status`),
  KEY `pastoral_visits_family_id_fkey` (`family_id`),
  KEY `pastoral_visits_member_id_fkey` (`member_id`),
  CONSTRAINT `pastoral_visits_family_id_fkey` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `pastoral_visits_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pastoral_visits`
--

LOCK TABLES `pastoral_visits` WRITE;
/*!40000 ALTER TABLE `pastoral_visits` DISABLE KEYS */;
/*!40000 ALTER TABLE `pastoral_visits` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `playlist_songs`
--

DROP TABLE IF EXISTS `playlist_songs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `playlist_songs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `playlist_id` int NOT NULL,
  `song_id` int NOT NULL,
  `added_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `playlist_songs_playlist_id_song_id_key` (`playlist_id`,`song_id`),
  KEY `playlist_songs_song_id_fkey` (`song_id`),
  CONSTRAINT `playlist_songs_playlist_id_fkey` FOREIGN KEY (`playlist_id`) REFERENCES `playlists` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `playlist_songs_song_id_fkey` FOREIGN KEY (`song_id`) REFERENCES `songs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `playlist_songs`
--

LOCK TABLES `playlist_songs` WRITE;
/*!40000 ALTER TABLE `playlist_songs` DISABLE KEYS */;
/*!40000 ALTER TABLE `playlist_songs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `playlists`
--

DROP TABLE IF EXISTS `playlists`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `playlists` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` int NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `playlists_user_id_idx` (`user_id`),
  CONSTRAINT `playlists_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `playlists`
--

LOCK TABLES `playlists` WRITE;
/*!40000 ALTER TABLE `playlists` DISABLE KEYS */;
/*!40000 ALTER TABLE `playlists` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `prayer_requests`
--

DROP TABLE IF EXISTS `prayer_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `prayer_requests` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `requester` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `request_text` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_private` tinyint(1) NOT NULL DEFAULT '1',
  `status` enum('PENDING','PRAYING','ANSWERED','ARCHIVED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `assigned_to` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `prayer_requests_status_idx` (`status`),
  KEY `prayer_requests_user_id_fkey` (`user_id`),
  CONSTRAINT `prayer_requests_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `prayer_requests`
--

LOCK TABLES `prayer_requests` WRITE;
/*!40000 ALTER TABLE `prayer_requests` DISABLE KEYS */;
INSERT INTO `prayer_requests` VALUES (1,2,'Alwin Immanuel','Heavenly Father,\n\nI humbly ask for Your guidance and blessings upon my education, career, and future. Please grant me wisdom, knowledge, confidence, and strength to overcome every challenge.\n\nBless my family with good health, peace, happiness, and protection. Guide me towards the right opportunities and help me make wise decisions in life.\n\nLord, strengthen my faith and help me walk according to Your will. May Your grace and blessings remain with our family always.\n\nIn Jesus\' precious name, I pray.\n\nAmen.',1,'PENDING',NULL,'2026-11-28 18:36:05.636','2026-11-28 18:36:05.636'),(3,NULL,'Alwin Immanuel','[Church] Please pray for the wellbeing and unity of our church families.',1,'ANSWERED',NULL,'2026-11-29 11:44:08.780','2026-11-29 11:46:36.507');
/*!40000 ALTER TABLE `prayer_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `song_categories`
--

DROP TABLE IF EXISTS `song_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `song_categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `song_categories_name_key` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `song_categories`
--

LOCK TABLES `song_categories` WRITE;
/*!40000 ALTER TABLE `song_categories` DISABLE KEYS */;
INSERT INTO `song_categories` VALUES (1,'Tamil Worship',NULL,'2026-11-27 05:33:06.157','2026-11-27 05:33:06.157'),(2,'English Worship',NULL,'2026-11-27 05:33:06.166','2026-11-27 05:33:06.166'),(3,'Traditional Hymns',NULL,'2026-11-27 05:33:06.173','2026-11-27 05:33:06.173'),(4,'Christmas',NULL,'2026-11-27 05:33:06.179','2026-11-27 05:33:06.179'),(5,'Easter',NULL,'2026-11-27 05:33:06.186','2026-11-27 05:33:06.186'),(6,'Youth Fellowship',NULL,'2026-11-27 05:33:06.192','2026-11-27 05:33:06.192'),(7,'Children\'s Songs',NULL,'2026-11-27 05:33:06.197','2026-11-27 05:33:06.197'),(8,'Special Worship',NULL,'2026-11-27 05:33:06.203','2026-11-27 05:33:06.203'),(9,'ஆராதனை கீதங்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(10,'பழைய கிறிஸ்தவ கீதங்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(11,'ஸ்தோத்திர கீதங்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(12,'நன்றி செலுத்தும் பாடல்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(13,'சிலுவைப் பாடல்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(14,'திருமணப் பாடல்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(15,'ஈஸ்டர் பாடல்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(16,'துதிப் பாடல்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(17,'கீர்த்தனைகள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(18,'ஜெபத்தோட்ட ஜெயகீதங்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610'),(19,'கிறிஸ்துமஸ் பாடல்கள்',NULL,'2026-11-29 12:19:26.610','2026-11-29 12:19:26.610');
/*!40000 ALTER TABLE `song_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `songs`
--

DROP TABLE IF EXISTS `songs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `songs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `song_number` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `language` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` int NOT NULL,
  `lyrics` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `audio_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uploaded_date` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  `copyright_notice` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT '1',
  `pdf_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `songs_title_idx` (`title`),
  KEY `songs_language_idx` (`language`),
  KEY `songs_category_id_idx` (`category_id`),
  CONSTRAINT `songs_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `song_categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `songs`
--

LOCK TABLES `songs` WRITE;
/*!40000 ALTER TABLE `songs` DISABLE KEYS */;
/*!40000 ALTER TABLE `songs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_roles`
--

DROP TABLE IF EXISTS `user_roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_roles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` enum('SUPER_ADMIN','CHURCH_ADMIN','PASTOR','CHURCH_ELDER','EVENT_COORDINATOR','CHURCH_MEMBER') COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_roles_name_key` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_roles`
--

LOCK TABLES `user_roles` WRITE;
/*!40000 ALTER TABLE `user_roles` DISABLE KEYS */;
INSERT INTO `user_roles` VALUES (1,'SUPER_ADMIN','Full system administrator','2026-11-27 05:33:06.091','2026-11-27 05:33:06.091'),(2,'CHURCH_ADMIN','Church office & ministry administrator','2026-11-27 05:33:06.143','2026-11-27 05:33:06.143'),(3,'CHURCH_MEMBER','Registered church member','2026-11-27 05:33:06.149','2026-11-27 05:33:06.149');
/*!40000 ALTER TABLE `user_roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role_id` int NOT NULL,
  `is_verified` tinyint(1) NOT NULL DEFAULT '0',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `last_login_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_phone_key` (`phone`),
  KEY `users_phone_idx` (`phone`),
  KEY `users_role_id_idx` (`role_id`),
  CONSTRAINT `users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `user_roles` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=575 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'+09842040908','Alwin',NULL,3,1,1,'2026-11-27 05:51:46.287','2026-11-27 05:51:46.289','2026-11-27 05:51:46.289'),(2,'+919842040908','Alwin Immanuel',NULL,3,1,1,'2026-11-29 07:50:41.664','2026-11-27 09:46:47.096','2026-11-29 07:50:41.667'),(3,'+910000000000','Church Administrator','$2b$12$ll3Q5DFmYK4i4ea6CqV6luzdMLJRtE3OTfsNZlDA7ETly.lXsiyH2',1,1,1,'2026-11-29 12:05:51.503','2026-11-27 10:31:19.505','2026-11-29 12:05:51.505'),(4,'+919842040907','Immanuel',NULL,3,1,1,'2026-11-27 16:15:45.220','2026-11-27 16:15:45.222','2026-11-27 16:15:45.222'),(382,'9852115431','Pref Test User',NULL,1,0,1,NULL,'2026-11-29 11:35:15.451','2026-11-29 11:35:15.451');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `worship_schedules`
--

DROP TABLE IF EXISTS `worship_schedules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `worship_schedules` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `day_of_week` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `time` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `location` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `is_special` tinyint(1) NOT NULL DEFAULT '0',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `worship_schedules`
--

LOCK TABLES `worship_schedules` WRITE;
/*!40000 ALTER TABLE `worship_schedules` DISABLE KEYS */;
/*!40000 ALTER TABLE `worship_schedules` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'csi_mudalur_church'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-30 10:08:37
