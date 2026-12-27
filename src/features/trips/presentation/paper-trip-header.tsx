import type { ReactNode } from "react";
import layout from "./paper-trip-layout.module.css";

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

export function PaperTripFormPage({ back, logout, heading, children }: {
  back: ReactNode;
  logout?: ReactNode;
  heading: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className={layout.page}>
      <PaperTripHeader back={back} logout={logout}>{heading}</PaperTripHeader>
      <div className={layout.content}>{children}</div>
    </main>
  );
}
