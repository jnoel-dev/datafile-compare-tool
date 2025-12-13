"use client";

import { Box, Button, Stack, Typography } from "@mui/material";

export default function Homepage() {
  function openInNewTab(url: string): void {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "text.primary",
      }}
    >
      <Stack spacing={4} alignItems="center">
        <Box textAlign="center">
          <Typography variant="h4" fontWeight={600}>
            Tools
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Internal utilities and experiments
          </Typography>
        </Box>

        <Stack spacing={2} width={260}>
          <Button
            variant="contained"
            size="large"
            onClick={() => openInNewTab("/datafile-compare")}
            fullWidth
          >
            Datafile Compare
          </Button>

          <Button
            variant="outlined"
            size="large"
            onClick={() => openInNewTab("https://build.jonnoel.dev")}
            fullWidth
          >
            Site Builder
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
