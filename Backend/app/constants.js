/**
 * Shared value lists.
 *
 * These used to hang off the Sequelize `db` object (db.ROLES, db.MEALS, ...).
 * The enums themselves now live in prisma/schema.prisma; these arrays are the
 * API-facing spellings, used for request validation and for iterating.
 */

const ROLES = ["user", "admin", "mess-admin", "clean-admin"];
const MEALS = ["Breakfast", "Lunch", "Tea", "Dinner"];
const LEAVE_TYPES = [
  "Casual",
  "Regular",
  "End of Semester",
  "Medical",
  "Others",
];
const ROOM_TYPES = [
  "Single-Non-Ac",
  "Double-Non-Ac",
  "Single-AC",
  "Double-AC",
];
const BED_STATUSES = ["Available", "Reserved", "Occupied"];
const BOOKING_STATUSES = ["Pending", "Approved", "Rejected", "Cancelled"];
const MESS_TYPES = ["North", "South"];
const MAINTENANCE_CATEGORIES = [
  "Electrical",
  "Plumbing",
  "Furniture",
  "Cleaning",
  "Internet",
  "Other",
];
const MAINTENANCE_STATUSES = ["Open", "In Progress", "Resolved", "Cancelled"];
const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

module.exports = {
  ROLES,
  MEALS,
  LEAVE_TYPES,
  ROOM_TYPES,
  BED_STATUSES,
  BOOKING_STATUSES,
  MESS_TYPES,
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_STATUSES,
  DAYS,
};
