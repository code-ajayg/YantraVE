export const metadata = {
  title: "ItyantraVE Portal | ITYantra",
  description: "Download ItyantraVE ISOs and view available versions",
};

import { PortalUI } from "./PortalUI";

export default function PortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <PortalUI>{children}</PortalUI>
      </body>
    </html>
  );
}
