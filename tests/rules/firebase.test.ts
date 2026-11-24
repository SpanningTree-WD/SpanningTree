import { createHomepageRepository } from '../../src/repositories/firebase/homepageRepository'
import { defaultHomepage } from '../../src/models/homepage'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { deleteObject, getBytes, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage'
import { activityFixtures } from '../../src/content/fixtures/activities'
import { mathematicsFixtures } from '../../src/content/fixtures/mathematics'
import { publicationFixtures } from '../../src/content/fixtures/publications'
import { createFirebaseAdminRepository } from '../../src/repositories/firebase/adminRepository'
import { createFirebaseRepositories } from '../../src/repositories/firebase/repositories'
import type { Activity } from '../../src/models/activity'
import type { Mathematics } from '../../src/models/mathematics'
import type { Publication } from '../../src/models/publication'
import { createMemberRepository } from '../../src/repositories/firebase/memberRepository'
import type { Member } from '../../src/models/people'

describe('article authoring relationships and private requests', () => {
  it('saves, publishes and reloads source-only browser diagrams without a compiler queue', async () => {
    const math = createFirebaseAdminRepository<Mathematics>(db('editor'), 'mathematics')
    const draft = (await math.getById('math-draft'))!
    const diagrams = (['tikz', 'asymptote'] as const).map(language => ({
      id: language, language, source: language === 'tikz' ? '\\begin{tikzpicture}\\draw (0,0)--(1,1);\\end{tikzpicture}' : 'draw(unitcircle);',
      renderer: 'browser-v1' as const, sourceHash: 'a'.repeat(64), alt: language, caption: 'Local diagram',
    }))
    const saved = await math.update(draft.id, { ...draft, diagrams, content: '{{diagram:tikz}}\n\n{{diagram:asymptote}}' })
    expect((await math.getById(saved.id))?.diagrams).toEqual(diagrams)
    const publicRepos = createFirebaseRepositories(db())
    expect(await publicRepos.mathematics.getPublishedByIds([saved.id])).toEqual([])
    await math.publish(saved.id)
    expect((await publicRepos.mathematics.getPublishedByIds([saved.id]))[0].diagrams).toEqual(diagrams)
    expect((await getDoc(doc(db('editor'), 'diagramRequests/editor'))).exists()).toBe(false)
  })
  it('adds and removes many-to-many links from either editor with one canonical field', async () => {
    const activities = createFirebaseAdminRepository<Activity>(db('editor'), 'activities')
    const mathematics = createFirebaseAdminRepository<Mathematics>(db('editor'), 'mathematics')
    const activity = (await activities.getById('activity-forum-2025'))!
    expect(activity.relatedMathematics).toContain('math-sylow')
    const changed = await activities.update(activity.id, { ...activity, relatedMathematics: ['math-burnside', 'math-sylow'] })
    const math = (await mathematics.getById('math-burnside'))!
    expect(math.relatedActivities).toContain(activity.id)
    expect(math.relationshipVersion).toBe(2)
    expect((await getDoc(doc(db('editor'), 'activities', activity.id))).data()?.relatedMathematics).toEqual([])
    await mathematics.update(math.id, { ...math, relatedActivities: [activity.id, 'activity-topology-2025'] })
    expect((await activities.getById('activity-topology-2025'))?.relatedMathematics).toContain(math.id)
    await activities.update(changed.id, { ...(await activities.getById(changed.id))!, relatedMathematics: ['math-sylow'] })
    const latest = (await mathematics.getById(math.id))!
    expect(latest.relatedActivities).toEqual(['activity-topology-2025'])
    await mathematics.update(latest.id, { ...latest, relatedActivities: [] })
    expect((await activities.getById('activity-topology-2025'))?.relatedMathematics).not.toContain(math.id)
    // Reload through a new client/repository; no second mutable edge copy exists.
    const reconnected = createFirebaseAdminRepository<Activity>(db('editor'), 'activities')
    expect((await reconnected.getById(activity.id))?.relatedMathematics).toEqual(['math-sylow'])
  })
  it('preserves one-sided legacy links and refuses to overwrite a concurrently changed connection', async () => {
    await env.withSecurityRulesDisabled(async context => {
      await context.firestore().doc('mathematics/math-sylow').update({ relatedActivities: [] })
    })
    const activities = createFirebaseAdminRepository<Activity>(db('editor'), 'activities')
    const math = createFirebaseAdminRepository<Mathematics>(db('editor'), 'mathematics')
    const stale = (await activities.getById('activity-forum-2025'))!
    expect((await math.getById('math-sylow'))?.relatedActivities).toContain(stale.id)
    const other = (await math.getById('math-burnside'))!
    await math.update(other.id, { ...other, relatedActivities: [stale.id] })
    await expect(activities.update(stale.id, { ...stale, relatedMathematics: [] })).rejects.toThrow('관련 글을 변경')
    const fresh = (await activities.getById(stale.id))!
    await activities.update(fresh.id, { ...fresh, relatedMathematics: [] })
    expect((await math.getById('math-sylow'))?.relatedActivities).not.toContain(stale.id)
    expect((await math.getById('math-burnside'))?.relatedActivities).not.toContain(stale.id)
  })
  it('persists stable author, participant, asset and citation IDs without exposing draft content', async () => {
    const activities = createFirebaseAdminRepository<Activity>(db('editor'), 'activities')
    const math = createFirebaseAdminRepository<Mathematics>(db('editor'), 'mathematics')
    const first = (await math.getById('math-draft'))!
    const asset = { id: 'figure', fileName: 'graph.png', mediaType: 'image/png', size: 100, url: '/uploads/' + 'a'.repeat(64) + '.png' } as const
    const saved = await math.update(first.id, { ...first, authorIds: ['person-A', 'person-B'], assets: [asset], references: [{ id: 'r-a', text: 'Book A' }, { id: 'r-b', title: 'Book B' }], content: 'See [@r-b].\n\n{{asset:figure}}', relatedActivities: ['activity-draft', 'activity-forum-2025'] })
    const edited = await math.update(saved.id, { ...saved, references: [...saved.references!].reverse() })
    expect(edited.content).toBe(saved.content)
    expect(edited.authors).toEqual(first.authors)
    expect(edited.authorIds).toEqual(['person-A', 'person-B'])
    const a = (await activities.getById('activity-draft'))!
    await activities.update(a.id, { ...a, participantIds: ['person-A'], participants: ['Legacy name'] })
    expect((await activities.getById(a.id))?.participants).toEqual(['Legacy name'])
    const publicRepos = createFirebaseRepositories(db())
    expect(await publicRepos.mathematics.getPublishedByIds([edited.id])).toEqual([])
    expect(await publicRepos.activities.getPublishedByIds([a.id])).toEqual([])
    await math.publish(edited.id)
    expect((await publicRepos.mathematics.getPublishedByIds([edited.id]))[0].authorIds).toEqual(['person-A', 'person-B'])
    for (const store of [db(), db('outsider'), db('editor', { ...verified, email_verified: false })]) {
      await assertFails(updateDoc(doc(store, 'mathematics', edited.id), { authorIds: ['intruder'], updatedAt: serverTimestamp() }))
      await assertFails(updateDoc(doc(store, 'activities', a.id), { participantIds: ['intruder'], updatedAt: serverTimestamp() }))
    }
  })
  it('allows a private unsaved article upload scope but rejects expired or foreign scopes and forged diagram results', async () => {
    const store = db('editor'), id = '11111111-1111-4111-8111-111111111111'
    const session = { collection: 'activities', recordId: id, expiresAt: new Date(Date.now() + 3600000), updatedAt: serverTimestamp() }
    const sessionRef = doc(store, 'uploadSessions/editor/records/' + id)
    await assertSucceeds(setDoc(sessionRef, session))
    expect((await getDoc(doc(store, 'activities', id))).exists()).toBe(false)
    for (const visitor of [db(), db('outsider')]) {
      await assertFails(getDoc(doc(visitor, 'uploadSessions/editor/records/' + id)))
      await assertFails(setDoc(doc(visitor, 'uploadSessions/editor/records/' + id), session))
    }
    await assertFails(setDoc(sessionRef, { ...session, expiresAt: new Date(Date.now() - 10000) }))
    const diagram = { collection: 'activities', recordId: id, ownerId: 'editor', requestId: id, language: 'tikz', source: '\\begin{tikzpicture}\\draw (0,0)--(1,1);\\end{tikzpicture}', sourceHash: 'a'.repeat(64), engine: 'sandbox-v1', state: 'queued', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    await assertSucceeds(setDoc(doc(store, 'diagramRequests/editor'), diagram))
    await assertFails(updateDoc(doc(store, 'diagramRequests/editor'), { state: 'complete', url: '/uploads/' + 'a'.repeat(64) + '.png', updatedAt: serverTimestamp() }))
    await assertFails(getDoc(doc(db(), 'diagramRequests/editor')))
    await assertFails(getDoc(doc(db(), 'diagramCache/' + 'a'.repeat(64))))
    const upload = { collection: 'activities', recordId: id, ownerId: 'editor', uploadId: id, fileName: 'image.png', mediaType: 'image/png', size: 100, sha256: 'b'.repeat(64), chunkCount: 1, publicConsent: true, state: 'uploading', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    await assertSucceeds(setDoc(doc(store, 'uploadRequests/editor'), upload))
    await assertSucceeds(deleteDoc(sessionRef))
  })
})

let env: RulesTestEnvironment
const verified = { email_verified: true, email: 'editor@example.com' }
const db = (uid?: string, claims = verified) =>
  (uid
    ? env.authenticatedContext(uid, claims)
    : env.unauthenticatedContext()
  ).firestore() as unknown as Firestore
const storage = (uid?: string) =>
  (uid
    ? env.authenticatedContext(uid, verified)
    : env.unauthenticatedContext()
  ).storage() as unknown as FirebaseStorage

beforeAll(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_STORAGE_EMULATOR_HOST)
    throw new Error(
      'Run npm run test:rules. Production services must never be used for these tests.'
    )
  env = await initializeTestEnvironment({
    projectId: 'demo-spanning-tree',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  })
})
beforeEach(async () => {
  await env.clearFirestore()
  await env.clearStorage()
  await env.withSecurityRulesDisabled(async (context) => {
    const store = context.firestore()
    await store.doc('admins/editor').set({ enabled: true })
    for (const [name, records] of [
      ['activities', activityFixtures],
      ['mathematics', mathematicsFixtures],
      ['publications', publicationFixtures],
    ] as const) {
      for (const record of records) {
        await store.doc(name + '/' + record.id).set(record)
        await store
          .doc('contentSlugs/' + name + ':' + record.slug)
          .set({ collection: name, recordId: record.id, slug: record.slug })
      }
    }
  })
})
afterAll(async () => {
  await env?.cleanup()
})

describe('public member roster', () => {
  const memberData = () => ({
    name: '송정한',
    generation: 36,
    isLeader: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  async function readMember(store: Firestore, id: string): Promise<Member> {
    const record = (await getDoc(doc(store, 'members', id))).data()!
    return {
      ...record,
      id,
      createdAt: record.createdAt.toDate().toISOString(),
      updatedAt: record.updatedAt.toDate().toISOString(),
    } as Member
  }
  it('lets admins add, move, mark leaders and delete, with public reads and conflict protection', async () => {
    const store = db('editor')
    const repository = createMemberRepository(store)
    const id = await repository.create({ name: ' 송정한 ', generation: 36, isLeader: false })
    const before = await readMember(db(), id)
    expect(before.name).toBe('송정한')
    await repository.update(before, { name: '송정한', generation: 37, isLeader: true })
    const after = await readMember(db(), id)
    expect(after).toMatchObject({ generation: 37, isLeader: true })
    await expect(
      repository.update(before, { name: '과거 수정', generation: 36, isLeader: false })
    ).rejects.toThrow('다른 관리자가 수정')
    await expect(repository.remove(before)).rejects.toThrow('다른 관리자가 수정')
    await assertSucceeds(getDocs(collection(db(), 'members')))
    await repository.remove(after)
    expect((await getDoc(doc(db(), 'members', id))).exists()).toBe(false)
  })
  it('rejects all roster writes by visitors, outsiders, unverified and revoked admins', async () => {
    await setDoc(doc(db('editor'), 'members', 'person'), memberData())
    await env.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc('admins/revoked').set({ enabled: false })
    })
    for (const store of [
      db(),
      db('outsider'),
      db('editor', { ...verified, email_verified: false }),
      db('revoked'),
    ]) {
      await assertSucceeds(getDocs(collection(store, 'members')))
      await assertFails(setDoc(doc(store, 'members', 'new'), memberData()))
      await assertFails(
        updateDoc(doc(store, 'members', 'person'), { isLeader: true, updatedAt: serverTimestamp() })
      )
      await assertFails(deleteDoc(doc(store, 'members', 'person')))
    }
  })
  it('enforces the roster schema and immutable creation timestamp, including for admins', async () => {
    const reference = doc(db('editor'), 'members', 'person')
    for (const invalid of [
      { name: '   ' },
      { name: 'x'.repeat(41) },
      { generation: 0 },
      { generation: 1.5 },
      { generation: 1000 },
      { isLeader: 'yes' },
      { email: 'private@example.com' },
      { updatedAt: 'forged' },
    ]) {
      await assertFails(setDoc(reference, { ...memberData(), ...invalid }))
    }
    await assertSucceeds(setDoc(reference, memberData()))
    await assertFails(
      updateDoc(reference, { createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    )
  })
})

describe('membership and content authorization', () => {
  it('allows published reads but hides drafts and unfiltered lists from visitors and nonmembers', async () => {
    for (const store of [db(), db('outsider')]) {
      await assertSucceeds(getDoc(doc(store, 'activities', activityFixtures[0].id)))
      await assertFails(getDoc(doc(store, 'activities', 'activity-draft')))
      await assertFails(getDocs(collection(store, 'activities')))
      const result = await createFirebaseRepositories(store).activities.listPublished()
      expect(result.items.length).toBe(5)
      expect(result.items.every((item) => item.status === 'published')).toBe(true)
      await assertFails(
        setDoc(doc(store, 'activities', 'attacker'), { ...activityFixtures[0], id: 'attacker' })
      )
    }
  })
  it('permits only own membership lookup and rejects browser membership grants, including by admins', async () => {
    await assertSucceeds(getDoc(doc(db('outsider'), 'admins', 'outsider')))
    await assertFails(getDoc(doc(db('outsider'), 'admins', 'editor')))
    await assertFails(getDocs(collection(db('editor'), 'admins')))
    for (const store of [db(), db('outsider'), db('editor')]) {
      await assertFails(setDoc(doc(store, 'admins', 'outsider'), { enabled: true }))
    }
    await assertFails(
      getDocs(collection(db('editor', { ...verified, email_verified: false }), 'activities'))
    )
  })
  it('revokes existing authenticated access on the next request', async () => {
    const store = db('editor')
    await assertSucceeds(getDocs(collection(store, 'activities')))
    await env.withSecurityRulesDisabled((context) =>
      context.firestore().doc('admins/editor').update({ enabled: false })
    )
    await assertFails(getDocs(collection(store, 'activities')))
    await assertFails(
      updateDoc(doc(store, 'activities', 'activity-draft'), {
        title: 'No access',
        updatedAt: serverTimestamp(),
      })
    )
  })
  it('rejects malformed writes, immutable field changes, direct public creates and deletions', async () => {
    const store = db('editor'),
      reference = doc(store, 'activities', activityFixtures[0].id)
    await assertFails(updateDoc(reference, { unexpected: true, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(reference, { title: '', updatedAt: serverTimestamp() }))
    await assertFails(
      updateDoc(reference, { createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    )
    await assertFails(updateDoc(reference, { status: 'hidden', updatedAt: serverTimestamp() }))
    await assertFails(
      updateDoc(reference, { slug: 'unreserved-slug', updatedAt: serverTimestamp() })
    )
    await assertFails(deleteDoc(reference))
    const batch = writeBatch(store),
      input = {
        ...activityFixtures[0],
        id: 'illegal',
        slug: 'illegal',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
    batch.set(doc(store, 'activities', 'illegal'), input)
    batch.set(doc(store, 'contentSlugs', 'activities:illegal'), {
      collection: 'activities',
      slug: 'illegal',
      recordId: 'illegal',
    })
    await assertFails(batch.commit())
  })
})

describe('Firestore admin repositories', () => {
  it('creates, edits, publishes and unpublishes activities across independent clients', async () => {
    const repository = createFirebaseAdminRepository<Activity>(db('editor'), 'activities')
    const draft = await repository.create({
      ...activityFixtures[0],
      title: 'New activity',
      slug: 'new-activity',
    })
    expect(draft.status).toBe('draft')
    expect(draft.createdAt).toMatch(/^\d{4}-/)
    expect(
      (await createFirebaseAdminRepository<Activity>(db('editor'), 'activities').getById(draft.id))
        ?.title
    ).toBe('New activity')
    const publicRepository = createFirebaseRepositories(db()).activities
    expect(await publicRepository.getPublishedBySlug(draft.slug)).toBeNull()
    const changed = await repository.update(draft.id, {
      ...draft,
      title: 'Updated activity',
      status: 'published',
    })
    expect(changed.status).toBe('draft')
    expect(changed.createdAt).toBe(draft.createdAt)
    await repository.publish(draft.id)
    expect((await publicRepository.getPublishedBySlug(draft.slug))?.title).toBe('Updated activity')
    await repository.unpublish(draft.id)
    expect(await publicRepository.getPublishedBySlug(draft.slug)).toBeNull()
    expect((await repository.listAll()).some((record) => record.id === draft.id)).toBe(true)
  })
  it('stores mathematical content and publication time, and clears optional publication PDF metadata', async () => {
    const mathematics = createFirebaseAdminRepository<Mathematics>(db('editor'), 'mathematics')
    const math = await mathematics.create({
      ...mathematicsFixtures[0],
      slug: 'new-math',
      content: '# Theorem\n\n$$x^2$$',
    })
    const published = await mathematics.publish(math.id)
    expect(published.publishedAt).toMatch(/^\d{4}-/)
    expect(
      (await createFirebaseRepositories(db()).mathematics.getPublishedBySlug(math.slug))?.content
    ).toBe('# Theorem\n\n$$x^2$$')
    await mathematics.unpublish(math.id)
    expect((await mathematics.publish(math.id)).publishedAt).toBe(published.publishedAt)
    const publications = createFirebaseAdminRepository<Publication>(db('editor'), 'publications')
    const publication = await publications.create({
      ...publicationFixtures[0],
      slug: 'new-publication',
    })
    const updated = await publications.update(publication.id, { ...publication, pdf: undefined })
    expect(updated.pdf).toBeUndefined()
    await publications.publish(publication.id)
    expect(
      (await createFirebaseRepositories(db()).publications.getPublishedBySlug(publication.slug))?.id
    ).toBe(publication.id)
    await publications.unpublish(publication.id)
    expect(
      await createFirebaseRepositories(db()).publications.getPublishedBySlug(publication.slug)
    ).toBeNull()
  })
  it('reserves slugs atomically, releases old slugs and rejects stale editor updates', async () => {
    const repository = createFirebaseAdminRepository<Activity>(db('editor'), 'activities')
    const input = { ...activityFixtures[0], slug: 'same-slug' }
    const outcomes = await Promise.allSettled([repository.create(input), repository.create(input)])
    expect(outcomes.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(outcomes.filter((result) => result.status === 'rejected')).toHaveLength(1)
    const success = outcomes.find((result) => result.status === 'fulfilled')!
    if (success.status !== 'fulfilled') throw new Error('No successful create')
    const original = success.value
    const edited = await repository.update(original.id, { ...original, slug: 'renamed-slug' })
    expect(edited.slug).toBe('renamed-slug')
    await expect(
      repository.update(original.id, { ...original, title: 'Stale overwrite' })
    ).rejects.toThrow('다른 관리자')
    await expect(repository.create(input)).resolves.toHaveProperty('slug', 'same-slug')
    await expect(
      repository.update(original.id, { ...edited, slug: activityFixtures[0].slug })
    ).rejects.toThrow('이미 사용')
  })
})

describe('GitHub upload queue authorization', () => {
  const input = () => ({
    uploadId: '00000000-0000-4000-8000-000000000000',
    ownerId: 'editor',
    collection: 'activities',
    recordId: 'activity-draft',
    fileName: 'file.pdf',
    mediaType: 'application/pdf',
    size: 5,
    sha256: 'a'.repeat(64),
    chunkCount: 1,
    state: 'uploading',
    publicConsent: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  const chunk = () => ({
    uploadId: input().uploadId,
    index: 0,
    data: Bytes.fromUint8Array(new Uint8Array([37, 80, 68, 70, 45])),
  })
  it('isolates queue access to its verified enabled owner, including from other administrators', async () => {
    const own = doc(db('editor'), 'uploadRequests/editor')
    await assertSucceeds(setDoc(own, input()))
    await assertSucceeds(getDoc(own))
    await env.withSecurityRulesDisabled((context) =>
      context.firestore().doc('admins/other').set({ enabled: true })
    )
    for (const store of [
      db(),
      db('outsider'),
      db('other'),
      db('editor', { ...verified, email_verified: false }),
    ]) {
      await assertFails(getDoc(doc(store, 'uploadRequests/editor')))
      await assertFails(setDoc(doc(store, 'uploadRequests/editor'), input()))
    }
    await assertFails(getDocs(collection(db('editor'), 'uploadRequests')))
    await assertFails(
      setDoc(doc(db('editor'), 'uploadRequests/other'), { ...input(), ownerId: 'other' })
    )
  })
  it('rejects arbitrary destinations, oversize requests and client-supplied completion fields', async () => {
    for (const patch of [
      { collection: 'admins' },
      { recordId: 'missing' },
      { size: 20971521 },
      { size: 8388609, mediaType: 'image/png' },
      { mediaType: 'text/html' },
      { chunkCount: 41 },
      // PowerPoint decks: at most 50 MiB in at most 100 chunks
      { mediaType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', size: 52428801, chunkCount: 101 },
      { mediaType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', size: 52428800, chunkCount: 101 },
      { mediaType: 'application/pdf', size: 31457280, chunkCount: 60 },
      { url: '/uploads/fake.pdf' },
      { state: 'complete' },
      { publicConsent: false },
    ]) {
      await assertFails(
        setDoc(doc(db('editor'), 'uploadRequests/editor'), { ...input(), ...patch })
      )
    }
  })
  it('accepts PowerPoint decks up to 50 MiB', async () => {
    await assertSucceeds(
      setDoc(doc(db('editor'), 'uploadRequests/editor'), {
        ...input(),
        fileName: 'talk.pptx',
        mediaType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        size: 52428800,
        chunkCount: 100,
      })
    )
  })
  it('bounds chunk names, size and ownership, then freezes bytes and metadata when queued', async () => {
    const store = db('editor'),
      own = doc(store, 'uploadRequests/editor')
    await setDoc(own, input())
    const file = doc(own, 'chunks/0')
    await assertSucceeds(setDoc(file, chunk()))
    await assertFails(getDoc(file))
    await assertFails(setDoc(doc(own, 'chunks/00'), chunk()))
    await assertFails(setDoc(file, { ...chunk(), index: 1 }))
    await assertFails(setDoc(file, { ...chunk(), uploadId: 'previous' }))
    await assertFails(setDoc(file, { ...chunk(), data: Bytes.fromUint8Array(new Uint8Array(6)) }))
    await assertFails(updateDoc(own, { sha256: 'b'.repeat(64), updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(own, { state: 'queued', updatedAt: serverTimestamp() }))
    await assertFails(setDoc(file, chunk()))
    for (const state of ['processing', 'committed', 'complete', 'failed', 'uploading']) {
      await assertFails(updateDoc(own, { state, updatedAt: serverTimestamp() }))
    }
    await assertSucceeds(updateDoc(own, { state: 'cancelled', updatedAt: serverTimestamp() }))
    await assertFails(setDoc(own, { ...input(), uploadId: '11111111-1111-4111-8111-111111111111' }))
    await assertFails(deleteDoc(own))
  })
  it('allows maximum-size chunks in batches and permits replacement only after worker cleanup', async () => {
    const store = db('editor'),
      own = doc(store, 'uploadRequests/editor')
    await setDoc(own, { ...input(), size: 524289, chunkCount: 2 })
    const batch = writeBatch(store)
    batch.set(doc(own, 'chunks/0'), {
      ...chunk(),
      data: Bytes.fromUint8Array(new Uint8Array(524288)),
    })
    batch.set(doc(own, 'chunks/1'), {
      ...chunk(),
      index: 1,
      data: Bytes.fromUint8Array(new Uint8Array(1)),
    })
    await assertSucceeds(batch.commit())
    await env.withSecurityRulesDisabled(async (context) => {
      const ref = context.firestore().doc('uploadRequests/editor')
      await ref.collection('chunks').doc('0').delete()
      await ref.collection('chunks').doc('1').delete()
      await ref.update({ state: 'complete', url: `/uploads/${'a'.repeat(64)}.pdf` })
    })
    await assertSucceeds(
      setDoc(own, { ...input(), uploadId: '11111111-1111-4111-8111-111111111111' })
    )
    await env.withSecurityRulesDisabled((context) =>
      context.firestore().doc('admins/editor').update({ enabled: false })
    )
    await assertFails(updateDoc(own, { state: 'queued', updatedAt: serverTimestamp() }))
  })
  it('stores uploaded media with content but rejects external cover URLs', async () => {
    const repository = createFirebaseAdminRepository<Activity>(db('editor'), 'activities')
    const original = (await repository.getById('activity-draft'))!
    const image = { ...original.coverImage, url: `/uploads/${'a'.repeat(64)}.png` }
    const pdf = {
      label: 'PDF',
      fileName: 'file.pdf',
      mediaType: 'application/pdf' as const,
      sizeLabel: '1 MB',
      url: `/uploads/${'b'.repeat(64)}.pdf`,
    }
    const saved = await repository.update(original.id, {
      ...original,
      coverImage: image,
      attachments: [pdf],
    })
    expect(saved.coverImage.url).toBe(image.url)
    expect(saved.attachments).toEqual([pdf])
    await assertFails(
      repository.update(saved.id, {
        ...saved,
        coverImage: { ...image, url: 'https://example.com/image.png' },
      })
    )
  })
})

describe('managed Storage authorization', () => {
  it('allows admin image/PDF operations, hides draft media and denies unknown paths or nonmember writes', async () => {
    const path = 'content/activities/activity-draft/test.pdf'
    await assertSucceeds(
      uploadBytes(ref(storage('editor'), path), new Uint8Array([1, 2]), {
        contentType: 'application/pdf',
      })
    )
    await assertSucceeds(getBytes(ref(storage('editor'), path)))
    await assertFails(getBytes(ref(storage(), path)))
    await assertFails(getBytes(ref(storage('outsider'), path)))
    await assertFails(
      uploadBytes(ref(storage('outsider'), path), new Uint8Array([1]), {
        contentType: 'application/pdf',
      })
    )
    await assertFails(
      uploadBytes(ref(storage('editor'), 'unmanaged/test.pdf'), new Uint8Array([1]), {
        contentType: 'application/pdf',
      })
    )
    await assertFails(
      uploadBytes(
        ref(storage('editor'), 'content/activities/missing/test.pdf'),
        new Uint8Array([1]),
        { contentType: 'application/pdf' }
      )
    )
    await createFirebaseAdminRepository<Activity>(db('editor'), 'activities').publish(
      'activity-draft'
    )
    await assertSucceeds(getBytes(ref(storage(), path)))
    await assertSucceeds(getBytes(ref(storage('outsider'), path)))
    await createFirebaseAdminRepository<Activity>(db('editor'), 'activities').unpublish(
      'activity-draft'
    )
    await assertFails(getBytes(ref(storage(), path)))
    await assertSucceeds(deleteObject(ref(storage('editor'), path)))
  })
  it('rejects unsupported and oversized files, empty uploads and revoked editors', async () => {
    const file = ref(storage('editor'), 'content/activities/activity-draft/file')
    await assertFails(uploadBytes(file, new Uint8Array([1]), { contentType: 'text/html' }))
    await assertFails(uploadBytes(file, new Uint8Array(0), { contentType: 'image/png' }))
    await assertFails(
      uploadBytes(file, new Uint8Array(10 * 1024 * 1024 + 1), { contentType: 'image/png' })
    )
    await assertSucceeds(uploadBytes(file, new Uint8Array([1]), { contentType: 'image/webp' }))
    await env.withSecurityRulesDisabled((context) =>
      context.firestore().doc('admins/editor').update({ enabled: false })
    )
    await assertFails(uploadBytes(file, new Uint8Array([2]), { contentType: 'image/webp' }))
    await assertFails(deleteObject(file))
  })
})

describe('multiple custom mathematics fields', () => {
  it('keeps legacy records editable and round-trips custom fields through draft, publish, filter and unpublish', async () => {
    const repository = createFirebaseAdminRepository<Mathematics>(db('editor'), 'mathematics')
    const original = (await repository.getById(mathematicsFixtures[0].id))!
    const legacy = await repository.update(original.id, { ...original, title: 'Legacy edit' })
    expect(legacy.field).toBe(original.field)
    expect(legacy.fields).toBeUndefined()
    const fields = ['대수기하', 'Topology', '복소해석학']
    const draft = await repository.create({
      ...mathematicsFixtures[0], slug: 'multiple-custom-fields', field: fields[0], fields,
      tags: ['independent-keyword'],
    })
    const publicRepository = createFirebaseRepositories(db()).mathematics
    expect(await publicRepository.getPublishedBySlug(draft.slug)).toBeNull()
    await repository.publish(draft.id)
    const published = (await publicRepository.getPublishedBySlug(draft.slug))!
    expect(published.fields).toEqual(fields)
    for (const field of fields) {
      expect((await publicRepository.listPublished({ field })).items.some((item) => item.id === draft.id)).toBe(true)
    }
    const changed = await repository.update(published.id, {
      ...published, field: 'Topology', fields: ['Topology', '복소해석학'],
    })
    expect(changed.slug).toBe(draft.slug)
    expect(changed.tags).toEqual(['independent-keyword'])
    expect(changed.fields).toEqual(['Topology', '복소해석학'])
    await expect(repository.update(draft.id, { ...published, title: 'stale' })).rejects.toThrow('다른 관리자')
    await repository.unpublish(draft.id)
    expect(await publicRepository.getPublishedBySlug(draft.slug)).toBeNull()
  })

  it('validates custom-field arrays in rules independently of the UI and preserves authorization', async () => {
    const reference = doc(db('editor'), 'mathematics', mathematicsFixtures[0].id)
    const fields = Array.from({ length: 16 }, (_, index) => '분야 ' + index)
    await assertSucceeds(updateDoc(reference, { field: fields[0], fields, updatedAt: serverTimestamp() }))
    for (const invalid of [
      [], ['분야 0', '분야 0'], ['분야 0', ''], ['분야 0', '   '],
      ['분야 0', 1], ['분야 0', 'x'.repeat(101)], 'not-an-array',
      ['분야 0', ...Array.from({ length: 16 }, (_, index) => 'extra-' + index)],
      [...fields.slice(0, 15), 1],
    ]) {
      await assertFails(updateDoc(reference, { fields: invalid, updatedAt: serverTimestamp() }))
    }
    await assertFails(updateDoc(reference, { field: '분야 0', fields: ['different'], updatedAt: serverTimestamp() }))
    for (const store of [db(), db('outsider'), db('editor', { ...verified, email_verified: false })]) {
      await assertFails(updateDoc(doc(store, 'mathematics', mathematicsFixtures[0].id), {
        field: '분야 0', fields: ['분야 0', 'Topology'], updatedAt: serverTimestamp(),
      }))
    }
  })
})

describe('homepage drafts and publication', () => {
  const changed = { ...defaultHomepage, hero: { ...defaultHomepage.hero, title: { ko: '새 홈페이지', en: 'New homepage' }, font: 'serif' as const } }
  const envelope = (settings = defaultHomepage, revision = 1) => ({ settings, revision, updatedAt: serverTimestamp() })
  it('keeps drafts private, persists publication, and reloads it across client sessions', async () => {
    const editor = createHomepageRepository(db('editor'))
    const first = await editor.loadEditor()
    expect(first).toEqual({ settings: defaultHomepage, revision: { draft: 0, published: 0 } })
    const draft = await editor.save(changed, first.revision, false)
    expect((await getDoc(doc(db(), 'siteSettings/homepage'))).exists()).toBe(false)
    await assertFails(getDoc(doc(db(), 'siteDrafts/homepage')))
    expect((await createHomepageRepository(db('editor')).loadEditor()).settings).toEqual(changed)
    const published = await editor.save(changed, draft.revision, true)
    expect((await getDoc(doc(db(), 'siteSettings/homepage'))).data()?.settings).toEqual(changed)
    expect((await createHomepageRepository(db('editor')).loadEditor())).toEqual(published)
    const laterDraft = await editor.save(defaultHomepage, published.revision, false)
    expect(laterDraft.settings).toEqual(defaultHomepage)
    expect((await getDoc(doc(db(), 'siteSettings/homepage'))).data()?.settings).toEqual(changed)
  })
  it('blocks outsiders, unverified accounts, and revoked admins from modifying either document', async () => {
    const editor = createHomepageRepository(db('editor'))
    await editor.save(defaultHomepage, { draft: 0, published: 0 }, true)
    await env.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc('admins/revoked').set({ enabled: false })
    })
    for (const store of [db(), db('outsider'), db('editor', { ...verified, email_verified: false }), db('revoked')]) {
      await assertSucceeds(getDoc(doc(store, 'siteSettings/homepage')))
      await assertFails(getDoc(doc(store, 'siteDrafts/homepage')))
      for (const path of ['siteSettings/homepage', 'siteDrafts/homepage']) {
        await assertFails(setDoc(doc(store, path), envelope(changed, 2)))
        await assertFails(deleteDoc(doc(store, path)))
      }
      await assertFails(createHomepageRepository(store).save(changed, { draft: 1, published: 1 }, true))
    }
    expect((await getDoc(doc(db(), 'siteSettings/homepage'))).data()?.settings).toEqual(defaultHomepage)
  })
  it('rejects stale administrator saves and revocation between loading and publishing', async () => {
    const editor = createHomepageRepository(db('editor'))
    const first = await editor.loadEditor()
    await editor.save(changed, first.revision, false)
    await expect(editor.save(defaultHomepage, first.revision, true)).rejects.toThrow('다른 관리자')
    await env.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc('admins/editor').set({ enabled: false })
    })
    await assertFails(editor.save(changed, { draft: 1, published: 0 }, true))
    expect((await getDoc(doc(db(), 'siteSettings/homepage'))).exists()).toBe(false)
  })
  it('validates multilingual text, fonts, metadata, revisions, and supported document names on the server', async () => {
    const store = db('editor')
    for (const hero of [
      { ...defaultHomepage.hero, font: 'url(evil)' },
      { ...defaultHomepage.hero, title: { ko: '', en: '  ' } },
      { ...defaultHomepage.hero, title: { ko: 'x'.repeat(161), en: '' } },
      { ...defaultHomepage.hero, title: { ko: '제목' } },
      { ...defaultHomepage.hero, description: { ko: 'x'.repeat(3001), en: '' } },
      { ...defaultHomepage.hero, description: { ko: '\n  ', en: '' } },
      { ...defaultHomepage.hero, color: 'red' },
    ]) {
      await assertFails(setDoc(doc(store, 'siteDrafts/homepage'), envelope({ ...defaultHomepage, hero } as typeof defaultHomepage)))
    }
    await assertFails(setDoc(doc(store, 'siteDrafts/homepage'), { ...envelope(), language: 'ko' }))
    await assertFails(setDoc(doc(store, 'siteDrafts/homepage'), { ...envelope(), updatedAt: 'forged' }))
    await assertFails(setDoc(doc(store, 'siteDrafts/homepage'), envelope(defaultHomepage, 5)))
    await assertFails(setDoc(doc(store, 'siteDrafts/other'), envelope()))
    await assertFails(setDoc(doc(store, 'siteSettings/other'), envelope()))
    await assertSucceeds(setDoc(doc(store, 'siteDrafts/homepage'), envelope()))
    await assertFails(setDoc(doc(store, 'siteDrafts/homepage'), envelope()))
    await assertFails(deleteDoc(doc(store, 'siteDrafts/homepage')))
  })
  it('requires an atomic draft write when publishing and supports a missing translation', async () => {
    const store = db('editor')
    await assertFails(setDoc(doc(store, 'siteSettings/homepage'), envelope()))
    const singleLanguage = { ...changed, hero: { ...changed.hero, title: { ko: '한글 원문', en: '' } } }
    await createHomepageRepository(store).save(singleLanguage, { draft: 0, published: 0 }, true)
    expect((await getDoc(doc(db(), 'siteSettings/homepage'))).data()?.settings.hero.title.en).toBe('')
    await assertFails(updateDoc(doc(store, 'siteSettings/homepage'), { settings: changed, revision: 2, updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(store, 'siteSettings/homepage')))
  })
})
