// Firebase completo (Firestore + login) para a área do profissional.
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { app, db, configured, EMU } from './db.js';

export { app, db, configured };
export const auth = getAuth(app);
auth.languageCode = 'pt-BR';
if (EMU) connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true });
