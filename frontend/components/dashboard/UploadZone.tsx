"use client";

import { useCallback, useState } from "react";
import { useDropzone, FileRejection } from "react-dropzone";
import { Upload, FileText, X, CheckCircle, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { statementsApi } from "@/lib/api";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type UploadState = "idle" | "uploading" | "success" | "error";

export function UploadZone() {
  const router = useRouter();
  const [state, setState] = useState<UploadState>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const onDrop = useCallback((accepted: File[], rejected: FileRejection[]) => {
    if (rejected.length > 0) {
      toast.error("Please upload a PDF file only");
      return;
    }
    if (accepted.length > 0) {
      setFile(accepted[0]);
      setState("idle");
      setErrorMsg("");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: 20 * 1024 * 1024,
  });

  const handleUpload = async () => {
    if (!file) return;
    setState("uploading");
    try {
      const statement = await statementsApi.upload(file);
      setState("success");
      toast.success("Statement uploaded! Processing in background…");
      setTimeout(() => {
        router.push(`/dashboard/analysis?id=${statement.id}`);
      }, 1500);
    } catch (err: any) {
      setState("error");
      setErrorMsg(err.message || "Upload failed");
      toast.error(err.message || "Upload failed");
    }
  };

  const reset = () => {
    setFile(null);
    setState("idle");
    setErrorMsg("");
  };

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={cn(
          "relative border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all",
          isDragActive
            ? "border-violet-400 bg-violet-50"
            : file
            ? "border-violet-300 bg-violet-50/50"
            : "border-gray-200 bg-gray-50 hover:border-violet-300 hover:bg-violet-50/30"
        )}
      >
        <input {...getInputProps()} />

        {!file ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-white border border-gray-200 flex items-center justify-center shadow-sm">
              <Upload className="w-6 h-6 text-violet-500" />
            </div>
            <div>
              <p className="text-base font-semibold text-gray-900">
                {isDragActive ? "Drop your statement here" : "Drop your bank statement"}
              </p>
              <p className="text-sm text-gray-400 mt-1">PDF files only · Max 20 MB</p>
            </div>
            <p className="text-xs text-gray-400">
              Supports FNB, Standard Bank, Nedbank, Absa, Capitec & more
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-violet-100 flex items-center justify-center">
              <FileText className="w-6 h-6 text-violet-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 max-w-xs truncate">{file.name}</p>
              <p className="text-xs text-gray-400 mt-0.5">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); reset(); }}
              className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:shadow-sm transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Status feedback */}
      {state === "error" && (
        <div className="flex items-center gap-2.5 p-4 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {state === "success" && (
        <div className="flex items-center gap-2.5 p-4 bg-green-50 border border-green-100 rounded-xl text-sm text-green-700">
          <CheckCircle className="w-4 h-4 shrink-0" />
          Upload successful — redirecting to analysis…
        </div>
      )}

      {/* Upload button */}
      {file && state !== "success" && (
        <button
          onClick={handleUpload}
          disabled={state === "uploading"}
          className="w-full py-3 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-semibold rounded-xl hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
        >
          {state === "uploading" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Uploading & parsing…
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              Analyse statement
            </>
          )}
        </button>
      )}

      {/* Info note */}
      <p className="text-xs text-center text-gray-400">
        Your PDF is processed securely and deleted after analysis. We never store raw statements.
      </p>
    </div>
  );
}
