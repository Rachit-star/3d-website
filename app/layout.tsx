import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Descent — Into the Deep",
  description:
    "An immersive first-person 3D underwater dive experience. Scroll to descend from the sunlit ocean surface through a massive fish swarm, past bioluminescent creatures, into the hadal abyss.",
  keywords: ["underwater", "3D", "WebGL", "immersive", "diving", "ocean", "Three.js"],
  openGraph: {
    title: "Descent — Into the Deep",
    description: "Scroll to dive. An immersive underwater 3D experience.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
