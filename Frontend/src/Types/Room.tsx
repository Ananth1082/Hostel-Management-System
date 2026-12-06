interface Room {
  id: number;
  block: string;
  type: "Single-AC" | "Double-AC" | "Single-Non-Ac" | "Double-Non-Ac";
  capacity: number;
  inmates: Inmate[];
  // Computed by the backend from room_users.
  occupiedCount?: number;
  availableBeds?: number;
  status?: "Available" | "Partially occupied" | "Occupied";
}

interface Inmate {
  id: string;
  username: string;
  email?: string;
}

export type { Room };
