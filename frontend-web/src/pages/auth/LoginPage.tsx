import { useState, type SyntheticEvent } from 'react';
import { Button } from '@/components/Button';
import { useAuth } from '@/context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      // La redirection est gérée par le routeur
    } catch (err: unknown) {
      const errorCode = typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined;
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error("Erreur exacte Firebase :", errorCode, errorMessage);
      if (errorCode === 'auth/invalid-credential' || errorCode === 'auth/user-not-found' || errorCode === 'auth/wrong-password') {
        setError("Email ou mot de passe incorrect. (Avez-vous créé ce compte dans l'émulateur sur localhost:4000 ?)");
      } else {
        setError("Une erreur est survenue lors de la connexion.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F1E7] p-4">
      <div className="w-full max-w-md bg-white p-8 rounded-3xl border border-[#E9C98B] shadow-sm">
        <h1 className="text-2xl font-extrabold text-stone-900 mb-6 text-center">Connexion</h1>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-xl text-sm font-bold">
              {error}
            </div>
          )}
          
          <div>
            <label htmlFor="email-input" className="block text-sm font-bold text-stone-700 mb-1">
              Adresse email
            </label>
            <input 
              id="email-input"
              name="email"
              type="email" 
              value={email} 
              onChange={e => setEmail(e.target.value)} 
              className="w-full px-4 py-3 border border-stone-300 rounded-xl outline-none focus:border-[#A84F32]" 
              required
            />
          </div>
          
          <div>
            <label htmlFor="password-input" className="block text-sm font-bold text-stone-700 mb-1">
              Mot de passe
            </label>
            <input 
              id="password-input"
              name="password"
              type="password" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              className="w-full px-4 py-3 border border-stone-300 rounded-xl outline-none focus:border-[#A84F32]" 
              required
            />
          </div>
          
          <Button type="submit" disabled={loading} className="w-full bg-[#A84F32] hover:bg-[#8E4128] text-white py-3">
            {loading ? 'Connexion...' : 'Se connecter'}
          </Button>
        </form>
      </div>
    </div>
  );
}