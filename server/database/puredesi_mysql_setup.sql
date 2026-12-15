-- Pure Desi MySQL Schema + Initial Seed Data (Hostinger / MySQL 8 / MariaDB)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `migrations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(191) NOT NULL,
  `batch` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(191) NOT NULL,
  `email` varchar(191) NOT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(191) NOT NULL,
  `role` varchar(191) NOT NULL DEFAULT 'customer',
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `email` varchar(191) NOT NULL,
  `token` varchar(191) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` varchar(191) NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text,
  `payload` longtext NOT NULL,
  `last_activity` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_index` (`user_id`),
  KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cache` (
  `key` varchar(191) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` bigint NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cache_locks` (
  `key` varchar(191) NOT NULL,
  `owner` varchar(191) NOT NULL,
  `expiration` bigint NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_locks_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `jobs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `queue` varchar(191) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` tinyint unsigned NOT NULL,
  `reserved_at` int unsigned DEFAULT NULL,
  `available_at` int unsigned NOT NULL,
  `created_at` int unsigned NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_batches` (
  `id` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `total_jobs` int NOT NULL,
  `pending_jobs` int NOT NULL,
  `failed_jobs` int NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext,
  `cancelled_at` int DEFAULT NULL,
  `created_at` int NOT NULL,
  `finished_at` int DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `failed_jobs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `uuid` varchar(191) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`),
  KEY `failed_jobs_connection_queue_failed_at_index` (`connection`(100),`queue`(100),`failed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(191) NOT NULL,
  `slug` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `hindi_tag` varchar(191) NOT NULL DEFAULT '',
  `category` varchar(191) NOT NULL,
  `badge` varchar(191) NOT NULL DEFAULT 'Pure Bilona',
  `rating` decimal(3,2) NOT NULL DEFAULT '4.90',
  `reviews` int unsigned NOT NULL DEFAULT '0',
  `short_desc` text NOT NULL,
  `description` text NOT NULL,
  `image` varchar(191) NOT NULL,
  `variants` json NOT NULL,
  `highlights` json DEFAULT NULL,
  `batch_no` varchar(191) NOT NULL DEFAULT 'PD-2612',
  `smoke_point` varchar(191) NOT NULL DEFAULT '250°C',
  `nutrition` json DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `products_code_unique` (`code`),
  UNIQUE KEY `products_slug_unique` (`slug`),
  KEY `products_category_index` (`category`),
  KEY `products_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_number` varchar(191) NOT NULL,
  `items` json NOT NULL,
  `shipping_address` json NOT NULL,
  `subtotal` decimal(12,2) NOT NULL,
  `shipping_fee` decimal(12,2) NOT NULL DEFAULT '0.00',
  `total_amount` decimal(12,2) NOT NULL,
  `payment_method` varchar(191) NOT NULL,
  `payment_status` varchar(191) NOT NULL DEFAULT 'pending',
  `payment_info` json DEFAULT NULL,
  `order_status` varchar(191) NOT NULL DEFAULT 'placed',
  `shiprocket_info` json DEFAULT NULL,
  `shiprocket_awb_code` varchar(191) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `orders_order_number_unique` (`order_number`),
  KEY `orders_payment_status_index` (`payment_status`),
  KEY `orders_order_status_index` (`order_status`),
  KEY `orders_shiprocket_awb_code_index` (`shiprocket_awb_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inquiries` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(191) NOT NULL,
  `email` varchar(191) NOT NULL,
  `topic` varchar(191) NOT NULL DEFAULT 'Customer Support',
  `message` text NOT NULL,
  `status` varchar(191) NOT NULL DEFAULT 'new',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `inquiries_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `recipes` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(191) NOT NULL,
  `title` varchar(191) NOT NULL,
  `time` varchar(191) NOT NULL DEFAULT '5 mins',
  `dosha` varchar(191) NOT NULL DEFAULT 'Balances Vata & Pitta',
  `image` varchar(191) NOT NULL DEFAULT '/images/a2-gir-ghee.jpg',
  `benefit` text NOT NULL,
  `steps` json DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `recipes_code_unique` (`code`),
  KEY `recipes_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `subscribers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `email` varchar(191) NOT NULL,
  `source` varchar(191) NOT NULL DEFAULT 'footer',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `subscribers_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `site_settings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `key` varchar(191) NOT NULL DEFAULT 'main',
  `brand_name` varchar(191) NOT NULL,
  `announcement_text` text NOT NULL,
  `free_shipping_threshold` decimal(10,2) NOT NULL DEFAULT '999.00',
  `shipping_fee` decimal(10,2) NOT NULL DEFAULT '79.00',
  `categories` json NOT NULL,
  `hero` json NOT NULL,
  `marquee_items` json NOT NULL,
  `heritage_banner` json NOT NULL,
  `bilona_steps` json NOT NULL,
  `lab_metrics` json NOT NULL,
  `contact` json NOT NULL,
  `footer` json NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `site_settings_key_unique` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `fcm_tokens` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `token` text NOT NULL,
  `token_hash` char(64) NOT NULL,
  `role` varchar(191) NOT NULL DEFAULT 'customer',
  `order_number` varchar(191) DEFAULT NULL,
  `email` varchar(191) DEFAULT NULL,
  `device_label` varchar(191) DEFAULT NULL,
  `last_seen_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `fcm_tokens_token_hash_unique` (`token_hash`),
  KEY `fcm_tokens_role_index` (`role`),
  KEY `fcm_tokens_order_number_index` (`order_number`),
  KEY `fcm_tokens_email_index` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `event` varchar(191) NOT NULL,
  `audience` varchar(191) NOT NULL DEFAULT 'admin',
  `order_number` varchar(191) DEFAULT NULL,
  `title` varchar(191) NOT NULL,
  `body` text NOT NULL,
  `link` varchar(191) DEFAULT NULL,
  `data` json DEFAULT NULL,
  `target_count` int unsigned NOT NULL DEFAULT '0',
  `sent_count` int unsigned NOT NULL DEFAULT '0',
  `failed_count` int unsigned NOT NULL DEFAULT '0',
  `status` varchar(191) NOT NULL DEFAULT 'queued',
  `error_message` text,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `notification_logs_event_index` (`event`),
  KEY `notification_logs_audience_index` (`audience`),
  KEY `notification_logs_order_number_index` (`order_number`),
  KEY `notification_logs_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('1', '0001_01_01_000000_create_users_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('2', '0001_01_01_000001_create_cache_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('3', '0001_01_01_000002_create_jobs_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('4', '2026_12_15_000001_add_role_to_users_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('5', '2026_12_15_000002_create_products_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('6', '2026_12_15_000003_create_orders_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('7', '2026_12_15_000004_create_inquiries_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('8', '2026_12_15_000005_create_recipes_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('9', '2026_12_15_000006_create_subscribers_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('10', '2026_12_15_000007_create_site_settings_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('11', '2026_12_15_000008_create_fcm_tokens_table', '1');
INSERT IGNORE INTO `migrations` (`id`, `migration`, `batch`) VALUES ('12', '2026_12_15_000009_create_notification_logs_table', '1');

INSERT IGNORE INTO `users` (`id`, `name`, `email`, `email_verified_at`, `password`, `remember_token`, `created_at`, `updated_at`, `role`) VALUES ('1', 'Pure Desi Admin', 'admin@puredesi.in', NULL, '$2y$12$3OYFhlGZKS/hImQvydAM/OULtsG36G7SPggB/24g.9Lsnvx0bj7v.', NULL, '2026-12-15 18:07:08', '2026-12-15 18:07:08', 'admin');

INSERT IGNORE INTO `products` (`id`, `code`, `slug`, `name`, `hindi_tag`, `category`, `badge`, `rating`, `reviews`, `short_desc`, `description`, `image`, `variants`, `highlights`, `batch_no`, `smoke_point`, `nutrition`, `is_active`, `created_at`, `updated_at`) VALUES ('1', 'a2-gir-cow-ghee', 'a2-gir-cow-bilona-ghee', 'A2 Gir Cow Cultured Bilona Ghee', 'शुद्ध गिर गाय बिलोना घी', 'A2 Cow Ghee', 'Bestseller', '4.9', '1284', 'Hand-churned from A2 curd of free-grazing Gir cows using traditional wooden bilona & slow-simmered on earthen chulha.', 'Crafted in small dawn batches from the whole milk of grass-fed indigenous Gir cows. We culture the milk into curd overnight in earthen pots, hand-churn it bi-directionally with a wooden madhani to separate makhan, and slow-simmer on cow-dung & wood-fired flames until aromatic golden danedar ghee emerges.', '/images/a2-gir-ghee.jpg', '[{\"size\":\"250 ml\",\"price\":625,\"mrp\":699,\"stock\":80},{\"size\":\"500 ml\",\"price\":1190,\"mrp\":1350,\"stock\":65},{\"size\":\"1 Litre\",\"price\":2290,\"mrp\":2599,\"stock\":45},{\"size\":\"2 Litre\",\"price\":4390,\"mrp\":4999,\"stock\":25}]', '[\"100% Grass-Fed Indigenous Gir Cow A2 Milk\",\"30 Litres of A2 Milk = 1 Litre of Pure Ghee\",\"Rich Granular (Danedar) Texture & Nutty Aroma\",\"Lab-Tested Zero Adulteration \\u2022 Glass Jar Packed\"]', 'PD-GIR-2612', '252°C', '{\"energy\":\"898 kcal \\/ 100g\",\"totalFat\":\"99.7g\",\"saturatedFat\":\"62.4g\",\"butyricAcid\":\"4.1g\",\"vitaminA\":\"3100 IU\"}', '1', '2026-12-15 18:07:08', '2026-12-15 18:07:08');
INSERT IGNORE INTO `products` (`id`, `code`, `slug`, `name`, `hindi_tag`, `category`, `badge`, `rating`, `reviews`, `short_desc`, `description`, `image`, `variants`, `highlights`, `batch_no`, `smoke_point`, `nutrition`, `is_active`, `created_at`, `updated_at`) VALUES ('2', 'turmeric-spiced-ghee', 'ayurvedic-haldi-pepper-a2-ghee', 'Lakadong Haldi & Black Pepper A2 Ghee', 'हल्दी काली मिर्च आयुर्वेदिक घी', 'Spiced Ghee', 'Immunity Blend', '4.9', '418', 'A2 Gir Cow Bilona Ghee slow-infused with high-curcumin Lakadong turmeric and freshly cracked Malabar black pepper.', 'Inspired by classical Ayurvedic ghrita formulations, fat-soluble curcumin from heirloom Meghalaya Lakadong turmeric binds directly with pure A2 ghee lipids—boosting absorption up to 7x with a pinch of piperine from Malabar black pepper.', '/images/turmeric-ghee.jpg', '[{\"size\":\"250 ml\",\"price\":740,\"mrp\":850,\"stock\":45},{\"size\":\"500 ml\",\"price\":1390,\"mrp\":1590,\"stock\":35}]', '[\"7%+ Curcumin Lakadong Heirloom Turmeric\",\"Infused in Pure A2 Gir Cow Bilona Base\",\"Ideal for Golden Milk, Khichdi & Morning Spoonful\",\"Supports Joint Comfort & Seasonal Immunity\"]', 'PD-HLD-2609', '245°C', '{\"energy\":\"890 kcal \\/ 100g\",\"totalFat\":\"98.5g\",\"curcuminoids\":\"1.2g\",\"butyricAcid\":\"3.8g\",\"vitaminA\":\"2950 IU\"}', '1', '2026-12-15 18:07:08', '2026-12-15 18:07:08');
INSERT IGNORE INTO `products` (`id`, `code`, `slug`, `name`, `hindi_tag`, `category`, `badge`, `rating`, `reviews`, `short_desc`, `description`, `image`, `variants`, `highlights`, `batch_no`, `smoke_point`, `nutrition`, `is_active`, `created_at`, `updated_at`) VALUES ('3', 'family-ghee-combo', 'pure-desi-heritage-ghee-trio', 'Pure Desi Heritage Ghee Combo Box', 'शुद्ध देसी विरासत कॉम्बो', 'Combos', 'Save 15%', '5', '289', 'A2 Gir Cow Ghee (500ml) + Lakadong Haldi & Black Pepper A2 Ghee (500ml) with a complimentary brass spoon.', 'Experience the full spectrum of Pure Desi’s Vedic ghee craft. Includes our signature golden A2 Gir Cow Bilona Ghee and Ayurvedic Lakadong Haldi-Pepper A2 Ghee—beautifully boxed with a handcrafted Kansa/brass ghee spoon.', '/images/a2-gir-ghee.jpg', '[{\"size\":\"1L Combo + Brass Spoon\",\"price\":2290,\"mrp\":2940,\"stock\":30},{\"size\":\"2L Family Box + Spoon\",\"price\":4390,\"mrp\":5490,\"stock\":18}]', '[\"Includes Free Handcrafted Brass Ghee Spoon\",\"Signature A2 Gir Cow & Haldi Bilona Ghee Varieties\",\"Festive Gift-Ready Eco Kraft Packaging\",\"Lab Certificates Included Inside Box\"]', 'PD-CMB-2612', '250°C', '{\"energy\":\"896 kcal \\/ 100g\",\"totalFat\":\"99.5g\",\"butyricAcid\":\"4.0g\",\"omega3\":\"1.4g\",\"vitaminA\":\"3050 IU\"}', '1', '2026-12-15 18:07:08', '2026-12-15 18:07:08');

INSERT IGNORE INTO `recipes` (`id`, `code`, `title`, `time`, `dosha`, `image`, `benefit`, `steps`, `is_active`, `created_at`, `updated_at`) VALUES ('1', 'phulka-ghee', 'Hot Phulka Roti with Bilona Ghee', '5 mins', 'Balances Vata & Pitta', '/images/a2-gir-ghee.jpg', 'A teaspoon of A2 ghee on warm wheat roti lowers its glycemic index and lubricates digestion.', '[\"Puff fresh whole-wheat phulka directly over the flame.\",\"Immediately drizzle 1 tsp Pure Desi A2 Gir Cow Ghee from a warm brass spoon.\",\"Let the golden drop melt across the blistered surface before serving.\"]', '1', '2026-12-15 18:07:09', '2026-12-15 18:07:09');
INSERT IGNORE INTO `recipes` (`id`, `code`, `title`, `time`, `dosha`, `image`, `benefit`, `steps`, `is_active`, `created_at`, `updated_at`) VALUES ('2', 'golden-haldi-milk', 'Bedtime Golden Haldi A2 Milk', '7 mins', 'Deep Sleep & Immunity', '/images/turmeric-ghee.jpg', 'Healthy A2 milk fats + curcuminoids soothe joints and calm the nervous system before sleep.', '[\"Warm 200ml fresh A2 cow milk in a steel or clay vessel.\",\"Stir in 1\\/2 tsp Lakadong Haldi & Black Pepper A2 Ghee.\",\"Whisk gently until frothy and sip warm.\"]', '1', '2026-12-15 18:07:09', '2026-12-15 18:07:09');
INSERT IGNORE INTO `recipes` (`id`, `code`, `title`, `time`, `dosha`, `image`, `benefit`, `steps`, `is_active`, `created_at`, `updated_at`) VALUES ('3', 'morning-ritual', 'Ayurvedic Morning Empty-Stomach Ritual', '2 mins', 'Ojas & Gut Lining', '/images/a2-gir-ghee.jpg', 'Butyric acid in cultured bilona ghee nourishes colonocytes and awakens digestive fire (Agni).', '[\"Scoop 1\\/2 tsp room-temperature Pure Desi A2 Ghee into a clean spoon.\",\"Consume on an empty stomach, followed by 150ml lukewarm water.\",\"Wait 20 minutes before breakfast for optimal absorption.\"]', '1', '2026-12-15 18:07:09', '2026-12-15 18:07:09');

INSERT IGNORE INTO `site_settings` (`id`, `key`, `brand_name`, `announcement_text`, `free_shipping_threshold`, `shipping_fee`, `categories`, `hero`, `marquee_items`, `heritage_banner`, `bilona_steps`, `lab_metrics`, `contact`, `footer`, `created_at`, `updated_at`) VALUES ('1', 'main', 'Pure देसी', 'Fresh Dawn Bilona Batch Ready • Free Shipping Above ₹999 • 100% Lab-Tested A2 Gir Cow Ghee', '999', '79', '[\"A2 Cow Ghee\",\"Spiced Ghee\",\"Combos\"]', '{\"eyebrow\":\"Vedic Bilona Dairy \\u2022 Gujarat & Haryana\",\"titleLine1\":\"Liquid Gold,\",\"titleHighlight\":\"Churned at Dawn.\",\"description\":\"Experience Pure \\u0926\\u0947\\u0938\\u0940 \\u2014 authentic A2 Gir Cow Bilona Ghee and Lakadong Haldi A2 Ghee crafted from cultured whole curd, never cream. One warm drop on your phulka roti awakens generations of nourishment.\",\"primaryCtaText\":\"Shop Pure Bilona Ghee\",\"secondaryCtaText\":\"Explore Our Bilona Craft\",\"stats\":[{\"val\":\"30:1\",\"label\":\"A2 Milk to Ghee Ratio\"},{\"val\":\"100%\",\"label\":\"Grass-Fed Gir Herd\"},{\"val\":\"4.9\\u2605\",\"label\":\"3,500+ Happy Kitchens\"}]}', '[\"30 Litres A2 Milk = 1 Litre Bilona Ghee\",\"100% Free-Grazing Indigenous Gir Cows\",\"Hand-Churned in Earthen Matkas Before Dawn\",\"Lab-Tested Zero Adulteration & A2A2 Purity\",\"UV-Safe Eco Glass Jars \\u2022 Zero Plastic\"]', '{\"eyebrow\":\"Transparent Batch Traceability\",\"title\":\"Meet the Cows & Farmers Behind Every Jar\",\"description\":\"Every Pure \\u0926\\u0947\\u0938\\u0940 jar carries a batch code linked to independent NABL lab reports verifying A2 beta-casein purity, fatty acid profile, and zero adulteration.\",\"image\":\"\\/images\\/farm-heritage.jpg\"}', '[{\"step\":\"01\",\"title\":\"Free-Grazing Gir Cows\",\"hindi\":\"\\u092e\\u0941\\u0915\\u094d\\u0924 \\u091a\\u0930\\u093e\\u0917\\u093e\\u0939\",\"desc\":\"Our indigenous Gir cows graze freely on chemical-free pastures, herbs, and mineral-rich fodder\\u2014never tied or injected with hormones.\"},{\"step\":\"02\",\"title\":\"Earthen Pot Curd Setting\",\"hindi\":\"\\u092e\\u093f\\u091f\\u094d\\u091f\\u0940 \\u0915\\u0940 \\u0939\\u093e\\u0902\\u0921\\u0940 \\u092e\\u0947\\u0902 \\u0926\\u0939\\u0940\",\"desc\":\"Fresh A2 milk is boiled gently and cultured overnight with a spoonful of heritage starter curd inside breathable clay matkas.\"},{\"step\":\"03\",\"title\":\"Dawn Bilona Churning\",\"hindi\":\"\\u092c\\u094d\\u0930\\u0939\\u094d\\u092e \\u092e\\u0941\\u0939\\u0942\\u0930\\u094d\\u0924 \\u092c\\u093f\\u0932\\u094b\\u0928\\u093e \\u092e\\u0925\\u0928\\u0940\",\"desc\":\"Before sunrise, the whole curd is hand-churned bi-directionally with a wooden madhani until frothy white makhan rises.\"},{\"step\":\"04\",\"title\":\"Slow Chulha Simmering\",\"hindi\":\"\\u0927\\u0940\\u092e\\u0940 \\u0906\\u0902\\u091a \\u092a\\u0930 \\u092a\\u0915\\u093e\\u0928\\u093e\",\"desc\":\"Pure makhan is simmered slowly over a gentle flame until moisture evaporates, leaving behind golden, nutty, danedar ghee.\"},{\"step\":\"05\",\"title\":\"Glass Jar & Lab Purity\",\"hindi\":\"\\u0915\\u093e\\u0902\\u091a \\u0915\\u0947 \\u091c\\u093e\\u0930 \\u092e\\u0947\\u0902 \\u092a\\u0948\\u0915\\u093f\\u0902\\u0917\",\"desc\":\"Every batch is tested for A2 purity and packed warm in UV-safe glass jars to lock in aroma without plastic leaching.\"}]', '[{\"test\":\"A2 Beta-Casein Purity\",\"result\":\"100% A2A2 Verified\",\"standard\":\"PCR DNA Assay\"},{\"test\":\"RM Value (Reichert-Meissl)\",\"result\":\"29.4 (Pure Milk Fat)\",\"standard\":\"FSSAI >= 26.0\"},{\"test\":\"Moisture Content\",\"result\":\"0.18%\",\"standard\":\"Max 0.30%\"},{\"test\":\"Vegetable Oil \\/ Vanaspati\",\"result\":\"Not Detected (0%)\",\"standard\":\"Baudouin & Phytosterol Test\"},{\"test\":\"Antibiotics & Oxytocin\",\"result\":\"Not Detected (0%)\",\"standard\":\"LC-MS\\/MS Screening\"}]', '{\"gaushalaName\":\"Pure Desi Gaushala & Bilona Kendra\",\"address\":\"Survey 104, Bhavnagar Highway, Gujarat 364001\",\"phone\":\"+91 98250 14321\",\"hours\":\"Mon\\u2013Sat, 9 AM \\u2013 7 PM\",\"email\":\"namaste@puredesi.in\"}', '{\"tagline\":\"Rooted in Vedic Bilona wisdom. We craft small-batch A2 Gir Cow Ghee and Ayurvedic spiced ghee directly from chemical-free Indian pastures.\",\"certificationsText\":\"FSSAI Certified \\u2022 100% A2A2 Tested Herd \\u2022 Glass Jar Packed\"}', '2026-12-15 18:07:09', '2026-12-15 18:07:09');

SET FOREIGN_KEY_CHECKS = 1;
