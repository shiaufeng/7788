import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  runTransaction, writeBatch, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

// ---------- 工具 ----------

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 去掉容易混淆的 0/O、1/I
function randomCode(len = 6) {
  let s = '';
  for (let i = 0; i < len; i += 1) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

export function isActivityOpen(activity) {
  if (!activity || activity.status !== 'open') return false;
  if (activity.deadline && activity.deadline.toMillis() <= Date.now()) return false;
  return true;
}

export function joinUrl(code) {
  return `${window.location.origin}${window.location.pathname}#/join/${code}`;
}

// ---------- 個人資料 ----------

export async function saveProfile(uid, { name, studentId }) {
  await setDoc(doc(db, 'users', uid), { name: name.trim(), studentId: studentId.trim() }, { merge: true });
}

// ---------- 活動（老師） ----------

/**
 * 建立活動，並產生不重複的活動代碼與初始組別
 * groups: [{ name, capacity }]
 */
export async function createActivity(owner, { title, description, deadline, groups }) {
  const activityRef = doc(collection(db, 'activities'));
  let code = '';

  for (let attempt = 0; attempt < 5 && !code; attempt += 1) {
    const candidate = randomCode();
    const codeRef = doc(db, 'joinCodes', candidate);
    // eslint-disable-next-line no-await-in-loop
    const ok = await runTransaction(db, async (tx) => {
      const snap = await tx.get(codeRef);
      if (snap.exists()) return false;
      tx.set(codeRef, { activityId: activityRef.id, ownerId: owner.uid });
      tx.set(activityRef, {
        title: title.trim(),
        description: (description || '').trim(),
        ownerId: owner.uid,
        ownerName: owner.name || '',
        joinCode: candidate,
        status: 'open',
        deadline: deadline ? Timestamp.fromDate(deadline) : null,
        createdAt: serverTimestamp(),
      });
      return true;
    });
    if (ok) code = candidate;
  }
  if (!code) throw new Error('產生活動代碼失敗，請再試一次');

  if (groups?.length) {
    const batch = writeBatch(db);
    groups.forEach((g, i) => {
      batch.set(doc(collection(db, 'activities', activityRef.id, 'groups')), {
        name: g.name, capacity: g.capacity, memberCount: 0, order: i,
      });
    });
    await batch.commit();
  }
  return activityRef.id;
}

export async function updateActivity(aid, data) {
  await updateDoc(doc(db, 'activities', aid), data);
}

export async function deleteActivity(aid, joinCode) {
  const [groups, members] = await Promise.all([
    getDocs(collection(db, 'activities', aid, 'groups')),
    getDocs(collection(db, 'activities', aid, 'members')),
  ]);
  const batch = writeBatch(db);
  groups.forEach((d) => batch.delete(d.ref));
  members.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'joinCodes', joinCode));
  batch.delete(doc(db, 'activities', aid));
  await batch.commit();
}

// ---------- 組別（老師） ----------

export async function addGroups(aid, groups, startOrder) {
  const batch = writeBatch(db);
  groups.forEach((g, i) => {
    batch.set(doc(collection(db, 'activities', aid, 'groups')), {
      name: g.name, capacity: g.capacity, memberCount: 0, order: startOrder + i,
    });
  });
  await batch.commit();
}

export async function updateGroup(aid, gid, data) {
  await updateDoc(doc(db, 'activities', aid, 'groups', gid), data);
}

export async function deleteGroup(aid, gid) {
  const ref = doc(db, 'activities', aid, 'groups', gid);
  const snap = await getDoc(ref);
  if (snap.exists() && snap.data().memberCount > 0) throw new Error('這組還有成員，請先把成員移出');
  await deleteDoc(ref);
}

// ---------- 成員 ----------

export async function findActivityByCode(code) {
  const snap = await getDoc(doc(db, 'joinCodes', code.trim().toUpperCase()));
  return snap.exists() ? snap.data().activityId : null;
}

/** 學生加入活動（尚未選組） */
export async function joinActivity(aid, activity, user, profile) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'activities', aid, 'members', user.uid), {
    uid: user.uid,
    name: profile.name,
    studentId: profile.studentId,
    email: user.email || '',
    groupId: null,
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', user.uid, 'joined', aid), {
    title: activity.title,
    joinedAt: serverTimestamp(),
  });
  await batch.commit();
}

/** 學生把個人資料（姓名、學號）同步到已加入的活動 */
export async function syncMyMemberInfo(aid, uid, profile) {
  await updateDoc(doc(db, 'activities', aid, 'members', uid), {
    name: profile.name, studentId: profile.studentId, updatedAt: serverTimestamp(),
  });
}

/**
 * 把某位成員移到 newGid（null = 退出組別）
 * 學生自己選組、老師手動移動都用這個函式；用交易避免最後一個名額被兩個人同時搶到
 */
export async function moveMember(aid, uid, newGid, { asOwner = false } = {}) {
  await runTransaction(db, async (tx) => {
    const aSnap = await tx.get(doc(db, 'activities', aid));
    const mRef = doc(db, 'activities', aid, 'members', uid);
    const mSnap = await tx.get(mRef);
    if (!aSnap.exists() || !mSnap.exists()) throw new Error('找不到活動或成員資料');
    if (!asOwner && !isActivityOpen(aSnap.data())) throw new Error('選組已截止或已被老師鎖定');

    const oldGid = mSnap.data().groupId ?? null;
    if (oldGid === newGid) return;

    const oldRef = oldGid ? doc(db, 'activities', aid, 'groups', oldGid) : null;
    const newRef = newGid ? doc(db, 'activities', aid, 'groups', newGid) : null;
    const oldSnap = oldRef ? await tx.get(oldRef) : null;
    const newSnap = newRef ? await tx.get(newRef) : null;

    if (newRef) {
      if (!newSnap.exists()) throw new Error('這個組別已經不存在');
      const g = newSnap.data();
      if (g.memberCount >= g.capacity) throw new Error(`「${g.name}」已額滿`);
    }

    if (oldSnap?.exists()) tx.update(oldRef, { memberCount: Math.max(0, oldSnap.data().memberCount - 1) });
    if (newSnap) tx.update(newRef, { memberCount: newSnap.data().memberCount + 1 });
    tx.update(mRef, { groupId: newGid, updatedAt: serverTimestamp() });
  });
}

/** 老師把成員移出活動 */
export async function removeMember(aid, uid) {
  await runTransaction(db, async (tx) => {
    const mRef = doc(db, 'activities', aid, 'members', uid);
    const mSnap = await tx.get(mRef);
    if (!mSnap.exists()) return;
    const gid = mSnap.data().groupId;
    if (gid) {
      const gRef = doc(db, 'activities', aid, 'groups', gid);
      const gSnap = await tx.get(gRef);
      if (gSnap.exists()) tx.update(gRef, { memberCount: Math.max(0, gSnap.data().memberCount - 1) });
    }
    tx.delete(mRef);
  });
}

/**
 * 自動補位：把未選組的人隨機分進還有名額的組（優先補人數最少的組）
 * 回傳 { assigned, remaining }
 */
export async function autoAssign(aid) {
  const [gSnap, mSnap] = await Promise.all([
    getDocs(collection(db, 'activities', aid, 'groups')),
    getDocs(collection(db, 'activities', aid, 'members')),
  ]);
  const groups = gSnap.docs.map((d) => ({ id: d.id, ...d.data(), count: 0 }));
  const byId = Object.fromEntries(groups.map((g) => [g.id, g]));
  const members = mSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  // 以實際成員重新計算人數
  members.forEach((m) => {
    if (m.groupId && byId[m.groupId]) byId[m.groupId].count += 1;
    else m.groupId = null;
  });

  const unassigned = members.filter((m) => !m.groupId);
  for (let i = unassigned.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [unassigned[i], unassigned[j]] = [unassigned[j], unassigned[i]];
  }

  const batch = writeBatch(db);
  let assigned = 0;
  unassigned.forEach((m) => {
    const open = groups.filter((g) => g.count < g.capacity);
    if (!open.length) return;
    const min = Math.min(...open.map((g) => g.count));
    const candidates = open.filter((g) => g.count === min);
    const g = candidates[Math.floor(Math.random() * candidates.length)];
    g.count += 1;
    assigned += 1;
    batch.update(doc(db, 'activities', aid, 'members', m.id), { groupId: g.id, updatedAt: serverTimestamp() });
  });
  groups.forEach((g) => batch.update(doc(db, 'activities', aid, 'groups', g.id), { memberCount: g.count }));
  await batch.commit();
  return { assigned, remaining: unassigned.length - assigned };
}

// ---------- 匯出 ----------

export function exportCsv(activity, groups, members) {
  const groupName = Object.fromEntries(groups.map((g) => [g.id, g.name]));
  const order = Object.fromEntries(groups.map((g) => [g.id, g.order]));
  const rows = [...members].sort((a, b) => {
    const oa = a.groupId ? order[a.groupId] ?? 9999 : 99999;
    const ob = b.groupId ? order[b.groupId] ?? 9999 : 99999;
    return oa - ob || String(a.studentId).localeCompare(String(b.studentId));
  });
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [['組別', '姓名', '學號', 'Email'].map(esc).join(',')];
  rows.forEach((m) => {
    lines.push([m.groupId ? groupName[m.groupId] : '未分組', m.name, m.studentId, m.email].map(esc).join(','));
  });
  // 加上 BOM，Excel 開啟中文才不會變亂碼
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${activity.title}_分組名單.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
