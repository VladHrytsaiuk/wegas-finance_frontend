import { useEffect, useRef, useState, useCallback } from "react";

interface WebSocketMessage {
  type: string;
  [key: string]: unknown;
}

/**
 * useWebSocketAuth - Manages a single authenticated WebSocket connection.
 * @param onMessage Optional callback for handling incoming messages.
 * 
 * Fixes:
 * 1. Uses a ref for the callback to prevent effect re-runs when the callback identity changes.
 * 2. Ensures only one connection is active and properly cleaned up.
 * 3. Handles automatic reconnection with a stable timeout reference.
 */
export function useWebSocketAuth(onMessage?: (data: WebSocketMessage) => void) {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const connectRef = useRef<() => void>(() => {});
  /** Невдалі спроби підряд: чим їх більше, тим рідше пробуємо (3 с … 2 хв). */
  const failuresRef = useRef(0);
  
  // 1. Use a ref to store the latest onMessage callback.
  // This allows the effect to access the latest logic without re-running 
  // every time the caller's function identity changes.
  const onMessageRef = useRef(onMessage);
  
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const connect = useCallback(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    // Prevent multiple simultaneous connection attempts
    if (socketRef.current && (socketRef.current.readyState === WebSocket.CONNECTING || socketRef.current.readyState === WebSocket.OPEN)) {
      return;
    }

    let wsUrl = "";

    if (import.meta.env.VITE_API_URL) {
      // VITE_API_URL is like http://vsr1.nxtcloud.online:8080/wegasfinance/api
      const apiUrl = import.meta.env.VITE_API_URL;
      const wsProtocol = apiUrl.startsWith("https") ? "wss:" : "ws:";
      const urlWithoutProtocol = apiUrl.replace(/^https?:\/\//, "");
      wsUrl = `${wsProtocol}//${urlWithoutProtocol}/ws?token=${token}`;
    } else {
      const isLocalhost =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";
      
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = isLocalhost ? "localhost:8080" : window.location.host;
      wsUrl = `${protocol}//${host}/api/ws?token=${token}`;
    }

    const socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      setIsConnected(true);
      failuresRef.current = 0;
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    socket.onmessage = (event) => {
      try {
        const data: WebSocketMessage = JSON.parse(event.data);
        // Execute the latest version of the callback from ref
        if (onMessageRef.current) {
          onMessageRef.current(data);
        }
      } catch (error) {
        console.error("Failed to parse WebSocket message:", error);
      }
    };

    socket.onclose = () => {
      setIsConnected(false);
      socketRef.current = null;

      // Проксі може не пропускати живе зʼєднання зовсім: тоді частими спробами не смітимо.
      const delay = Math.min(3000 * 2 ** failuresRef.current, 120_000);
      failuresRef.current += 1;
      if (!reconnectTimeoutRef.current) {
        reconnectTimeoutRef.current = window.setTimeout(() => {
          reconnectTimeoutRef.current = null;
          connectRef.current();
        }, delay);
      }
    };

    socket.onerror = (error) => {
      console.error("WebSocket error:", error);
      socket.close();
    };

    socketRef.current = socket;
  }, []); // Stable identity

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    connect();

    return () => {
      // 2. Comprehensive Cleanup
      if (socketRef.current) {
        // Clear event listeners manually before closing to avoid any 
        // lingering logic firing during the close sequence.
        socketRef.current.onopen = null;
        socketRef.current.onmessage = null;
        socketRef.current.onclose = null;
        socketRef.current.onerror = null;
        socketRef.current.close();
        socketRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, [connect]);

  const sendMessage = useCallback((message: unknown) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(message));
    }
  }, []);

  return { isConnected, sendMessage };
}
