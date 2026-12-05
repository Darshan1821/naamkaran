import {
  DocumentReference,
  getDocs,
  onSnapshot,
  Query,
  QueryDocumentSnapshot,
  Timestamp,
  WriteBatch,
  Firestore,
  writeBatch,
  DocumentData,
} from 'firebase/firestore';
import { combineLatest, map, Observable, of } from 'rxjs';

/** Live document as an Observable. Emits `null` when the document doesn't exist. */
export function docData$<T>(ref: DocumentReference<T>): Observable<T | null> {
  return new Observable<T | null>((sub) =>
    onSnapshot(
      ref,
      (snap) => sub.next(snap.exists() ? snap.data() : null),
      (err) => sub.error(err),
    ),
  );
}

/**
 * True once the document exists on the server (not just as a pending local write). Listeners whose
 * rules depend on this document (e.g. "has voted") must wait for it, or the server refuses them.
 * Shares the listen target with docData$ on the same doc, so it costs no extra reads.
 */
export function docOnServer$(ref: DocumentReference): Observable<boolean> {
  return new Observable<boolean>((sub) =>
    onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (snap) => sub.next(snap.exists() && !snap.metadata.hasPendingWrites),
      (err) => sub.error(err),
    ),
  );
}

/** Live query results as an Observable. */
export function collectionData$<T>(q: Query<T>): Observable<T[]> {
  return new Observable<T[]>((sub) =>
    onSnapshot(
      q,
      (snap) => sub.next(snap.docs.map((d) => d.data())),
      (err) => sub.error(err),
    ),
  );
}

/**
 * Runs one live query per poll and merges the results (used by the couple portal, which reads only
 * its own polls instead of collection-group queries).
 */
export function mergePerPoll<T>(pollIds: readonly string[], query$: (pollId: string) => Observable<T[]>): Observable<T[]> {
  if (!pollIds.length) return of([]);
  return combineLatest(pollIds.map((id) => query$(id))).pipe(map((lists) => lists.flat()));
}

/** Converts a Firestore Timestamp (or anything else) to a Date or null. */
export function toDate(v: unknown): Date | null {
  if (v instanceof Timestamp) return v.toDate();
  if (v instanceof Date) return v;
  return null;
}

export function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

export function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

export function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Commits batches of at most 450 operations each (Firestore's limit is 500). */
export class ChunkedBatch {
  private batches: WriteBatch[] = [];
  private count = 0;

  constructor(private readonly db: Firestore) {
    this.batches.push(writeBatch(db));
  }

  private get current(): WriteBatch {
    if (this.count >= 450) {
      this.batches.push(writeBatch(this.db));
      this.count = 0;
    }
    this.count++;
    return this.batches[this.batches.length - 1];
  }

  delete(ref: DocumentReference): void {
    this.current.delete(ref);
  }

  update(ref: DocumentReference, data: DocumentData): void {
    this.current.update(ref, data);
  }

  set(ref: DocumentReference, data: DocumentData): void {
    this.current.set(ref, data);
  }

  async commit(): Promise<void> {
    for (const b of this.batches) await b.commit();
  }
}

/** Adds a delete for every document of a query to the chunked batch. */
export async function queueDeleteAll(batch: ChunkedBatch, q: Query): Promise<number> {
  const snap = await getDocs(q);
  snap.docs.forEach((d: QueryDocumentSnapshot) => batch.delete(d.ref));
  return snap.size;
}
