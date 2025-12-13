"use client";

import { useState, useRef, useMemo, ChangeEvent } from "react";
import ExportButton from "./exportButton/ExportButton";
import {
  Box,
  Button,
  Stack,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from "@mui/material";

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
  isEnabled: boolean | null;
  isSegmentationEnabled: boolean | null;
};

type ComparableFieldName =
  | "contentName"
  | "isEnabled"
  | "isSegmentationEnabled";

type FieldDifference = {
  fieldName: ComparableFieldName;
  valueInFileA: string | boolean | null;
  valueInFileB: string | boolean | null;
};

type ItemDifference = {
  contentKey: string;
  contentType: ContentType;
  contentId: number;
  nameInFileA: string | null;
  nameInFileB: string | null;
  fieldDifferences: FieldDifference[];
};


function parseBooleanFromUnknown(value: unknown): boolean | null {
  if (value === true || value === "true" || value === "True") {
    return true;
  }
  if (value === false || value === "false" || value === "False") {
    return false;
  }
  return null;
}

function ensureArray(value: unknown): any[] {
  if (Array.isArray(value)) {
    return value;
  }
  return [];
}

function parseDataFileText(fileText: string): any {
  const trimmedText = fileText.trim();

  // JSON datafile support
  if (trimmedText.startsWith("{") || trimmedText.startsWith("[")) {
    return JSON.parse(trimmedText);
  }

  // JS datafile: try to capture the object passed into _makeTutorial.appendDataPackage
  let capturedDataPackage: any = null;

  try {
    const fakeWindow: any = {};

    const fakeMakeTutorial = {
      appendDataPackage(dataPackage: any) {
        capturedDataPackage = dataPackage;
      },
      lib_error() {
        // ignore
      },
      dataFileLoaded() {
        // ignore
      },
    };

    const wrappedSource = "var wmContext = {}; " + fileText;

    const executeDatafile = new Function(
      "window",
      "_makeTutorial",
      wrappedSource,
    );

    executeDatafile(fakeWindow, fakeMakeTutorial);
  } catch {
    // ignore and fall through to P-based parsing
  }

  if (capturedDataPackage) {
    return capturedDataPackage;
  }


  throw new Error("Unsupported datafile format");
}

function normalizeBusinessSolutionsSection(rawData: any): NormalizedItem[] {
  const normalizedItems: NormalizedItem[] = [];
  const businessSolutions = ensureArray(rawData?.BusinessSolutions);

  businessSolutions.forEach((businessSolutionEntry: any) => {
    const businessSolutionId = businessSolutionEntry?.Id;
    if (typeof businessSolutionId !== "number") {
      return;
    }

    const businessSolutionName =
      typeof businessSolutionEntry?.Name === "string"
        ? businessSolutionEntry.Name
        : null;

    const segmentationEnabled = parseBooleanFromUnknown(
      businessSolutionEntry?.Settings?.segmentationEnabled,
    );

    const isSmartWalkThru = businessSolutionEntry?.FlowId != null;

    const businessSolutionItem: NormalizedItem = {
      contentType: isSmartWalkThru ? "SWT" : "SmartTipSet",
      contentId: businessSolutionId,
      contentName: businessSolutionName,
      isEnabled: null,
      isSegmentationEnabled: segmentationEnabled,
    };

    normalizedItems.push(businessSolutionItem);

    const smartTipArray = ensureArray(businessSolutionEntry?.SmartTips);
    smartTipArray.forEach((smartTipEntry: any) => {
      const smartTipId = smartTipEntry?.Id;
      if (typeof smartTipId !== "number") {
        return;
      }

      const smartTipName =
        typeof smartTipEntry?.Name === "string" ? smartTipEntry.Name : null;

      const smartTipEnabled =
        typeof smartTipEntry?.IsEnabled === "boolean"
          ? smartTipEntry.IsEnabled
          : parseBooleanFromUnknown(smartTipEntry?.IsEnabled);

      const smartTipSegmentation = parseBooleanFromUnknown(
        smartTipEntry?.Settings?.segmentationEnabled,
      );

      const smartTipItem: NormalizedItem = {
        contentType: "SmartTip",
        contentId: smartTipId,
        contentName: smartTipName,
        isEnabled: smartTipEnabled,
        isSegmentationEnabled: smartTipSegmentation,
      };

      normalizedItems.push(smartTipItem);
    });
  });

  return normalizedItems;
}

function normalizeSimpleCollection(
  rawCollection: any,
  contentType: ContentType,
): NormalizedItem[] {
  const normalizedItems: NormalizedItem[] = [];
  const entryList = ensureArray(rawCollection);

  entryList.forEach((entry: any) => {
    const entryId = entry?.Id;
    if (typeof entryId !== "number") {
      return;
    }

    const entryName =
      typeof entry?.Name === "string" ? entry.Name : null;

    const entryEnabled =
      typeof entry?.IsEnabled === "boolean"
        ? entry.IsEnabled
        : parseBooleanFromUnknown(entry?.IsEnabled);

    const entrySegmentation = parseBooleanFromUnknown(
      entry?.Settings?.segmentationEnabled,
    );

    const normalizedItem: NormalizedItem = {
      contentType,
      contentId: entryId,
      contentName: entryName,
      isEnabled: entryEnabled,
      isSegmentationEnabled: entrySegmentation,
    };

    normalizedItems.push(normalizedItem);
  });

  return normalizedItems;
}

function normalizeFullDataFile(rawData: any): NormalizedItem[] {
  const allNormalizedItems: NormalizedItem[] = [];

  allNormalizedItems.push(...normalizeBusinessSolutionsSection(rawData));
  allNormalizedItems.push(
    ...normalizeSimpleCollection(rawData?.Launchers, "Launcher"),
  );
  allNormalizedItems.push(
    ...normalizeSimpleCollection(rawData?.ShoutOuts, "ShoutOut"),
  );
  allNormalizedItems.push(
    ...normalizeSimpleCollection(rawData?.Shuttles, "Shuttle"),
  );
  allNormalizedItems.push(
    ...normalizeSimpleCollection(rawData?.Surveys, "Survey"),
  );
  allNormalizedItems.push(
    ...normalizeSimpleCollection(rawData?.Tasks, "OnboardingTask"),
  );
  allNormalizedItems.push(
    ...normalizeSimpleCollection(rawData?.Contents, "Resource"),
  );

  return allNormalizedItems;
}

function buildItemMapFromList(
  itemList: NormalizedItem[],
): Map<string, NormalizedItem> {
  const itemMap = new Map<string, NormalizedItem>();

  itemList.forEach((normalizedItem) => {
    const contentKey = `${normalizedItem.contentType}:${normalizedItem.contentId}`;
    itemMap.set(contentKey, normalizedItem);
  });

  return itemMap;
}

function computePresenceAndPropertyDiffs(
  itemsFromFileA: NormalizedItem[],
  itemsFromFileB: NormalizedItem[],
): {
  uniqueToFileA: NormalizedItem[];
  uniqueToFileB: NormalizedItem[];
  commonItems: { itemFromFileA: NormalizedItem; itemFromFileB: NormalizedItem }[];
  propertyDifferences: ItemDifference[];
} {
  const mapForFileA = buildItemMapFromList(itemsFromFileA);
  const mapForFileB = buildItemMapFromList(itemsFromFileB);

  const keySetForFileA = new Set(mapForFileA.keys());
  const keySetForFileB = new Set(mapForFileB.keys());

  const uniqueToFileAKeys: string[] = [];
  const uniqueToFileBKeys: string[] = [];
  const commonItemPairs: {
    itemFromFileA: NormalizedItem;
    itemFromFileB: NormalizedItem;
  }[] = [];

  keySetForFileA.forEach((contentKey) => {
    if (!keySetForFileB.has(contentKey)) {
      uniqueToFileAKeys.push(contentKey);
    } else {
      const itemFromFileA = mapForFileA.get(contentKey)!;
      const itemFromFileB = mapForFileB.get(contentKey)!;
      commonItemPairs.push({ itemFromFileA, itemFromFileB });
    }
  });

  keySetForFileB.forEach((contentKey) => {
    if (!keySetForFileA.has(contentKey)) {
      uniqueToFileBKeys.push(contentKey);
    }
  });

  const uniqueToFileA = uniqueToFileAKeys
    .map((contentKey) => mapForFileA.get(contentKey)!)
    .sort((firstItem, secondItem) => {
      if (firstItem.contentType === secondItem.contentType) {
        return firstItem.contentId - secondItem.contentId;
      }
      return firstItem.contentType.localeCompare(secondItem.contentType);
    });

  const uniqueToFileB = uniqueToFileBKeys
    .map((contentKey) => mapForFileB.get(contentKey)!)
    .sort((firstItem, secondItem) => {
      if (firstItem.contentType === secondItem.contentType) {
        return firstItem.contentId - secondItem.contentId;
      }
      return firstItem.contentType.localeCompare(secondItem.contentType);
    });

  const commonItems = commonItemPairs.sort((firstPair, secondPair) => {
    if (firstPair.itemFromFileA.contentType === secondPair.itemFromFileA.contentType) {
      return (
        firstPair.itemFromFileA.contentId -
        secondPair.itemFromFileA.contentId
      );
    }
    return firstPair.itemFromFileA.contentType.localeCompare(
      secondPair.itemFromFileA.contentType,
    );
  });

  const propertyDifferences: ItemDifference[] = [];

  commonItems.forEach(({ itemFromFileA, itemFromFileB }) => {
    const fieldDifferences: FieldDifference[] = [];

    if (itemFromFileA.contentName !== itemFromFileB.contentName) {
      fieldDifferences.push({
        fieldName: "contentName",
        valueInFileA: itemFromFileA.contentName,
        valueInFileB: itemFromFileB.contentName,
      });
    }

    if (itemFromFileA.isEnabled !== itemFromFileB.isEnabled) {
      fieldDifferences.push({
        fieldName: "isEnabled",
        valueInFileA: itemFromFileA.isEnabled,
        valueInFileB: itemFromFileB.isEnabled,
      });
    }

    if (
      itemFromFileA.isSegmentationEnabled !==
      itemFromFileB.isSegmentationEnabled
    ) {
      fieldDifferences.push({
        fieldName: "isSegmentationEnabled",
        valueInFileA: itemFromFileA.isSegmentationEnabled,
        valueInFileB: itemFromFileB.isSegmentationEnabled,
      });
    }

    if (fieldDifferences.length > 0) {
      const contentKey = `${itemFromFileA.contentType}:${itemFromFileA.contentId}`;
      propertyDifferences.push({
        contentKey,
        contentType: itemFromFileA.contentType,
        contentId: itemFromFileA.contentId,
        nameInFileA: itemFromFileA.contentName,
        nameInFileB: itemFromFileB.contentName,
        fieldDifferences,
      });
    }
  });

  return {
    uniqueToFileA,
    uniqueToFileB,
    commonItems,
    propertyDifferences,
  };
}

export default function ComparePage() {
  const [normalizedItemsForFileA, setNormalizedItemsForFileA] = useState<
    NormalizedItem[] | null
  >(null);
  const [normalizedItemsForFileB, setNormalizedItemsForFileB] = useState<
    NormalizedItem[] | null
  >(null);

  const [fileNameForFileA, setFileNameForFileA] = useState<string | null>(null);
  const [fileNameForFileB, setFileNameForFileB] = useState<string | null>(null);

  const [errorMessageForFileA, setErrorMessageForFileA] = useState<
    string | null
  >(null);
  const [errorMessageForFileB, setErrorMessageForFileB] = useState<
    string | null
  >(null);

  const fileInputRefForFileA = useRef<HTMLInputElement | null>(null);
  const fileInputRefForFileB = useRef<HTMLInputElement | null>(null);




  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
    fileSide: "left" | "right",
  ) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    const selectedFile = fileList[0];
    const fileReader = new FileReader();

    fileReader.onload = () => {
      try {
        const fileText =
          typeof fileReader.result === "string" ? fileReader.result : "";
        const rawData = parseDataFileText(fileText);
        const normalizedItems = normalizeFullDataFile(rawData);

        if (fileSide === "left") {
          setNormalizedItemsForFileA(normalizedItems);
          setFileNameForFileA(selectedFile.name);
          setErrorMessageForFileA(null);
        } else {
          setNormalizedItemsForFileB(normalizedItems);
          setFileNameForFileB(selectedFile.name);
          setErrorMessageForFileB(null);
        }
      } catch {
        if (fileSide === "left") {
          setNormalizedItemsForFileA(null);
          setFileNameForFileA(selectedFile.name);
          setErrorMessageForFileA("Failed to parse Datafile A");
        } else {
          setNormalizedItemsForFileB(null);
          setFileNameForFileB(selectedFile.name);
          setErrorMessageForFileB("Failed to parse Datafile B");
        }
      }
    };

    fileReader.readAsText(selectedFile);
  }

  const comparisonResult = useMemo(() => {
    if (!normalizedItemsForFileA || !normalizedItemsForFileB) {
      return null;
    }
    return computePresenceAndPropertyDiffs(
      normalizedItemsForFileA,
      normalizedItemsForFileB,
    );
  }, [normalizedItemsForFileA, normalizedItemsForFileB]);

return (
    <Box sx={{ minHeight: "100vh", bgcolor: "transparent", color: "text.primary" }}>
      <Box sx={{ maxWidth: 1400, margin: "0 auto", padding: 3 }}>
        <Stack spacing={3}>
          <Box
            display="flex"
            flexDirection="row"
            alignItems="center"
            justifyContent="space-between"
            gap={2}
            sx={{ flexWrap: "wrap" }}
          >
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(260px, 1fr))" },
              gap: 2,
            }}
          >
            <Box
              sx={{
                border: 1,
                borderColor: "divider",
                borderRadius: 2,
                padding: 2,
                bgcolor: "transparent",
                backdropFilter: "blur(10px)",
                backgroundColor: "rgba(0,0,0,0.25)",
              }}
            >
              <Stack spacing={1.25}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Datafile A
                </Typography>

                <Box display="flex" alignItems="center" gap={1.25} sx={{ flexWrap: "wrap" }}>
                  <Button
                    variant="contained"
                    onClick={() => fileInputRefForFileA.current?.click()}
                  >
                    Load
                  </Button>

                  <Box sx={{ minWidth: 0, flex: "1 1 220px" }}>
                    <Typography variant="body2" noWrap>
                      {fileNameForFileA ? fileNameForFileA : "No file loaded"}
                    </Typography>
                    {errorMessageForFileA && (
                      <Typography variant="caption" color="error" noWrap>
                        {errorMessageForFileA}
                      </Typography>
                    )}
                  </Box>
                </Box>

                <input
                  ref={fileInputRefForFileA}
                  type="file"
                  accept=".js,.json"
                  style={{ display: "none" }}
                  onChange={(event) => handleFileChange(event, "left")}
                />
              </Stack>
            </Box>

            <Box
              sx={{
                border: 1,
                borderColor: "divider",
                borderRadius: 2,
                padding: 2,
                bgcolor: "transparent",
                backdropFilter: "blur(10px)",
                backgroundColor: "rgba(0,0,0,0.25)",
              }}
            >
              <Stack spacing={1.25}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Datafile B
                </Typography>

                <Box display="flex" alignItems="center" gap={1.25} sx={{ flexWrap: "wrap" }}>
                  <Button
                    variant="contained"
                    onClick={() => fileInputRefForFileB.current?.click()}
                  >
                    Load
                  </Button>

                  <Box sx={{ minWidth: 0, flex: "1 1 220px" }}>
                    <Typography variant="body2" noWrap>
                      {fileNameForFileB ? fileNameForFileB : "No file loaded"}
                    </Typography>
                    {errorMessageForFileB && (
                      <Typography variant="caption" color="error" noWrap>
                        {errorMessageForFileB}
                      </Typography>
                    )}
                  </Box>
                </Box>

                <input
                  ref={fileInputRefForFileB}
                  type="file"
                  accept=".js,.json"
                  style={{ display: "none" }}
                  onChange={(event) => handleFileChange(event, "right")}
                />
              </Stack>
            </Box>
          </Box>

          {comparisonResult && (
            <Stack spacing={3}>
              <Box
                sx={{
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                  overflow: "hidden",
                  bgcolor: "transparent",
                  backdropFilter: "blur(10px)",
                  backgroundColor: "rgba(0,0,0,0.25)",
                }}
              >
                <Box
                  sx={{
                    paddingX: 2,
                    paddingY: 1.5,
                    borderBottom: 1,
                    borderColor: "divider",
                  }}
                >
                  <Typography variant="subtitle1" fontWeight={600}>
                    Deployable differences (by type + ID)
                  </Typography>
                </Box>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" },
                    gap: 0,
                  }}
                >
                  <Box sx={{ minWidth: 0, borderRight: { lg: 1 }, borderColor: "divider" }}>
                    <Box
                      sx={{
                        paddingX: 2,
                        paddingY: 1.25,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 2,
                      }}
                    >
                      <Typography variant="body2" fontWeight={600}>
                        Unique to Datafile A
                      </Typography>
                      <ExportButton
                        items={comparisonResult.uniqueToFileA}
                        fileName="unique-to-file-a.csv"
                        buttonText="Export"
                      />
                    </Box>

                    <Box sx={{ width: "100%", overflowX: "auto" }}>
                      <Table size="small" sx={{ minWidth: 520 }}>
                        <TableHead>
                          <TableRow>
                            <TableCell>Type</TableCell>
                            <TableCell>ID</TableCell>
                            <TableCell>Name</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {comparisonResult.uniqueToFileA.map((normalizedItem) => (
                            <TableRow
                              key={`${normalizedItem.contentType}:${normalizedItem.contentId}`}
                            >
                              <TableCell>{normalizedItem.contentType}</TableCell>
                              <TableCell>{normalizedItem.contentId}</TableCell>
                              <TableCell>{normalizedItem.contentName ?? ""}</TableCell>
                            </TableRow>
                          ))}
                          {comparisonResult.uniqueToFileA.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={3}>None</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  <Box sx={{ minWidth: 0, borderRight: { lg: 1 }, borderColor: "divider" }}>
                    <Box
                      sx={{
                        paddingX: 2,
                        paddingY: 1.25,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 2,
                      }}
                    >
                      <Typography variant="body2" fontWeight={600}>
                        Unique to Datafile B
                      </Typography>
                      <ExportButton
                        items={comparisonResult.uniqueToFileB}
                        fileName="unique-to-file-b.csv"
                        buttonText="Export"
                      />
                    </Box>

                    <Box sx={{ width: "100%", overflowX: "auto" }}>
                      <Table size="small" sx={{ minWidth: 520 }}>
                        <TableHead>
                          <TableRow>
                            <TableCell>Type</TableCell>
                            <TableCell>ID</TableCell>
                            <TableCell>Name</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {comparisonResult.uniqueToFileB.map((normalizedItem) => (
                            <TableRow
                              key={`${normalizedItem.contentType}:${normalizedItem.contentId}`}
                            >
                              <TableCell>{normalizedItem.contentType}</TableCell>
                              <TableCell>{normalizedItem.contentId}</TableCell>
                              <TableCell>{normalizedItem.contentName ?? ""}</TableCell>
                            </TableRow>
                          ))}
                          {comparisonResult.uniqueToFileB.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={3}>None</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  <Box sx={{ minWidth: 0 }}>
                    <Box
                      sx={{
                        paddingX: 2,
                        paddingY: 1.25,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 2,
                      }}
                    >
                      <Typography variant="body2" fontWeight={600}>
                        Common to Datafile A and Datafile B
                      </Typography>
                      <ExportButton
                        items={comparisonResult.commonItems.map(
                          ({ itemFromFileA }) => itemFromFileA,
                        )}
                        fileName="common-items.csv"
                        buttonText="Export"
                      />
                    </Box>

                    <Box sx={{ width: "100%", overflowX: "auto" }}>
                      <Table size="small" sx={{ minWidth: 720 }}>
                        <TableHead>
                          <TableRow>
                            <TableCell>Type</TableCell>
                            <TableCell>ID</TableCell>
                            <TableCell>Name (Datafile A)</TableCell>
                            <TableCell>Name (Datafile B)</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {comparisonResult.commonItems.map(
                            ({ itemFromFileA, itemFromFileB }) => (
                              <TableRow
                                key={`${itemFromFileA.contentType}:${itemFromFileA.contentId}`}
                              >
                                <TableCell>{itemFromFileA.contentType}</TableCell>
                                <TableCell>{itemFromFileA.contentId}</TableCell>
                                <TableCell>{itemFromFileA.contentName ?? ""}</TableCell>
                                <TableCell>{itemFromFileB.contentName ?? ""}</TableCell>
                              </TableRow>
                            ),
                          )}
                          {comparisonResult.commonItems.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={4}>None</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>
                </Box>
              </Box>

              <Box
                sx={{
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                  overflow: "hidden",
                  bgcolor: "transparent",
                  backdropFilter: "blur(10px)",
                  backgroundColor: "rgba(0,0,0,0.25)",
                }}
              >
                <Box
                  sx={{
                    paddingX: 2,
                    paddingY: 1.5,
                    borderBottom: 1,
                    borderColor: "divider",
                  }}
                >
                  <Typography variant="subtitle1" fontWeight={600}>
                    Deployable property differences for common items
                  </Typography>
                </Box>

                <Box sx={{ padding: 2 }}>
                  {comparisonResult.propertyDifferences.length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      No deployable property differences.
                    </Typography>
                  )}

                  {comparisonResult.propertyDifferences.length > 0 && (
                    <Stack spacing={2}>
                      {comparisonResult.propertyDifferences.map((difference) => (
                        <Box
                          key={difference.contentKey}
                          sx={{
                            border: 1,
                            borderColor: "divider",
                            borderRadius: 2,
                            overflow: "hidden",
                          }}
                        >
                          <Box
                            sx={{
                              paddingX: 2,
                              paddingY: 1.25,
                              borderBottom: 1,
                              borderColor: "divider",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 2,
                            }}
                          >
                            <Typography variant="body2" fontWeight={600}>
                              {difference.contentType} {difference.contentId}
                            </Typography>
                          </Box>

                          <Box sx={{ width: "100%", overflowX: "auto" }}>
                            <Table size="small" sx={{ minWidth: 720 }}>
                              <TableHead>
                                <TableRow>
                                  <TableCell>Property</TableCell>
                                  <TableCell>Datafile A</TableCell>
                                  <TableCell>Datafile B</TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {difference.fieldDifferences.map((fieldDifference) => (
                                  <TableRow key={fieldDifference.fieldName}>
                                    <TableCell>{fieldDifference.fieldName}</TableCell>
                                    <TableCell>
                                      {fieldDifference.fieldName === "contentName"
                                        ? difference.nameInFileA ?? ""
                                        : String(fieldDifference.valueInFileA)}
                                    </TableCell>
                                    <TableCell>
                                      {fieldDifference.fieldName === "contentName"
                                        ? difference.nameInFileB ?? ""
                                        : String(fieldDifference.valueInFileB)}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </Box>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Box>
              </Box>
            </Stack>
          )}
        </Stack>
      </Box>
    </Box>
 
);




}
