import { useEffect, useRef, useState } from "react";
import type { ClientMessage, ServerMessage } from "../shared/protocol.ts";

let activeSocket: WebSocket | undefined;

export function sendToServer(msg: ClientMessage) {
  if (activeSocket?.readyState === WebSocket.OPEN) activeSocket.send(JSON.stringify(msg));
}

/** Live link to the backend; reconnects on its own when the server restarts. */
export type BridgeEvent = ServerMessage | { type: "reset" };

export function useBridge(onMessage: (msg: BridgeEvent) => void) {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let closed = false;

    const open = () => {
      socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
      activeSocket = socket;
      socket.onopen = () => {
        // The server replays recent history on every connect.
        handler.current({ type: "reset" });
        setConnected(true);
      };
      socket.onmessage = (e) => handler.current(JSON.parse(e.data));
      socket.onclose = () => {
        setConnected(false);
        if (!closed) retry = setTimeout(open, 1500);
      };
    };
    open();
    return () => {
      closed = true;
      clearTimeout(retry);
      socket?.close();
    };
  }, []);

  return connected;
}

export async function callTool(name: string, args: Record<string, unknown> = {}) {
  const res = await fetch(`/api/tool/${name}?source=web`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  return ((await res.json()) as { ok: boolean; text: string });
}
