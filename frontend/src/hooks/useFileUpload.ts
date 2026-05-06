import { useState, useCallback } from 'react';
import { uploadMedia, triggerAnalysis } from '../services/api';
import type { UploadResponse } from '../types';

interface UseFileUploadReturn {
  upload: (file: File) => Promise<UploadResponse | null>;
  uploading: boolean;
  progress: number;
  error: string | null;
  reset: () => void;
}

export function useFileUpload(): UseFileUploadReturn {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress]   = useState(0);
  const [error, setError]         = useState<string | null>(null);

  const reset = useCallback(() => {
    setUploading(false);
    setProgress(0);
    setError(null);
  }, []);

  const upload = useCallback(async (file: File): Promise<UploadResponse | null> => {
    setUploading(true);
    setError(null);
    setProgress(10);

    try {
      const result = await uploadMedia(file);
      setProgress(60);
      await triggerAnalysis(result.task_id);
      setProgress(100);
      return result;
    } catch (err: any) {
      const msg = err?.response?.data?.detail ?? err?.message ?? 'Upload failed.';
      setError(msg);
      return null;
    } finally {
      setUploading(false);
    }
  }, []);

  return { upload, uploading, progress, error, reset };
}
