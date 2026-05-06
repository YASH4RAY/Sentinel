import axios from 'axios';
import type {
  UploadResponse,
  AnalysisStatusResponse,
  ForensicReport,
  ScanListItem,
} from '../types';

const api = axios.create({
  baseURL: '/api',
  timeout: 120_000,
});

export const uploadMedia = async (file: File): Promise<UploadResponse> => {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post<UploadResponse>('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const triggerAnalysis = async (taskId: string): Promise<void> => {
  await api.post(`/analyze/${taskId}`);
};

export const getAnalysisStatus = async (taskId: string): Promise<AnalysisStatusResponse> => {
  const { data } = await api.get<AnalysisStatusResponse>(`/analysis/${taskId}`);
  return data;
};

export const getReport = async (taskId: string): Promise<ForensicReport> => {
  const { data } = await api.get<ForensicReport>(`/report/${taskId}`);
  return data;
};

export const listScans = async (): Promise<ScanListItem[]> => {
  const { data } = await api.get<ScanListItem[]>('/scans');
  return data;
};

export const healthCheck = async () => {
  const { data } = await api.get('/health');
  return data;
};
