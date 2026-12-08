import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, collection, getDocs } from 'firebase/firestore';
import { auth, db } from '@/config/firebase';
import type { UserRole } from '@/context/AuthContext';

interface SignUpForm {
  email: string;
  password: string;
  fullName?: string;
  name?: string;
  clubName?: string;
  phone?: string;
  filiere?: string;
  etablissement?: string;
}

interface UserProfile {
  role?: UserRole;
  [key: string]: unknown;
}

export const authService = {
  async signIn(email: string, password: string) {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return userCredential.user;
  },

  async signUp(form: SignUpForm, role: UserRole) {
    const userCredential = await createUserWithEmailAndPassword(auth, form.email, form.password);
    
    await setDoc(doc(db, 'users', userCredential.user.uid), {
      name: form.fullName || form.name || form.clubName || 'Utilisateur',
      email: form.email,
      role: role,
      phone: form.phone || '',
      filiere: form.filiere || '',
      etablissement: form.etablissement || '',
      status: role === 'merchant' ? 'pending' : 'approved',
      createdAt: new Date().toISOString()
    });

    return userCredential.user;
  },

  async logout() {
    await signOut(auth);
  },

  async sendPasswordReset(email: string) {
    await sendPasswordResetEmail(auth, email);
  },

  // Retrieve all merchants for the admin.
  async getAllMerchants() {
    const querySnapshot = await getDocs(collection(db, 'users'));
    return querySnapshot.docs
      .map(userDoc => ({ uid: userDoc.id, ...userDoc.data() } as UserProfile & { uid: string }))
      .filter(user => user.role === 'merchant');
  }
};