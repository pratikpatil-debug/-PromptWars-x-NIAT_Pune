import { useRef, useState, type DragEvent } from 'react';
import { FileSpreadsheet, FileText, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { formatByteSize, DEFAULT_DOCUMENT_LIMITS } from '../../features/documents/validation/fileValidator.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

export interface DocumentDropzoneProps {
  hasLoadedFile: boolean;
  activeFileName: string | null;
  preferredDocTypeHint: 'txt' | 'csv' | null;
  isBusy: boolean;
  onSelectFile: (file: File) => void;
  onLoadSampleTxt: () => void;
  onLoadSampleCsv: () => void;
  onRemoveFile: () => void;
}

export function DocumentDropzone({
  hasLoadedFile,
  activeFileName,
  preferredDocTypeHint,
  isBusy,
  onSelectFile,
  onLoadSampleTxt,
  onLoadSampleCsv,
  onRemoveFile,
}: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const openFilePicker = () => {
    if (isBusy) {
      return;
    }
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.click();
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isBusy && !isDragActive) {
      setIsDragActive(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
    if (isBusy) {
      return;
    }
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) {
      onSelectFile(dropped);
    }
  };

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.csv,text/plain,text/csv"
        className="sr-only"
        aria-label="Select a .txt or .csv document for local browser processing"
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          if (chosen) {
            onSelectFile(chosen);
          }
        }}
      />

      <div
        role="region"
        aria-label="Document upload dropzone"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'nv-transition-interactive flex flex-col items-center justify-between gap-4 rounded-[var(--radius-md)] border border-dashed p-5 text-center sm:flex-row sm:text-left',
          isDragActive
            ? 'scale-[1.01] border-[var(--copper-bright)] bg-[var(--accent-surface)] shadow-[var(--shadow-sm)]'
            : 'border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] hover:border-[var(--border-strong)]',
        )}
      >
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <div
            className={cn(
              'nv-transition-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--copper-bright)]',
              isDragActive && '-translate-y-0.5 scale-105',
            )}
          >
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <p className="nv-text-label font-semibold">
                {hasLoadedFile && activeFileName
                  ? `Active File: ${activeFileName}`
                  : 'Drag & drop a TXT or CSV file, or browse locally'}
              </p>
              {preferredDocTypeHint ? (
                <Badge tone="accent">Ready for .{preferredDocTypeHint.toUpperCase()}</Badge>
              ) : null}
            </div>
            <p className="nv-text-meta">
              Processed strictly in browser memory · Single file per session · Safe limits: .txt{' '}
              {formatByteSize(DEFAULT_DOCUMENT_LIMITS.maxTxtBytes)}, .csv{' '}
              {formatByteSize(DEFAULT_DOCUMENT_LIMITS.maxCsvBytes)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant={hasLoadedFile ? 'secondary' : 'primary'}
            size="sm"
            disabled={isBusy}
            onClick={openFilePicker}
          >
            {hasLoadedFile ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Replace File</span>
              </>
            ) : (
              <>
                <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Browse File</span>
              </>
            )}
          </Button>

          <Button variant="outline" size="sm" disabled={isBusy} onClick={onLoadSampleTxt}>
            <FileText className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
            <span>Sample .TXT</span>
          </Button>

          <Button variant="outline" size="sm" disabled={isBusy} onClick={onLoadSampleCsv}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
            <span>Sample .CSV</span>
          </Button>

          {hasLoadedFile ? (
            <Button variant="ghost" size="sm" disabled={isBusy} onClick={onRemoveFile}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
