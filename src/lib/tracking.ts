// Mock tracking lookup. Replace with a real call to your TMS/ERP API.

export type ShipmentStatus = {
  trackingNumber: string;
  status: string;
  location: string;
  eta: string;
};

const MOCK_STATUSES: ShipmentStatus[] = [
  { trackingNumber: "CGO10001", status: "In transit", location: "Yangon Port", eta: "2026-08-29" },
  { trackingNumber: "CGO10002", status: "Customs clearance", location: "Mandalay Hub", eta: "2026-08-27" },
  { trackingNumber: "CGO10003", status: "Delivered", location: "Naypyidaw", eta: "2026-08-24" },
];

export function lookupTracking(trackingNumber: string): ShipmentStatus | null {
  const normalized = trackingNumber.trim().toUpperCase();
  return MOCK_STATUSES.find((s) => s.trackingNumber === normalized) ?? null;
}

export function extractTrackingNumber(text: string): string | null {
  const match = text.match(/\b([A-Z]{2,4}\d{4,10})\b/i);
  return match ? match[1] : null;
}
