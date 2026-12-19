import QRCode from "./vendor/qrcode-browser.js";
import { Capacitor } from "@capacitor/core";

export function makeBookingQr(code) {
  const origin = Capacitor.getPlatform() === "android" ? "https://dinefor.com" : window.location.origin;
  const url = new URL(`/check-in/${encodeURIComponent(code)}`, origin);
  return QRCode.toDataURL(url.href, { width: 256, margin: 3, errorCorrectionLevel: "M" });
}
