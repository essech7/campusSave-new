import { useState, useEffect, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/config/firebase';
import { AuthContext, type AuthUser, type AuthStatus, type UserRole } from './AuthContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        let role: UserRole = 'student';
        let name = 'Utilisateur';
        let phone = '';
        let filiere = '';
        let etablissement = '';

        if (userDoc.exists()) {
          const data = userDoc.data();
          role = data.role || 'student';
          name = data.name || 'Utilisateur';
          phone = data.phone || '';
          filiere = data.filiere || '';
          etablissement = data.etablissement || '';
        }

        setUser({ uid: firebaseUser.uid, email: firebaseUser.email, role, name, phone, filiere, etablissement });
        setStatus('authenticated');
      } else {
        setUser(null);
        setStatus('unauthenticated');
      }
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, status, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}