import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { Navigation, Player } from "@/components/shell";
export const metadata = {
  title: "OpenMusic",
  description: "Create, arrange and organize songs.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <Navigation />
        <main>{children}</main>
        <Player />
      </body>
    </html>
  );
}
