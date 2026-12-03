type ImageKind = "png" | "jpg" | "svg";
type LedgerEntry = { size: number, mtimeNs: string, hash: string };
type Ledger = { fingerprint: string, files: Record<string, LedgerEntry>, optimal: Set<string> };
type SizeBucket = { before: number, after: number, count: number };
