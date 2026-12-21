ALTER TABLE `cars` ADD `sellerId` varchar(64);--> statement-breakpoint
ALTER TABLE `cars` ADD `sellerMobile` varchar(30);--> statement-breakpoint
ALTER TABLE `cars` ADD `sellerAddress` varchar(255);--> statement-breakpoint
CREATE INDEX `cars_sellerId_idx` ON `cars` (`sellerId`);