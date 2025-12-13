"use client";

import type { ReactNode } from "react";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { createTheme } from "@mui/material/styles";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";


const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#eeeeee" },
    secondary: { main: "#bdbdbd" },
    background: { default: "#212121", paper: "#424242" },
    text: { primary: "#fafafa", secondary: "#eeeeee", disabled: "#757575" },
  },
});

export default function MuiProviders({ children }: { children: ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ key: "mui" }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
