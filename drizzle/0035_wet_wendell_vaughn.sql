CREATE TABLE `postcodeGeo` (
	`postcode` varchar(10) NOT NULL,
	`latitude` decimal(10,7),
	`longitude` decimal(10,7),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `postcodeGeo_postcode` PRIMARY KEY(`postcode`)
);
--> statement-breakpoint
ALTER TABLE `cars` ADD `postcode` varchar(10);--> statement-breakpoint
ALTER TABLE `cars` ADD `town` varchar(100);--> statement-breakpoint
ALTER TABLE `cars` ADD `latitude` decimal(10,7);--> statement-breakpoint
ALTER TABLE `cars` ADD `longitude` decimal(10,7);--> statement-breakpoint
CREATE INDEX `cars_latitude_idx` ON `cars` (`latitude`);