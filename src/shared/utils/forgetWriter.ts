import { removeAllDrafts } from "./editDraft.ts";

// Tells the other tabs whose words they mustn't keep any longer
const CHANNEL = "lorelight-logout";

// After a logout, or when the account is deleted: none of their words stay in this browser
export function forgetWriter(userId: string) {
  removeAllDrafts(userId);
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(userId);
  channel.close();
}

export function listenForForgottenWriters() {
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = ({ data }: MessageEvent<string>) => removeAllDrafts(data);
  return () => channel.close();
}
