import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const LONGITUD_CODIGO = 8;

export function generarCodigo(longitud = LONGITUD_CODIGO) {
  const bytes = new Uint32Array(longitud);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < longitud; i += 1) {
      bytes[i] = Math.floor(Math.random() * 0xffffffff);
    }
  }
  let codigo = '';
  for (let i = 0; i < longitud; i += 1) {
    codigo += ALFABETO[bytes[i] % ALFABETO.length];
  }
  return codigo;
}

async function generarCodigoUnico() {
  for (let intento = 0; intento < 12; intento += 1) {
    const codigo = generarCodigo();
    const existente = await getDoc(doc(db, 'familyInvites', codigo));
    if (!existente.exists()) return codigo;
  }
  throw new Error('No se pudo generar un código de invitación. Inténtalo de nuevo.');
}

async function borrarInvitacion(codigo) {
  if (!codigo) return;
  try {
    await deleteDoc(doc(db, 'familyInvites', String(codigo).trim().toUpperCase()));
  } catch (error) {
    console.warn('No se pudo eliminar el código anterior:', error);
  }
}

export async function asegurarInvitacion({ familyId, adminId, inviteCode }) {
  if (!familyId || !adminId || !inviteCode) return;
  const limpio = String(inviteCode).trim().toUpperCase();
  try {
    const ref = doc(db, 'familyInvites', limpio);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        familyId,
        adminId,
        createdAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.warn('No se pudo sincronizar el índice de invitación:', error);
  }
}

async function compartirMascotasConFamilia(uid, familyId) {
  const propias = await getDocs(query(collection(db, 'pets'), where('userId', '==', uid)));
  await Promise.all(
    propias.docs.map((documento) => updateDoc(documento.ref, { familyId }))
  );
}

async function desvincularMascotas(uid, familyId = null) {
  const consulta = familyId
    ? query(collection(db, 'pets'), where('familyId', '==', familyId))
    : query(collection(db, 'pets'), where('userId', '==', uid));
  const snapshot = await getDocs(consulta);
  const delMiembro = snapshot.docs.filter((documento) => documento.data().userId === uid);
  await Promise.all(
    delMiembro.map((documento) => updateDoc(documento.ref, { familyId: uid }))
  );
}

export async function cargarFamilia(familyId) {
  if (!familyId) return null;
  const snapshot = await getDoc(doc(db, 'families', familyId));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() };
}

export async function crearFamilia({ uid, nombre, email }) {
  const inviteCode = await generarCodigoUnico();
  const familyRef = doc(collection(db, 'families'));
  const ahora = new Date().toISOString();
  const miembro = {
    uid,
    name: nombre || email || 'Administrador',
    email: email || '',
    role: 'admin',
    joinedAt: ahora,
  };

  await setDoc(familyRef, {
    adminId: uid,
    inviteCode,
    members: [miembro],
    memberIds: [uid],
    createdAt: ahora,
  });

  await setDoc(doc(db, 'familyInvites', inviteCode), {
    familyId: familyRef.id,
    adminId: uid,
    createdAt: ahora,
  });

  await updateDoc(doc(db, 'users', uid), { familyId: familyRef.id });
  await compartirMascotasConFamilia(uid, familyRef.id);

  return { id: familyRef.id, inviteCode };
}

export async function unirseAFamilia({ uid, nombre, email, codigo }) {
  const limpio = String(codigo || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!limpio) throw new Error('Escribe el código de invitación.');

  const inviteSnap = await getDoc(doc(db, 'familyInvites', limpio));
  if (!inviteSnap.exists()) {
    throw new Error('El código de invitación no existe o ya venció.');
  }

  const { familyId } = inviteSnap.data();
  if (!familyId) {
    throw new Error('El código de invitación no es válido.');
  }

  const nuevoMiembro = {
    uid,
    name: nombre || email || 'Integrante',
    email: email || '',
    role: 'member',
    joinedAt: new Date().toISOString(),
  };

  try {
    await updateDoc(doc(db, 'families', familyId), {
      members: arrayUnion(nuevoMiembro),
      memberIds: arrayUnion(uid),
      joinProof: `${limpio}:${uid}`,
    });
  } catch (error) {
    if (error?.code === 'permission-denied') {
      throw new Error('El código ya no es válido o ya perteneces a una familia.');
    }
    throw error;
  }

  await updateDoc(doc(db, 'users', uid), { familyId });
  await compartirMascotasConFamilia(uid, familyId);

  return { id: familyId, inviteCode: limpio };
}

export async function regenerarCodigo(familyId, { uid, codigoAnterior } = {}) {
  const inviteCode = await generarCodigoUnico();
  const ahora = new Date().toISOString();
  await updateDoc(doc(db, 'families', familyId), { inviteCode });
  await setDoc(doc(db, 'familyInvites', inviteCode), {
    familyId,
    adminId: uid || '',
    createdAt: ahora,
  });
  if (codigoAnterior && codigoAnterior !== inviteCode) {
    await borrarInvitacion(codigoAnterior);
  }
  return inviteCode;
}

async function quitarMiembro(familyId, memberUid) {
  const ref = doc(db, 'families', familyId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) throw new Error('La familia ya no existe.');
  const familia = snapshot.data();
  const miembros = (familia.members || []).filter((m) => m.uid !== memberUid);

  await updateDoc(ref, {
    members: miembros,
    memberIds: miembros.map((m) => m.uid),
  });
  await updateDoc(doc(db, 'users', memberUid), { familyId: null });
  await desvincularMascotas(memberUid, familyId);
}

export async function expulsarMiembro(familyId, memberUid) {
  await quitarMiembro(familyId, memberUid);
}

export async function salirDeFamilia({ familyId, uid }) {
  const ref = doc(db, 'families', familyId);
  const snapshot = await getDoc(ref);

  if (snapshot.exists()) {
    const familia = snapshot.data();
    const miembros = familia.members || [];
    const restantes = miembros.filter((m) => m.uid !== uid);

    if (restantes.length === 0) {
      await borrarInvitacion(familia.inviteCode);
      await deleteDoc(ref);
    } else if (familia.adminId === uid) {
      const nuevoAdmin = restantes[0];
      const actualizados = restantes.map((m) =>
        m.uid === nuevoAdmin.uid ? { ...m, role: 'admin' } : m
      );
      await updateDoc(ref, {
        adminId: nuevoAdmin.uid,
        members: actualizados,
        memberIds: actualizados.map((m) => m.uid),
      });
    } else {
      await updateDoc(ref, {
        members: restantes,
        memberIds: restantes.map((m) => m.uid),
      });
    }
  }

  await updateDoc(doc(db, 'users', uid), { familyId: null });
  await desvincularMascotas(uid);
}
