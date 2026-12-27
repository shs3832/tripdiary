import type { ReactNode } from "react";
import layout from "./trip-create.module.css";

export function PaperTripHeader({ back, logout, children }: {
  back: ReactNode;
  logout?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={layout.banner}>
      <header className={layout.header}>
        {back}
        {logout}
      </header>
      <div className={layout.heading}>{children}</div>
    </div>
  );
}
