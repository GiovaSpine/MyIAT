

--
-- Table structure for table `User`
--

DROP TABLE IF EXISTS `User`;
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

DROP TABLE IF EXISTS `Work`;
CREATE TABLE `Work` (
    `id` int(11) NOT NULL AUTO_INCREMENT,
    `owner_id` int(11) NOT NULL,
    `name` varchar(100) NOT NULL,
    `creation_date` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `classes` json NOT NULL,
    `last_worked_on_image_id` int(11) DEFAULT NULL,
    `number_of_images` int(11) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `owner_id` (`owner_id`),
    UNIQUE KEY `unique_user_work` (`owner_id`, `name`),
    CONSTRAINT `work_ibfk_1` FOREIGN KEY (`owner_id`) REFERENCES `User` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Table structure for table `Image`
--

DROP TABLE IF EXISTS `Image`;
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
    UNIQUE KEY `unique_work_order` (`work_id`, `upload_order`),
    CONSTRAINT `image_ibfk_1` FOREIGN KEY (`work_id`) REFERENCES `Work` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Add deferred foreign key (circular dependency: Work -> Image -> Work)
--

ALTER TABLE `Work`
ADD CONSTRAINT `work_ibfk_2` FOREIGN KEY (`last_worked_on_image_id`) REFERENCES `Image` (`id`) ON DELETE SET NULL;