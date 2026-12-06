/**
 * Translates between the strings the API uses and the identifiers the Prisma
 * client uses.
 *
 * Two enums store values that are not legal Prisma identifiers, so their
 * schema entries carry @map and the generated client exposes a different
 * spelling than the database holds:
 *
 *   API / database        Prisma client
 *   "Single-AC"       <-> "Single_AC"
 *   "End of Semester" <-> "End_of_Semester"
 *   "In Progress"     <-> "In_Progress"
 *   "Wi-Fi"           <-> "Wi_Fi"
 *
 * Every other enum (bed status, booking status, meals, days, mess type) is
 * identifier-safe, so its values pass through untouched and need no mapping.
 *
 * Call *ToPrisma on the way in (request bodies, where clauses) and *ToApi on
 * the way out (responses), so the wire format never changes.
 */

const ROOM_TYPE_TO_PRISMA = {
  "Single-AC": "Single_AC",
  "Double-AC": "Double_AC",
  "Single-Non-Ac": "Single_Non_Ac",
  "Double-Non-Ac": "Double_Non_Ac",
};

const LEAVE_TYPE_TO_PRISMA = {
  Casual: "Casual",
  Regular: "Regular",
  "End of Semester": "End_of_Semester",
  Medical: "Medical",
  Others: "Others",
};

const MAINTENANCE_CATEGORY_TO_PRISMA = {
  Electrical: "Electrical",
  Plumbing: "Plumbing",
  Furniture: "Furniture",
  Cleaning: "Cleaning",
  "Wi-Fi": "Wi_Fi",
  Other: "Other",
};

const MAINTENANCE_STATUS_TO_PRISMA = {
  Open: "Open",
  "In Progress": "In_Progress",
  Resolved: "Resolved",
  Cancelled: "Cancelled",
};

function invert(map) {
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k]));
}

const ROOM_TYPE_TO_API = invert(ROOM_TYPE_TO_PRISMA);
const LEAVE_TYPE_TO_API = invert(LEAVE_TYPE_TO_PRISMA);
const MAINTENANCE_STATUS_TO_API = invert(MAINTENANCE_STATUS_TO_PRISMA);
const MAINTENANCE_CATEGORY_TO_API = invert(MAINTENANCE_CATEGORY_TO_PRISMA);

/** "Single-AC" -> "Single_AC". Returns undefined for an unknown value. */
function roomTypeToPrisma(value) {
  if (value === null || value === undefined) return undefined;
  return ROOM_TYPE_TO_PRISMA[value];
}

/** "Single_AC" -> "Single-AC". Passes unknown values through unchanged. */
function roomTypeToApi(value) {
  if (value === null || value === undefined) return value;
  return ROOM_TYPE_TO_API[value] || value;
}

/** "End of Semester" -> "End_of_Semester". undefined for an unknown value. */
function leaveTypeToPrisma(value) {
  if (value === null || value === undefined) return undefined;
  return LEAVE_TYPE_TO_PRISMA[value];
}

/** "End_of_Semester" -> "End of Semester". Unknown values pass through. */
function leaveTypeToApi(value) {
  if (value === null || value === undefined) return value;
  return LEAVE_TYPE_TO_API[value] || value;
}

/** "Wi-Fi" -> "Wi_Fi". undefined for an unknown value. */
function maintenanceCategoryToPrisma(value) {
  if (value === null || value === undefined) return undefined;
  return MAINTENANCE_CATEGORY_TO_PRISMA[value];
}

/** "Wi_Fi" -> "Wi-Fi". Unknown values pass through. */
function maintenanceCategoryToApi(value) {
  if (value === null || value === undefined) return value;
  return MAINTENANCE_CATEGORY_TO_API[value] || value;
}

/** "In Progress" -> "In_Progress". undefined for an unknown value. */
function maintenanceStatusToPrisma(value) {
  if (value === null || value === undefined) return undefined;
  return MAINTENANCE_STATUS_TO_PRISMA[value];
}

/** "In_Progress" -> "In Progress". Unknown values pass through. */
function maintenanceStatusToApi(value) {
  if (value === null || value === undefined) return value;
  return MAINTENANCE_STATUS_TO_API[value] || value;
}

module.exports = {
  roomTypeToPrisma,
  roomTypeToApi,
  leaveTypeToPrisma,
  leaveTypeToApi,
  maintenanceStatusToPrisma,
  maintenanceStatusToApi,
  maintenanceCategoryToPrisma,
  maintenanceCategoryToApi,
};
