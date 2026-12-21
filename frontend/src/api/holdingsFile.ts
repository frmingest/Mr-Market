// The upload call (S404 plan, API contract). Same-origin, cookie only. The route is S404-T5; this sends the raw bytes
// and reads the documented answers. The file is held in memory for the call and not kept.
import { parseAnswer, uploadUrl, type UploadAnswer } from "../hud/uploadLogic";

export async function sendFile(file: File, confirm: boolean, fetchFn: typeof fetch = fetch): Promise<UploadAnswer> {
  try {
    const res = await fetchFn(uploadUrl(confirm), {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
      credentials: "same-origin",
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // an empty or odd body: the status alone decides
    }
    return parseAnswer(res.status, body);
  } catch {
    return parseAnswer(0, null);
  }
}
