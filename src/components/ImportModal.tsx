"use client";

import React, { useState, useRef, ChangeEvent, DragEvent } from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  Download,
  AlertCircle,
  CheckCircle2,
  Loader2,
  X,
  FileText
} from "lucide-react";
import { toast } from "react-hot-toast";

export interface ImportModalProps {
  open: boolean;
  title: string;
  entityName: string;
  description?: string;
  expectedColumns: string[];
  sampleTemplateData?: Array<Record<string, string | number>>;
  onClose: () => void;
  onImport: (rows: any[]) => Promise<{ success?: boolean; count?: number; error?: string }>;
  onSuccess?: () => void;
}

export default function ImportModal({
  open,
  title,
  entityName,
  description,
  expectedColumns,
  sampleTemplateData,
  onClose,
  onImport,
  onSuccess,
}: ImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const resetState = () => {
    setFile(null);
    setParsedRows([]);
    setDetectedHeaders([]);
    setParseError(null);
    setIsParsing(false);
    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const parseFile = async (uploadedFile: File) => {
    setFile(uploadedFile);
    setIsParsing(true);
    setParseError(null);

    try {
      const buffer = await uploadedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error("No sheet found in uploaded file.");
      }
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows: any[][] = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: "",
        raw: false,
        dateNF: "yyyy-mm-dd",
      });

      if (!rawRows || rawRows.length === 0) {
        throw new Error("The uploaded file contains no data.");
      }

      // Detect header row: Skip metadata like 'Selected Filters', 'Report Type', etc.
      let headerIdx = -1;
      const minRequiredMatches = Math.min(expectedColumns.length, 2);
      for (let i = 0; i < Math.min(rawRows.length, 30); i++) {
        const rowStrings = rawRows[i].map((cell: any) =>
          String(cell || "").toLowerCase().trim()
        );
        const nonEmpties = rowStrings.filter((c) => c !== "");
        if (nonEmpties.length < minRequiredMatches) continue;

        // Count how many expected columns exist in this row
        const matchCount = expectedColumns.filter((expected) => {
          const expLow = expected.toLowerCase().trim();
          return rowStrings.some((cell) => cell === expLow || (expLow.length > 3 && cell.includes(expLow)));
        }).length;

        if (matchCount >= minRequiredMatches) {
          headerIdx = i;
          break;
        }
      }

      // Fallback: first row with at least 2 non-empty cells not starting with metadata
      if (headerIdx === -1) {
        for (let i = 0; i < rawRows.length; i++) {
          const nonEmpties = rawRows[i].filter((c: any) => String(c).trim() !== "");
          const first = String(rawRows[i][0] || "").toLowerCase();
          if (
            nonEmpties.length >= 2 &&
            !first.startsWith("selected") &&
            !first.startsWith("report") &&
            !first.startsWith("all ")
          ) {
            headerIdx = i;
            break;
          }
        }
      }

      if (headerIdx === -1) {
        throw new Error("Could not detect valid table headers in the file.");
      }

      const headers = rawRows[headerIdx].map((h: any) => String(h || "").trim());
      const validHeaders = headers.filter(Boolean);

      if (validHeaders.length === 0) {
        throw new Error("No non-empty headers found in detected header row.");
      }

      const rowsData: any[] = [];
      for (let i = headerIdx + 1; i < rawRows.length; i++) {
        const row = rawRows[i];
        if (!row || row.length === 0) continue;

        // Check if row is metadata or pagination like 'Page 1 of 1'
        const rowText = row.map((c: any) => String(c || "").trim()).join(" ");
        if (!rowText || rowText.toLowerCase().includes("page 1 of") || rowText.toLowerCase().startsWith("total")) {
          continue;
        }

        const obj: Record<string, any> = {};
        let hasAnyData = false;

        headers.forEach((header, colIdx) => {
          if (header) {
            const val = row[colIdx];
            obj[header] = val !== undefined ? val : "";
            if (String(val || "").trim() !== "") {
              hasAnyData = true;
            }
          }
        });

        if (hasAnyData) {
          rowsData.push(obj);
        }
      }

      if (rowsData.length === 0) {
        throw new Error("Found headers, but no valid data rows were detected in the file.");
      }

      setDetectedHeaders(validHeaders);
      setParsedRows(rowsData);
    } catch (err: any) {
      setParseError(err.message || "Failed to parse file.");
      setParsedRows([]);
      setDetectedHeaders([]);
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      parseFile(selected);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      parseFile(droppedFile);
    }
  };

  const handleDownloadTemplate = () => {
    try {
      const data = sampleTemplateData || [
        expectedColumns.reduce((acc, col) => ({ ...acc, [col]: "" }), {})
      ];
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, entityName);
      XLSX.writeFile(workbook, `${entityName.toLowerCase()}_import_template.xlsx`);
      toast.success("Sample template downloaded");
    } catch (err: any) {
      toast.error("Failed to generate template: " + err.message);
    }
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    setIsImporting(true);

    try {
      const result = await onImport(parsedRows);
      if (result.error) {
        throw new Error(result.error);
      }
      toast.success(
        `Successfully imported ${result.count !== undefined ? result.count : parsedRows.length} ${entityName.toLowerCase()}!`
      );
      if (onSuccess) onSuccess();
      handleClose();
    } catch (err: any) {
      toast.error(err.message || "Import failed. Please check the file data.");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-3xl rounded-2xl bg-card text-foreground shadow-2xl border border-border max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in-50 zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="text-xs text-muted">
                {description || `Import ${entityName} from CSV or Excel (.xlsx, .xls) files.`}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-muted/50 hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* File Upload Zone */}
          {!file && (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                isDragging
                  ? "border-emerald-500 bg-emerald-500/5 scale-[0.99]"
                  : "border-border hover:border-emerald-500/50 hover:bg-muted/20"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 mb-3">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                Click to browse or drag & drop file here
              </p>
              <p className="text-xs text-muted mt-1">
                Supports CSV, XLSX, and XLS formats (including direct Timelive exports)
              </p>
            </div>
          )}

          {/* Uploaded File Bar */}
          {file && (
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-muted/20">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-5 w-5 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  <p className="text-xs text-muted">
                    {(file.size / 1024).toFixed(1)} KB &bull; {parsedRows.length} rows detected
                  </p>
                </div>
              </div>
              <button
                onClick={resetState}
                className="text-xs font-medium text-red-500 hover:text-red-400 px-2 py-1 rounded-lg hover:bg-red-500/10 transition-colors"
              >
                Change File
              </button>
            </div>
          )}

          {/* Expected Columns Guideline */}
          <div className="p-3.5 rounded-xl border border-border/60 bg-muted/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">Expected / Supported Columns:</span>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-500 hover:text-emerald-400 hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample Template
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {expectedColumns.map((col) => (
                <span
                  key={col}
                  className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                >
                  {col}
                </span>
              ))}
            </div>
          </div>

          {/* Parsing Spinner */}
          {isParsing && (
            <div className="flex items-center justify-center py-8 gap-2 text-sm text-muted">
              <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
              Parsing file contents...
            </div>
          )}

          {/* Parse Error */}
          {parseError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Failed to process file</p>
                <p className="mt-0.5 text-muted-foreground">{parseError}</p>
              </div>
            </div>
          )}

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Data Preview ({parsedRows.length} rows found)
                </span>
                <span className="text-[11px] text-muted">
                  Showing first {Math.min(parsedRows.length, 5)} rows
                </span>
              </div>
              <div className="border border-border rounded-xl overflow-x-auto max-h-56">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/40 border-b border-border text-muted font-medium sticky top-0">
                    <tr>
                      <th className="p-2.5 w-10 text-center">#</th>
                      {detectedHeaders.map((h) => (
                        <th key={h} className="p-2.5 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {parsedRows.slice(0, 5).map((row, idx) => (
                      <tr key={idx} className="hover:bg-muted/20">
                        <td className="p-2.5 text-center text-muted">{idx + 1}</td>
                        {detectedHeaders.map((h) => (
                          <td key={h} className="p-2.5 whitespace-nowrap max-w-[200px] truncate">
                            {String(row[h] !== undefined ? row[h] : "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4 bg-muted/10">
          <button
            type="button"
            onClick={handleClose}
            disabled={isImporting}
            className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted/50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={parsedRows.length === 0 || isImporting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            {isImporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Import {parsedRows.length > 0 ? `(${parsedRows.length}) Records` : ""}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
