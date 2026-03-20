import { createHash } from "crypto";
import { NextRequest } from "next/server";

export function sha256(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export function getRequestFingerprint(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for") ?? "unknown-ip";
  const ip = forwarded.split(",")[0]?.trim() || "unknown-ip";
  const ua = request.headers.get("user-agent") ?? "unknown-ua";
  const lang = request.headers.get("accept-language") ?? "unknown-lang";
  return sha256(`${ip}|${ua}|${lang}`);
}

export function payloadHash(payload: unknown) {
  try {
    return sha256(JSON.stringify(payload ?? {}));
  } catch {
    return sha256("unserializable-payload");
  }
}

export function isValidNickname(value: unknown) {
  return typeof value === "string" && value.trim().length >= 2 && value.trim().length <= 24;
}
