import type { WSEvent } from '../types';

export class SentinelWebSocket {
  private ws: WebSocket | null = null;
  private taskId: string;
  private listeners: Array<(event: WSEvent) => void> = [];
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private maxReconnects = 5;
  private reconnects = 0;

  constructor(taskId: string) {
    this.taskId = taskId;
  }

  connect(): void {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host  = window.location.hostname;
    const url   = `${proto}://${host}:8000/api/ws/analysis/${this.taskId}`;

    this.ws = new WebSocket(url);

    this.ws.onmessage = (e) => {
      try {
        const data: WSEvent = JSON.parse(e.data);
        if (data.event !== 'ping') {
          this.listeners.forEach(fn => fn(data));
        }
      } catch { /* ignore malformed */ }
    };

    this.ws.onclose = () => {
      if (this.reconnects < this.maxReconnects) {
        this.reconnects++;
        this.reconnectTimer = setTimeout(() => this.connect(), 2000 * this.reconnects);
      }
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  onEvent(fn: (event: WSEvent) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter(l => l !== fn);
    };
  }

  disconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
    this.listeners = [];
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
