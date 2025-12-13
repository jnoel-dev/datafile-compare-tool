import "./globals.css";
import type { ReactNode } from "react";
import Background from "@/components/contexts/backgroundContext/background/Background";
import { BackgroundManager } from "@/components/contexts/backgroundContext/BackgroundManager";
import BaseLayout from "@/components/baseLayout/BaseLayout";
import MuiProviders from "@/components/contexts/muiProvider/MuiProviders";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MuiProviders>
        <BackgroundManager>
          <Background/>
          <BaseLayout>{children}</BaseLayout>
        </BackgroundManager>
        </MuiProviders>
      </body>
    </html>
  );
}
