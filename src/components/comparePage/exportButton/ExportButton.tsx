"use client";

import { Button } from "@mui/material";

type ContentType =
  | "SWT"
  | "SmartTipSet"
  | "SmartTip"
  | "Launcher"
  | "ShoutOut"
  | "Shuttle"
  | "Survey"
  | "OnboardingTask"
  | "Resource";

type NormalizedItem = {
  contentType: ContentType;
  contentId: number;
  contentName: string | null;
};

type ExportButtonProps = {
  items: NormalizedItem[];
  fileName: string;
  buttonText: string;
};

function createCsvText(items: NormalizedItem[]): string {
  const headerRow = ["Type", "ID", "Name"];

  const dataRows = items.map((item) => [
    item.contentType,
    String(item.contentId),
    item.contentName ?? "",
  ]);

  const csvLines = [headerRow, ...dataRows].map((row) =>
    row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","),
  );

  return csvLines.join("\n");
}

function downloadTextFile(text: string, fileName: string): void {
  const csvBlob = new Blob([text], { type: "text/csv;charset=utf-8;" });
  const objectUrl = URL.createObjectURL(csvBlob);

  const downloadLink = document.createElement("a");
  downloadLink.href = objectUrl;
  downloadLink.download = fileName;
  downloadLink.click();

  URL.revokeObjectURL(objectUrl);
}

export default function ExportButton({
  items,
  fileName,
  buttonText,
}: ExportButtonProps) {
  const isDisabled = items.length === 0;

  function handleExportClick(): void {
    if (items.length === 0) {
      return;
    }

    const csvText = createCsvText(items);
    downloadTextFile(csvText, fileName);
  }

  return (
    <Button variant="outlined" disabled={isDisabled} onClick={handleExportClick}>
      {buttonText}
    </Button>
  );
}
