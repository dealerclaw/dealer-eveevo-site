import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, boolean, json, index } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).unique(), // Made nullable for email/password users
  name: text("name"),
  email: varchar("email", { length: 320 }).notNull().unique(), // Made required and unique
  loginMethod: varchar("loginMethod", { length: 64 }), // 'email', 'google', 'apple', 'manus'
  passwordHash: varchar("passwordHash", { length: 255 }), // For email/password auth
  emailVerified: boolean("emailVerified").default(false),
  verificationToken: varchar("verificationToken", { length: 255 }),
  resetPasswordToken: varchar("resetPasswordToken", { length: 255 }),
  resetPasswordExpires: timestamp("resetPasswordExpires"),
  role: mysqlEnum("role", ["user", "admin", "dealer"]).default("user").notNull(),
  accountType: mysqlEnum("accountType", ["individual", "business"]).default("individual"),
  phone: varchar("phone", { length: 20 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/**
 * Dealers table
 */
export const dealers = mysqlTable("dealers", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id),
  firebaseId: varchar("firebaseId", { length: 128 }),
  name: text("name").notNull(),
  description: text("description"),
  address: text("address"),
  city: varchar("city", { length: 100 }),
  postcode: varchar("postcode", { length: 20 }),
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
  phone: varchar("phone", { length: 20 }),
  email: varchar("email", { length: 320 }),
  whatsappNumber: varchar("whatsappNumber", { length: 20 }),
  website: varchar("website", { length: 500 }),
  logoUrl: varchar("logoUrl", { length: 500 }),
  profileUrl: varchar("profileUrl", { length: 500 }),
  rating: decimal("rating", { precision: 3, scale: 2 }),
  reviewCount: int("reviewCount").default(0),
  businessHours: text("businessHours"), // JSON string: {"monday": "9:00-17:00", ...}
  isVerified: boolean("isVerified").default(false),
  
  // Dealer-to-Dealer subscription
  subscriptionStatus: mysqlEnum("subscriptionStatus", ["none", "active", "expired"]).default("none"),
  subscriptionExpiresAt: timestamp("subscriptionExpiresAt"),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 255 }),
  
  // Referral program
  referralCode: varchar("referralCode", { length: 20 }).unique(),
  referredBy: int("referredBy"),
  referralCredits: decimal("referralCredits", { precision: 10, scale: 2 }).default("0"),

  // DealerClaw integration
  dealerClawDealerId: int("dealerClawDealerId"),  // DealerClaw dealer ID for linking pushed cars

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/**
 * Cars table - synced from Firebase and OneAuto API
 */
export const cars = mysqlTable("cars", {
  id: int("id").autoincrement().primaryKey(),
  firebaseId: varchar("firebaseId", { length: 128 }).unique(),
  dealerId: int("dealerId").references(() => dealers.id),
  make: varchar("make", { length: 100 }).notNull(),
  model: varchar("model", { length: 100 }).notNull(),
  year: int("year"),
  price: decimal("price", { precision: 10, scale: 2 }),
  retailPrice: decimal("retailPrice", { precision: 10, scale: 2 }), // Retail/market price for reference
  mileage: int("mileage"),
  condition: mysqlEnum("condition", ["new", "used"]).default("used"),
  bodyType: varchar("bodyType", { length: 50 }),
  color: varchar("color", { length: 50 }),
  fuelType: varchar("fuelType", { length: 50 }),
  transmission: varchar("transmission", { length: 50 }),
  
  // EV specific fields
  batteryCapacity: decimal("batteryCapacity", { precision: 6, scale: 2 }),
  range: int("range"), // WLTP range in miles
  realRange: int("realRange"), // Real-world range in miles
  chargingTime: varchar("chargingTime", { length: 100 }),
  acceleration: varchar("acceleration", { length: 50 }),
  topSpeed: int("topSpeed"),
  power: int("power"), // in kW
  evdbVehicleId: int("evdbVehicleId"), // EV Database ID for linking to /ev-specs/:id
  
  // Images and media
  images: json("images").$type<string[]>(),
  mainImage: varchar("mainImage", { length: 500 }),
  
  // Additional info
  description: text("description"),
  features: json("features").$type<string[]>(),
  vin: varchar("vin", { length: 50 }),
  registrationNumber: varchar("registrationNumber", { length: 20 }),
  
  // Status
  isAvailable: boolean("isAvailable").default(true),
  isFeatured: boolean("isFeatured").default(false),
  
  // Marketplace type
  marketplace: mysqlEnum("marketplace", ["consumer", "dealer_only"]).default("consumer"),
  
  // Auction fields for dealer marketplace
  isAuction: boolean("isAuction").default(false),
  auctionStartDate: timestamp("auctionStartDate"),
  auctionEndDate: timestamp("auctionEndDate"),
  startingBid: decimal("startingBid", { precision: 10, scale: 2 }),
  reservePrice: decimal("reservePrice", { precision: 10, scale: 2 }), // Minimum acceptable price
  currentHighestBid: decimal("currentHighestBid", { precision: 10, scale: 2 }),
  buyNowPrice: decimal("buyNowPrice", { precision: 10, scale: 2 }), // Instant purchase price
  
  // Inspection reports (S3 URLs to PDF files)
  inspectionReports: json("inspectionReports").$type<Array<{url: string, name: string, type: string, uploadedAt: string}>>(),
  
  // Condition notes for dealer inventory
  conditionNotes: text("conditionNotes"),
  
  // Inventory health tracking
  inventoryHealthRating: mysqlEnum("inventoryHealthRating", ["green", "amber", "blue"]).default("green"),
  originalPrice: decimal("originalPrice", { precision: 10, scale: 2 }), // Track original listing price
  priceChangePercentage: decimal("priceChangePercentage", { precision: 5, scale: 2 }), // % price change
  daysOnMarket: int("daysOnMarket").default(0), // Calculated field
  lastHealthCheck: timestamp("lastHealthCheck"),
  oneAutoUrl: varchar("oneAutoUrl", { length: 500 }), // Link to OneAuto listing

  // DealerClaw sync fields
  dealerClawCarId: int("dealerClawCarId"),        // DealerClaw car ID for sync deduplication
  dealerClawDealerId: int("dealerClawDealerId"),  // DealerClaw dealer ID
  rebeccaReview: text("rebeccaReview"),           // Rebecca AI review JSON blob

  // Dealer location (from the app's `address`; coordinates from postcodes.io via postcodeGeo)
  postcode: varchar("postcode", { length: 10 }),
  town: varchar("town", { length: 100 }),
  // Selling dealer, copied from the app's car (One Auto and DealerClaw stock: trade sellers only).
  sellerName: varchar("sellerName", { length: 200 }),
  sellerPhone: varchar("sellerPhone", { length: 30 }),
  sellerWhatsapp: varchar("sellerWhatsapp", { length: 20 }),
  sellerWebsite: varchar("sellerWebsite", { length: 500 }),
  sellerId: varchar("sellerId", { length: 64 }), // the app's dealer id: One Auto dealer id or "dealerclaw_<id>"
  sellerMobile: varchar("sellerMobile", { length: 30 }),
  sellerAddress: varchar("sellerAddress", { length: 255 }),
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("cars_latitude_idx").on(t.latitude),
  index("cars_sellerId_idx").on(t.sellerId),
]);

/**
 * UK postcode -> coordinates cache (postcodes.io). Null coordinates mean
 * postcodes.io didn't know the postcode; those are re-asked after 30 days.
 */
export const postcodeGeo = mysqlTable("postcodeGeo", {
  postcode: varchar("postcode", { length: 10 }).primaryKey(), // normalised, e.g. "SA10 6RF"
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/**
 * Car reservations table
 */
export const reservations = mysqlTable("reservations", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id).notNull(),
  carId: int("carId").references(() => cars.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id),
  
  // Reservation details
  status: mysqlEnum("status", ["pending", "confirmed", "cancelled", "completed"]).default("pending").notNull(),
  reservationDate: timestamp("reservationDate").notNull(),
  viewingDate: timestamp("viewingDate"),
  
  // User contact info
  userName: varchar("userName", { length: 255 }),
  userEmail: varchar("userEmail", { length: 320 }),
  userPhone: varchar("userPhone", { length: 20 }),
  
  // Additional info
  notes: text("notes"),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/**
 * User favorites/wishlist
 */
export const favorites = mysqlTable("favorites", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id).notNull(),
  carId: int("carId").references(() => cars.id).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Saved searches
 */
export const savedSearches = mysqlTable("savedSearches", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id).notNull(),
  name: varchar("name", { length: 255 }),
  searchParams: json("searchParams").$type<Record<string, any>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Finance applications
 */
export const financeApplications = mysqlTable("financeApplications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id).notNull(),
  carId: int("carId").references(() => cars.id),
  
  // Application details
  status: mysqlEnum("status", ["draft", "submitted", "approved", "rejected"]).default("draft"),
  loanAmount: decimal("loanAmount", { precision: 10, scale: 2 }),
  depositAmount: decimal("depositAmount", { precision: 10, scale: 2 }),
  term: int("term"), // in months
  monthlyPayment: decimal("monthlyPayment", { precision: 10, scale: 2 }),
  preApprovedAmount: decimal("preApprovedAmount", { precision: 10, scale: 2 }), // Max amount user can borrow
  creditScore: int("creditScore"), // Credit score from Evolution Funding
  
  // Applicant info
  applicantData: json("applicantData").$type<Record<string, any>>(),
  
  // Evolution Funding response
  externalApplicationId: varchar("externalApplicationId", { length: 100 }),
  responseData: json("responseData").$type<Record<string, any>>(),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/**
 * Car views tracking for analytics
 */
export const carViews = mysqlTable("carViews", {
  id: int("id").autoincrement().primaryKey(),
  carId: int("carId").references(() => cars.id).notNull(),
  userId: int("userId").references(() => users.id),
  ipAddress: varchar("ipAddress", { length: 45 }),
  userAgent: text("userAgent"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Car inquiries for dealer tracking
 */
export const carInquiries = mysqlTable("carInquiries", {
  id: int("id").autoincrement().primaryKey(),
  carId: int("carId").references(() => cars.id).notNull(),
  userId: int("userId").references(() => users.id),
  dealerId: int("dealerId").references(() => dealers.id),
  
  // Contact info
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 20 }),
  
  // Inquiry details
  message: text("message"),
  inquiryType: mysqlEnum("inquiryType", ["test_drive", "price_inquiry", "general", "finance"]).default("general"),
  status: mysqlEnum("status", ["new", "contacted", "closed"]).default("new"),
  
   createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/**
 * Dealer applications table
 */
export const dealerApplications = mysqlTable("dealerApplications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id),
  
  // Application details
  businessName: text("businessName").notNull(),
  contactName: text("contactName").notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  address: text("address").notNull(),
  description: text("description").notNull(),
  
  // Status
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  reviewedBy: int("reviewedBy").references(() => users.id),
  reviewedAt: timestamp("reviewedAt"),
  reviewNotes: text("reviewNotes"),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/**
 * Test drive bookings table
 */
export const testDriveBookings = mysqlTable("testDriveBookings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id).notNull(),
  carId: int("carId").references(() => cars.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  
  // Booking details
  preferredDate: timestamp("preferredDate").notNull(),
  preferredTime: varchar("preferredTime", { length: 20 }), // e.g., "10:00 AM", "2:00 PM"
  status: mysqlEnum("status", ["pending", "confirmed", "cancelled", "completed"]).default("pending").notNull(),
  
  // Customer contact info
  customerName: varchar("customerName", { length: 255 }).notNull(),
  customerEmail: varchar("customerEmail", { length: 320 }).notNull(),
  customerPhone: varchar("customerPhone", { length: 20 }).notNull(),
  
  // Additional info
  notes: text("notes"),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Dealer = typeof dealers.$inferSelect;
export type InsertDealer = typeof dealers.$inferInsert;
export type Car = typeof cars.$inferSelect;
export type InsertCar = typeof cars.$inferInsert;
export type Reservation = typeof reservations.$inferSelect;
export type InsertReservation = typeof reservations.$inferInsert;
export type Favorite = typeof favorites.$inferSelect;
export type SavedSearch = typeof savedSearches.$inferSelect;
export type FinanceApplication = typeof financeApplications.$inferSelect;
export type CarView = typeof carViews.$inferSelect;
export type CarInquiry = typeof carInquiries.$inferSelect;
export type DealerApplication = typeof dealerApplications.$inferSelect;
export type InsertDealerApplication = typeof dealerApplications.$inferInsert;
export type TestDriveBooking = typeof testDriveBookings.$inferSelect;
export type InsertTestDriveBooking = typeof testDriveBookings.$inferInsert;

/**
 * Dealer Bids table - for auction-style bidding on dealer marketplace vehicles
 */
export const dealerBids = mysqlTable("dealerBids", {
  id: int("id").autoincrement().primaryKey(),
  carId: int("carId").references(() => cars.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(), // Dealer placing the bid
  userId: int("userId").references(() => users.id).notNull(), // User account of the dealer
  
  // Bid details
  bidAmount: decimal("bidAmount", { precision: 10, scale: 2 }).notNull(),
  message: text("message"), // Optional message with the bid
  status: mysqlEnum("status", ["active", "outbid", "winning", "won", "lost"]).default("active").notNull(),
  
  // Payment tracking
  paymentStatus: mysqlEnum("paymentStatus", ["pending", "paid", "failed"]).default("pending"),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }),
  paidAt: timestamp("paidAt"),
  
  // Inspection scheduling
  inspectionScheduledAt: timestamp("inspectionScheduledAt"),
  inspectionNotes: text("inspectionNotes"),
  
  // Timestamps
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DealerBid = typeof dealerBids.$inferSelect;
export type InsertDealerBid = typeof dealerBids.$inferInsert;

/**
 * Proxy Bids table - for automatic bidding up to a maximum amount
 */
export const proxyBids = mysqlTable("proxyBids", {
  id: int("id").autoincrement().primaryKey(),
  carId: int("carId").references(() => cars.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  userId: int("userId").references(() => users.id).notNull(),
  
  // Proxy bid settings
  maxBidAmount: decimal("maxBidAmount", { precision: 10, scale: 2 }).notNull(), // Maximum amount willing to bid
  currentBidAmount: decimal("currentBidAmount", { precision: 10, scale: 2 }).notNull(), // Current actual bid placed
  incrementAmount: decimal("incrementAmount", { precision: 10, scale: 2 }).default("100.00"), // Auto-increment amount
  isActive: boolean("isActive").default(true).notNull(),
  
  // Timestamps
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProxyBid = typeof proxyBids.$inferSelect;
export type InsertProxyBid = typeof proxyBids.$inferInsert;

/**
 * Dealer Offers table - for dealer-to-dealer vehicle bidding
 */
export const dealerOffers = mysqlTable("dealerOffers", {
  id: int("id").autoincrement().primaryKey(),
  carId: int("carId").references(() => cars.id).notNull(),
  fromDealerId: int("fromDealerId").references(() => dealers.id).notNull(), // Dealer making the offer
  toDealerId: int("toDealerId").references(() => dealers.id).notNull(), // Dealer receiving the offer
  
  // Offer details
  offerAmount: decimal("offerAmount", { precision: 10, scale: 2 }).notNull(),
  message: text("message"), // Optional message with the offer
  status: mysqlEnum("status", ["pending", "accepted", "rejected", "countered", "withdrawn"]).default("pending").notNull(),
  
  // Counter offer
  counterAmount: decimal("counterAmount", { precision: 10, scale: 2 }),
  counterMessage: text("counterMessage"),
  
  // Timestamps
  expiresAt: timestamp("expiresAt"), // Optional expiry for time-limited offers
  respondedAt: timestamp("respondedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DealerOffer = typeof dealerOffers.$inferSelect;
export type InsertDealerOffer = typeof dealerOffers.$inferInsert;

/**
 * Dealer Reviews table - customer ratings and reviews for dealers
 */
export const dealerReviews = mysqlTable("dealerReviews", {
  id: int("id").autoincrement().primaryKey(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  userId: int("userId").references(() => users.id).notNull(),
  
  // Review content
  rating: int("rating").notNull(), // 1-5 stars
  reviewText: text("reviewText"),
  
  // Purchase verification
  purchaseId: int("purchaseId"), // Optional: link to dealerBids if review is from verified purchase
  
  // Moderation
  isVerified: boolean("isVerified").default(false), // Verified purchase
  isVisible: boolean("isVisible").default(true),
  
  // Timestamps
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DealerReview = typeof dealerReviews.$inferSelect;
export type InsertDealerReview = typeof dealerReviews.$inferInsert;

/**
 * Dealer Cart table - tracks vehicles selected for bulk purchase
 */
export const dealerCart = mysqlTable("dealerCart", {
  id: int("id").autoincrement().primaryKey(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  carId: int("carId").references(() => cars.id).notNull(),
  
  // Price at time of adding to cart
  priceAtAdd: decimal("priceAtAdd", { precision: 10, scale: 2 }).notNull(),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DealerCartItem = typeof dealerCart.$inferSelect;
export type InsertDealerCartItem = typeof dealerCart.$inferInsert;

/**
 * Dealer Watchlist table - tracks vehicles dealers are monitoring
 */
export const dealerWatchlist = mysqlTable("dealerWatchlist", {
  id: int("id").autoincrement().primaryKey(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  carId: int("carId").references(() => cars.id).notNull(),
  
  // Price tracking
  initialPrice: decimal("initialPrice", { precision: 10, scale: 2 }).notNull(),
  lastNotifiedPrice: decimal("lastNotifiedPrice", { precision: 10, scale: 2 }),
  
  // Alert preferences
  alertOnPriceDrop: boolean("alertOnPriceDrop").default(true),
  alertThreshold: decimal("alertThreshold", { precision: 5, scale: 2 }), // Percentage drop to trigger alert
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DealerWatchlistItem = typeof dealerWatchlist.$inferSelect;
export type InsertDealerWatchlistItem = typeof dealerWatchlist.$inferInsert;

/**
 * Auction History table - tracks auction outcomes and winners
 */
export const auctionHistory = mysqlTable("auctionHistory", {
  id: int("id").autoincrement().primaryKey(),
  carId: int("carId").references(() => cars.id).notNull(),
  sellerDealerId: int("sellerDealerId").references(() => dealers.id).notNull(),
  
  // Auction details
  auctionStartDate: timestamp("auctionStartDate").notNull(),
  auctionEndDate: timestamp("auctionEndDate").notNull(),
  reservePrice: decimal("reservePrice", { precision: 10, scale: 2 }).notNull(),
  
  // Outcome
  status: mysqlEnum("status", ["completed", "expired_no_bids", "expired_below_reserve", "cancelled"]).notNull(),
  winningBidId: int("winningBidId").references(() => dealerBids.id),
  winnerDealerId: int("winnerDealerId").references(() => dealers.id),
  finalPrice: decimal("finalPrice", { precision: 10, scale: 2 }),
  totalBids: int("totalBids").default(0),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AuctionHistory = typeof auctionHistory.$inferSelect;
export type InsertAuctionHistory = typeof auctionHistory.$inferInsert;

/**
 * EV Faults Database - Common problems and solutions for EV models
 * Premium feature for paid dealer subscribers
 */
export const evFaults = mysqlTable("evFaults", {
  id: int("id").autoincrement().primaryKey(),
  
  // Vehicle identification
  make: varchar("make", { length: 100 }).notNull(),
  model: varchar("model", { length: 100 }).notNull(),
  yearFrom: int("yearFrom"), // Applicable from year (e.g., 2013)
  yearTo: int("yearTo"), // Applicable to year (e.g., 2017), null = ongoing
  
  // Problem details
  problemTitle: varchar("problemTitle", { length: 255 }).notNull(),
  description: text("description").notNull(), // Detailed problem description
  symptoms: text("symptoms").notNull(), // What the driver/dealer will notice
  resolution: text("resolution").notNull(), // How to fix or mitigate the problem
  
  // Classification
  category: mysqlEnum("category", [
    "battery",
    "charging",
    "motor_drivetrain",
    "brakes",
    "suspension",
    "electrical",
    "infotainment",
    "hvac",
    "body_trim",
    "safety_systems",
    "software",
    "other"
  ]).notNull(),
  
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).notNull(),
  frequency: mysqlEnum("frequency", ["rare", "occasional", "common", "very_common"]).notNull(),
  
  // Cost information
  estimatedCostMin: decimal("estimatedCostMin", { precision: 10, scale: 2 }),
  estimatedCostMax: decimal("estimatedCostMax", { precision: 10, scale: 2 }),
  laborHours: decimal("laborHours", { precision: 5, scale: 2 }),
  
  // Source tracking
  sourceType: mysqlEnum("sourceType", ["research", "dealer_contributed", "recall", "tsb"]).default("research").notNull(),
  contributedByDealerId: int("contributedByDealerId").references(() => dealers.id),
  recallNumber: varchar("recallNumber", { length: 100 }),
  tsbNumber: varchar("tsbNumber", { length: 100 }),
  
  // Metadata
  isVerified: boolean("isVerified").default(false), // Admin verified
  viewCount: int("viewCount").default(0),
  helpfulCount: int("helpfulCount").default(0), // Dealers can mark as helpful
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type EvFault = typeof evFaults.$inferSelect;
export type InsertEvFault = typeof evFaults.$inferInsert;

/**
 * Dealer contributions to EV faults database
 * Allows dealers to share their experience and solutions
 */
export const evFaultContributions = mysqlTable("evFaultContributions", {
  id: int("id").autoincrement().primaryKey(),
  faultId: int("faultId").references(() => evFaults.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  
  // Contribution type
  contributionType: mysqlEnum("contributionType", [
    "additional_solution",
    "cost_update",
    "symptom_clarification",
    "alternative_fix",
    "parts_recommendation"
  ]).notNull(),
  
  // Contribution content
  content: text("content").notNull(),
  
  // Cost data if applicable
  actualCost: decimal("actualCost", { precision: 10, scale: 2 }),
  actualLaborHours: decimal("actualLaborHours", { precision: 5, scale: 2 }),
  
  // Parts information
  partsUsed: json("partsUsed").$type<Array<{
    partName: string;
    partNumber?: string;
    supplier?: string;
    cost?: number;
  }>>(),
  
  // Metadata
  isVerified: boolean("isVerified").default(false),
  helpfulCount: int("helpfulCount").default(0),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type EvFaultContribution = typeof evFaultContributions.$inferSelect;
export type InsertEvFaultContribution = typeof evFaultContributions.$inferInsert;

/**
 * Track which dealers have marked faults as helpful
 */
export const evFaultHelpful = mysqlTable("evFaultHelpful", {
  id: int("id").autoincrement().primaryKey(),
  faultId: int("faultId").references(() => evFaults.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EvFaultHelpful = typeof evFaultHelpful.$inferSelect;
export type InsertEvFaultHelpful = typeof evFaultHelpful.$inferInsert;


/**
 * EV Fault Ratings - dealer ratings for fault accuracy and solution effectiveness
 */
export const evFaultRatings = mysqlTable("evFaultRatings", {
  id: int("id").autoincrement().primaryKey(),
  faultId: int("faultId").references(() => evFaults.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id).notNull(),
  rating: int("rating").notNull(), // 1-5 stars
  comment: text("comment"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EvFaultRating = typeof evFaultRatings.$inferSelect;
export type InsertEvFaultRating = typeof evFaultRatings.$inferInsert;

/**
 * EV Fault Views - track fault view counts for analytics and trending
 */
export const evFaultViews = mysqlTable("evFaultViews", {
  id: int("id").autoincrement().primaryKey(),
  faultId: int("faultId").references(() => evFaults.id).notNull(),
  dealerId: int("dealerId").references(() => dealers.id),
  viewedAt: timestamp("viewedAt").defaultNow().notNull(),
});

export type EvFaultView = typeof evFaultViews.$inferSelect;
export type InsertEvFaultView = typeof evFaultViews.$inferInsert;

/**
 * Site Settings - global admin-controlled feature flags and configuration
 */
export const siteSettings = mysqlTable("siteSettings", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 128 }).notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SiteSetting = typeof siteSettings.$inferSelect;
export type InsertSiteSetting = typeof siteSettings.$inferInsert;

/**
 * Dealer Enquiries - B2B marketplace contact/enquiry messages between dealers
 */
export const dealerEnquiries = mysqlTable("dealerEnquiries", {
  id: int("id").autoincrement().primaryKey(),
  carId: int("carId").references(() => cars.id).notNull(),
  senderDealerId: int("senderDealerId").references(() => dealers.id).notNull(),
  receiverDealerId: int("receiverDealerId").references(() => dealers.id).notNull(),
  message: text("message").notNull(),
  offerPrice: decimal("offerPrice", { precision: 10, scale: 2 }),
  status: varchar("status", { length: 32 }).default("pending").notNull(), // pending | replied | closed
  isReadByReceiver: boolean("isReadByReceiver").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type DealerEnquiry = typeof dealerEnquiries.$inferSelect;
export type InsertDealerEnquiry = typeof dealerEnquiries.$inferInsert;

/**
 * Dealer Enquiry Replies - threaded replies to dealer enquiries
 */
export const dealerEnquiryReplies = mysqlTable("dealerEnquiryReplies", {
  id: int("id").autoincrement().primaryKey(),
  enquiryId: int("enquiryId").references(() => dealerEnquiries.id).notNull(),
  senderDealerId: int("senderDealerId").references(() => dealers.id).notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type DealerEnquiryReply = typeof dealerEnquiryReplies.$inferSelect;
export type InsertDealerEnquiryReply = typeof dealerEnquiryReplies.$inferInsert;

/**
 * EV Vehicles - EV Database data synced from Firebase/JSON export
 * Vehicle_ID from ev-database.org is the primary key
 */
export const evVehicles = mysqlTable("evVehicles", {
  id: int("id").primaryKey(),  // Vehicle_ID from EV Database
  make: varchar("make", { length: 100 }),
  model: varchar("model", { length: 100 }),
  version: varchar("version", { length: 200 }),
  availabilityStatus: int("availability_status"),
  availabilityDateFrom: varchar("availability_date_from", { length: 20 }),
  availabilityDateTo: varchar("availability_date_to", { length: 20 }),
  priceFromUk: int("price_from_uk"),
  drivetrainType: varchar("drivetrain_type", { length: 20 }),
  drivetrainPropulsion: varchar("drivetrain_propulsion", { length: 50 }),
  drivetrainPower: int("drivetrain_power"),
  drivetrainPowerHp: int("drivetrain_power_hp"),
  drivetrainTorque: int("drivetrain_torque"),
  performanceAcceleration: decimal("performance_acceleration", { precision: 5, scale: 1 }),
  performanceTopspeed: int("performance_topspeed"),
  rangeWltp: int("range_wltp"),
  rangeReal: int("range_real"),
  rangeRealWHwy: int("range_real_w_hwy"),
  rangeRealWCmb: int("range_real_w_cmb"),
  rangeRealWCty: int("range_real_w_cty"),
  rangeRealBHwy: int("range_real_b_hwy"),
  rangeRealBCmb: int("range_real_b_cmb"),
  rangeRealBCty: int("range_real_b_cty"),
  efficiencyReal: int("efficiency_real"),
  efficiencyRealFuelEqV: int("efficiency_real_fuel_eq_v"),
  fastchargePlug: varchar("fastcharge_plug", { length: 50 }),
  fastchargePowerMax: int("fastcharge_power_max"),
  fastchargePowerAvg: int("fastcharge_power_avg"),
  fastchargeChargeTime: int("fastcharge_charge_time"),
  fastchargeChargeSpeed: int("fastcharge_charge_speed"),
  fastchargeOptional: boolean("fastcharge_optional"),
  fastchargeTable: json("fastcharge_table"),
  batteryCapacityUseable: decimal("battery_capacity_useable", { precision: 6, scale: 1 }),
  batteryCapacityFull: decimal("battery_capacity_full", { precision: 6, scale: 1 }),
  dimsLength: int("dims_length"),
  dimsWidth: int("dims_width"),
  dimsHeight: int("dims_height"),
  dimsWheelbase: int("dims_wheelbase"),
  dimsWeight: int("dims_weight"),
  dimsWeightGvwr: int("dims_weight_gvwr"),
  dimsBootspace: int("dims_bootspace"),
  dimsBootspaceMax: int("dims_bootspace_max"),
  dimsBootspaceFrunk: int("dims_bootspace_frunk"),
  dimsTowHitch: boolean("dims_tow_hitch"),
  dimsTowWeightBraked: int("dims_tow_weight_braked"),
  miscBody: varchar("misc_body", { length: 50 }),
  miscSegment: varchar("misc_segment", { length: 10 }),
  miscSeats: int("misc_seats"),
  bikUkYear: varchar("bik_uk_year", { length: 20 }),
  bikUkRate: int("bik_uk_rate"),
  bikUkAmount: int("bik_uk_amount"),
  evdbDetailUrl: varchar("evdb_detail_url", { length: 500 }),
  images: json("images").$type<string[]>(),
  relatedSuccessorId: int("related_successor_id"),
});
export type EvVehicle = typeof evVehicles.$inferSelect;
