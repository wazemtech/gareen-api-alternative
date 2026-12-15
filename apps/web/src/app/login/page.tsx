'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../lib/api-client';

type AuthResponse = { data?: { token?: string } };

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setWorking(true);
    try {
      const payload = mode === 'register' ? { name, email, password } : { email, password };
      const response = await apiClient.post<AuthResponse>(`/auth/${mode}`, payload);
      const token = response.data.data?.token;
      if (!token) throw new Error('The server did not return a session token.');
      localStorage.setItem('gareen_token', token);
      window.dispatchEvent(new Event('gareen:auth-changed'));
      router.replace('/');
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.message || 'Unable to sign in.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-xl border border-border bg-background p-7">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{mode === 'login' ? 'Sign in to Gareen' : 'Create your Gareen account'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your account controls which WhatsApp instances and messages you can access.</p>
        </div>
        {mode === 'register' && (
          <label className="block text-sm text-foreground">
            Name
            <input required minLength={2} maxLength={50} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-foreground" />
          </label>
        )}
        <label className="block text-sm text-foreground">
          Email
          <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-foreground" />
        </label>
        <label className="block text-sm text-foreground">
          Password
          <input required type="password" minLength={mode === 'register' ? 8 : 1} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-foreground" />
        </label>
        {error && <p role="alert" className="text-sm text-primary">{error}</p>}
        <button disabled={working} type="submit" className="w-full rounded-md bg-primary px-4 py-2 font-medium text-foreground disabled:opacity-50">
          {working ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
        <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} className="w-full text-sm text-secondary-foreground">
          {mode === 'login' ? 'Create an account' : 'Already have an account? Sign in'}
        </button>
      </form>
    </main>
  );
}
