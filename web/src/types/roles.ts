export type Role = "ADMIN" | "VERSORGER" | "PLANNER" | "VIEW";

export const ROLE_LABEL: Record<Role, { ru: string; de: string }> = {
  ADMIN: { ru: "Админ", de: "Admin" },
  VERSORGER: { ru: "Кладовщик", de: "Versorger" },
  PLANNER: { ru: "Планировщик", de: "Planer" },
  VIEW: { ru: "Осмотр", de: "Nur Ansicht" },
};

export type UserProfile = {
  uid: string;
  email: string;
  role: Role;
  displayName?: string;

  // настройки склада
  pickRows?: number[]; // по умолчанию [1,2,3,4]
  rowsDirection?: "38to1" | "1to38"; // у тебя: 38to1
  createdAt?: any;
  updatedAt?: any;
};