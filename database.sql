

--
-- Table structure for table `User`
--

CREATE TABLE `User` (
    `id` int(11) NOT NULL AUTO_INCREMENT,
    `username` varchar(50) NOT NULL,
    `password_hash` varchar(255) NOT NULL,
    `creation_date` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Table structure for table `Work`
--

CREATE TABLE `Work` (
    `id` int(11) NOT NULL AUTO_INCREMENT,
    `owner_id` int(11) NOT NULL,
    `name` varchar(100) NOT NULL,
    `creation_date` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `classes` json NOT NULL,
    `currently_working_on` int(11) DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `owner_id` (`owner_id`),
    UNIQUE KEY `unique_work_order` (`work_id`, `upload_order`),
    CONSTRAINT `work_ibfk_1` FOREIGN KEY (`owner_id`) REFERENCES `User` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Table structure for table `Image`
--

CREATE TABLE `Image` (
    `id` int(11) NOT NULL AUTO_INCREMENT,
    `work_id` int(11) NOT NULL,
    `filename` varchar(255) NOT NULL,
    `path` varchar(255) NOT NULL,
    `upload_order` INT NOT NULL,
    `width` int(11) NOT NULL,
    `height` int(11) NOT NULL,
    `annotations` json DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `work_id` (`work_id`),
    CONSTRAINT `image_ibfk_1` FOREIGN KEY (`work_id`) REFERENCES `Work` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Add deferred foreign key (circular dependency: Work -> Image -> Work)
--

ALTER TABLE `Work`
ADD CONSTRAINT `work_ibfk_2` FOREIGN KEY (`currently_working_on`) REFERENCES `Image` (`id`) ON DELETE SET NULL;