import { useEffect, useRef, useState } from "react";
import type { ClientMessage, ServerMessage } from "../shared/protocol.ts";

/**
 * Which session this page belongs to. On this computer ("localhost") it's the shared "local" session, so VoiceOS
 * can find it. On any other address each device gets its own private session.
 */
export const SESSION = (() => {
  if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return "local";
  try {
    let id = localStorage.getItem("trebly-session");
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      localStorage.setItem("trebly-session", id);
    }
    return id;
  } catch {
    return "local";
  }
})();

/** fetch() that always names this page's session. */
export function api(path: string, init: RequestInit = {}) {
  return fetch(path, { ...init, headers: { ...(init.headers as Record<string, string>), "x-trebly-session": SESSION } });
}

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
      socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?sid=${SESSION}`);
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
  const res = await api(`/api/tool/${name}?source=web`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  return (await res.json()) as { ok: boolean; text: string };
}
