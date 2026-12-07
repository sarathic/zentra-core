import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "ZENTRA Studio — Control Plane",
  description: "Enterprise control plane for ZENTRA applications, tool governance, playground, and audit logs",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
