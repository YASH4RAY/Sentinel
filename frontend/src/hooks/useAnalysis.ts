import { useState, useEffect, useRef, useCallback } from 'react';
import { SentinelWebSocket } from '../services/websocket';
import { getReport } from '../services/api';
import type { ForensicReport, WSEvent } from '../types';

interface UseAnalysisReturn {
  report: ForensicReport | null;
  stage: string;
  progress: number;
  status: 'idle' | 'processing' | 'complete' | 'failed';
  events: WSEvent[];
  error: string | null;
  startListening: (taskId: string) => void;
  stopListening: () => void;
}

export function useAnalysis(): UseAnalysisReturn {
  const [report, setReport]   = useState<ForensicReport | null>(null);
  const [stage, setStage]     = useState('');
  const [progress, setProgress] = useState(0);
  const [status, setStatus]   = useState<'idle' | 'processing' | 'complete' | 'failed'>('idle');
  const [events, setEvents]   = useState<WSEvent[]>([]);
  const [error, setError]     = useState<string | null>(null);
  const wsRef = useRef<SentinelWebSocket | null>(null);

  const stopListening = useCallback(() => {
    wsRef.current?.disconnect();
    wsRef.current = null;
  }, []);

  const startListening = useCallback((taskId: string) => {
    stopListening();
    setStatus('processing');
    setStage('Connecting...');
    setProgress(0);
    setEvents([]);
    setError(null);

    const ws = new SentinelWebSocket(taskId);
    wsRef.current = ws;

    ws.onEvent(async (evt: WSEvent) => {
      setStage(evt.stage);
      setProgress(evt.progress);
      setEvents(prev => [...prev.slice(-50), evt]);

      if (evt.stage === 'Complete' && evt.data?.report) {
        setReport(evt.data.report);
        setStatus('complete');
        ws.disconnect();
      } else if (evt.stage === 'Failed') {
        setStatus('failed');
        setError(evt.message);
        ws.disconnect();
      }
    });

    ws.connect();

    // Fallback poll if WS doesn't connect
    const pollInterval = setInterval(async () => {
      if (status === 'complete' || status === 'failed') {
        clearInterval(pollInterval);
        return;
      }
      try {
        const r = await getReport(taskId);
        setReport(r);
        setStatus('complete');
        clearInterval(pollInterval);
        ws.disconnect();
      } catch { /* still processing */ }
    }, 5000);

    return () => {
      clearInterval(pollInterval);
    };
  }, [stopListening, status]);

  useEffect(() => () => { stopListening(); }, [stopListening]);

  return { report, stage, progress, status, events, error, startListening, stopListening };
}
