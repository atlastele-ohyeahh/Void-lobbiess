import { Router } from 'express';
import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { profileUpdateSchema } from '@void/shared';
import { adminAuth, db } from '../../lib/firebaseAdmin.js';
import { validateImageDataUrl } from '../../lib/image.js';
import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { notFound } from '../../lib/errors.js';
import { serialize } from '../../lib/serialize.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

/** Only displayName and themePref are editable. Role, stats, ffUid, teamId and banned are server-owned. */
usersRouter.patch('/me', validateBody(profileUpdateSchema), async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = req.body as z.infer<typeof profileUpdateSchema>;
    const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    const batch = db.batch();
    if (body.themePref) update.themePref = body.themePref;
    if (body.displayName) {
      update.displayName = body.displayName;
      update.displayNameLower = body.displayName.toLowerCase();
      batch.set(db.doc(`users/${uid}/public/profile`), { displayName: body.displayName }, { merge: true });
    }
    batch.set(db.doc(`users/${uid}`), update, { merge: true });
    await batch.commit();
    if (body.displayName) await adminAuth.updateUser(uid, { displayName: body.displayName });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

const avatarSchema = z.object({ image: z.string().max(40_000) });

/** The browser shrinks the picture to 160x160 and sends it as a data URL. The server validates type and size. */
usersRouter.put('/me/avatar', validateBody(avatarSchema), async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const url = validateImageDataUrl((req.body as z.infer<typeof avatarSchema>).image);
    const batch = db.batch();
    batch.set(db.doc(`users/${uid}`), { photoURL: url, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    batch.set(db.doc(`users/${uid}/public/profile`), { photoURL: url }, { merge: true });
    await batch.commit();
    res.json({ ok: true });
  } catch (e) { next(e); }
});

usersRouter.get('/:id/public', async (req, res, next) => {
  try {
    const snap = await db.doc(`users/${String(req.params.id)}/public/profile`).get();
    if (!snap.exists) throw notFound('Player not found');
    res.json({ uid: snap.ref.parent.parent!.id, ...serialize(snap.data()) });
  } catch (e) { next(e); }
});
