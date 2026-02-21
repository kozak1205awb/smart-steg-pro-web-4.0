import type { ReactNode } from "react";
import type { Role } from "../types/roles";

export function hasRole(userRole: Role, allow: Role[]) {
  if (userRole === "ADMIN") return true;
  return allow.includes(userRole);
}

export default function RequireRole(props: {
  role: Role;
  allow: Role[];
  children: ReactNode;
}) {
  if (hasRole(props.role, props.allow)) return <>{props.children}</>;

  return (
    <div style={{ padding: 16 }}>
      <b>❌ Нет доступа / Kein Zugriff</b>
    </div>
  );
}