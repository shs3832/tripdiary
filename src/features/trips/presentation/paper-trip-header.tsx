import type { ReactNode } from "react";
import layout from "./paper-trip-layout.module.css";

export function PaperTripHeader({ back, logout, plainOnMobile, children }: {
  back: ReactNode;
  logout?: ReactNode;
  plainOnMobile?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={plainOnMobile ? `${layout.banner} ${layout.plainBanner}` : layout.banner}>
      <header className={layout.header}>
        {back}
        {logout}
      </header>
      <div className={layout.heading}>{children}</div>
    </div>
  );
}

export function PaperTripFormPage({ back, logout, heading, plainOnMobile, children }: {
  back: ReactNode;
  logout?: ReactNode;
  heading: ReactNode;
  plainOnMobile?: boolean;
  children: ReactNode;
}) {
  return (
    <main className={layout.page}>
      <PaperTripHeader back={back} logout={logout} plainOnMobile={plainOnMobile}>{heading}</PaperTripHeader>
      <div className={layout.content}>{children}</div>
    </main>
  );
}
