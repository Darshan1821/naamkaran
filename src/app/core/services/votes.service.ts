import { inject, Injectable } from '@angular/core';
import { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteField,
  doc,
  getCountFromServer,
  getDocFromServer,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  WriteBatch,
} from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Ballot, ListedVoter, ProxyVoteInput, Vote } from '../models/poll.model';
import { ballotConverter, listedVoterConverter, voteConverter } from '../utils/firestore-converters';
import { collectionData$, docData$, docOnServer$, mergePerPoll } from '../utils/firestore-rx';
import { AuditService } from './audit.service';
import { VoterIdentity } from './prefs-sync.service';

@Injectable({ providedIn: 'root' })
export class VotesService {
  private readonly db = inject(FIRESTORE);
  private readonly audit = inject(AuditService);

  /** Admin: every vote of a poll, with voter identity. */
  votes$(pollId: string): Observable<Vote[]> {
    return collectionData$(collection(this.db, 'polls', pollId, 'votes').withConverter(voteConverter));
  }

  /** Admin: votes across all polls (dashboard KPIs). */
  allVotes$(): Observable<Vote[]> {
    return collectionData$(query(collectionGroup(this.db, 'votes').withConverter(voteConverter)));
  }

  /** Couple portal: votes across the given polls. */
  votesForPolls$(pollIds: readonly string[]): Observable<Vote[]> {
    return mergePerPoll(pollIds, (id) => this.votes$(id));
  }

  /** The signed-in voter's own vote (null when they haven't voted). */
  /** True once the voter's vote is saved on the server (gates listeners the rules allow only after voting). */
  voteOnServer$(pollId: string, uid: string): Observable<boolean> {
    return docOnServer$(doc(this.db, 'polls', pollId, 'votes', uid));
  }

  myVote$(pollId: string, uid: string): Observable<Vote | null> {
    return docData$(doc(this.db, 'polls', pollId, 'votes', uid).withConverter(voteConverter));
  }

  /** Server check used before showing the ballot and after a rejected submit. */
  /** How many votes a poll has (a server-side count: one read per 1000 votes). */
  async countVotes(pollId: string): Promise<number> {
    const snap = await getCountFromServer(collection(this.db, 'polls', pollId, 'votes'));
    return snap.data().count;
  }

  async hasVotedOnServer(pollId: string, uid: string): Promise<boolean> {
    const snap = await getDocFromServer(doc(this.db, 'polls', pollId, 'votes', uid));
    return snap.exists();
  }

  /** Anonymous ballots for voter-facing live results. */
  ballots$(pollId: string): Observable<Ballot[]> {
    return collectionData$(collection(this.db, 'polls', pollId, 'ballots').withConverter(ballotConverter));
  }

  /** Writes votes/{uid} and ballots/{uid} atomically. Rules reject either one alone. */
  async submitVote(
    pollId: string,
    user: User,
    nameIds: readonly string[],
    identity: VoterIdentity = {},
    listed = false,
  ): Promise<void> {
    const ids = [...new Set(nameIds)];
    const batch = writeBatch(this.db);
    batch.set(doc(this.db, 'polls', pollId, 'votes', user.uid), {
      uid: user.uid,
      email: (user.email ?? '').toLowerCase(),
      displayName: voterName(user, identity),
      photoURL: user.photoURL ?? '',
      nameIds: ids,
      createdAt: serverTimestamp(),
      userAgent: navigator.userAgent.slice(0, 300),
      ...(identity.relation ? { relation: identity.relation } : {}),
    });
    batch.set(doc(this.db, 'polls', pollId, 'ballots', user.uid), {
      nameIds: ids,
      createdAt: serverTimestamp(),
    });
    if (listed) this.queueListing(batch, pollId, user, identity, true);
    await batch.commit();
  }

  /** Public "who voted" entry: name and relation only, never picks. */
  private queueListing(batch: WriteBatch, pollId: string, user: User, identity: VoterIdentity, listed: boolean): void {
    const ref = doc(this.db, 'polls', pollId, 'voters', user.uid);
    if (!listed) {
      batch.delete(ref);
      return;
    }
    batch.set(ref, {
      name: voterName(user, identity).slice(0, 60),
      ...(identity.relation ? { relation: identity.relation } : {}),
      createdAt: serverTimestamp(),
    });
  }

  /** People who chose to appear in a poll's "who voted" list. */
  listedVoters$(pollId: string): Observable<ListedVoter[]> {
    return collectionData$(query(collection(this.db, 'polls', pollId, 'voters').withConverter(listedVoterConverter), orderBy('createdAt', 'desc')));
  }

  /**
   * The voter changes their own picks while the poll is open. Updates votes/{uid} and
   * ballots/{uid} together; the rules reject either one alone.
   * `listed`: undefined leaves the "who voted" entry as it is.
   */
  async updateVote(
    pollId: string,
    user: User,
    nameIds: readonly string[],
    identity: VoterIdentity = {},
    listed?: boolean,
  ): Promise<void> {
    const ids = [...new Set(nameIds)];
    const batch = writeBatch(this.db);
    batch.update(doc(this.db, 'polls', pollId, 'votes', user.uid), {
      nameIds: ids,
      updatedAt: serverTimestamp(),
      userAgent: navigator.userAgent.slice(0, 300),
      displayName: voterName(user, identity),
      relation: identity.relation ?? deleteField(),
    });
    batch.update(doc(this.db, 'polls', pollId, 'ballots', user.uid), {
      nameIds: ids,
      updatedAt: serverTimestamp(),
    });
    if (listed !== undefined) this.queueListing(batch, pollId, user, identity, listed);
    await batch.commit();
  }

  /**
   * Admin / couple owner: records the picks of someone who can't sign in with Google.
   * Writes votes/proxy_<id> (identity + who recorded it) and the matching anonymous ballot in one batch.
   */
  async recordProxyVote(pollId: string, recorder: User, input: ProxyVoteInput): Promise<void> {
    const ids = [...new Set(input.nameIds)];
    const id = `proxy_${doc(collection(this.db, 'polls', pollId, 'votes')).id}`;
    const voterName = input.voterName.trim().slice(0, 60);
    const note = input.note?.trim().slice(0, 200);
    const batch = writeBatch(this.db);
    batch.set(doc(this.db, 'polls', pollId, 'votes', id), {
      uid: id,
      email: '',
      displayName: voterName,
      photoURL: '',
      nameIds: ids,
      createdAt: serverTimestamp(),
      source: 'proxy',
      recordedByUid: recorder.uid,
      recordedByName: (recorder.displayName || recorder.email || 'Admin').slice(0, 80),
      ...(note ? { note } : {}),
    });
    batch.set(doc(this.db, 'polls', pollId, 'ballots', id), {
      nameIds: ids,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void this.audit.recordPoll(pollId, 'vote.recorded', `Recorded a vote for ${voterName} (${ids.length} picks)`);
  }

  /** Admin: removes a spam/test vote and its anonymous ballot. */
  async removeVote(pollId: string, vote: Vote): Promise<void> {
    const batch = writeBatch(this.db);
    batch.delete(doc(this.db, 'polls', pollId, 'votes', vote.uid));
    batch.delete(doc(this.db, 'polls', pollId, 'ballots', vote.uid));
    batch.delete(doc(this.db, 'polls', pollId, 'voters', vote.uid));
    await batch.commit();
    void this.audit.recordPoll(pollId, 'vote.removed', `Removed the vote of ${vote.email || vote.displayName}`);
  }
}

/** The name the parents see: the voter's chosen one ("Nani (Asha)"), else their Google name. */
function voterName(user: User, identity: VoterIdentity): string {
  return (identity.displayName?.trim() || user.displayName || '').slice(0, 80);
}
