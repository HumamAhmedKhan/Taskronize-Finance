
import React, { useState, useContext } from 'react';
import { supabase, loginEmail } from '../lib/supabase';
import { AuthContext } from '../App';
import { LogIn, Loader2 } from 'lucide-react';

const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const auth = useContext(AuthContext);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const { data: signIn, error: signInError } = await supabase.auth.signInWithPassword({
        email: loginEmail(username),
        password,
      });
      if (signInError || !signIn.user) {
        throw new Error('Invalid credentials');
      }

      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('auth_id', signIn.user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (error || !data) {
        await supabase.auth.signOut();
        throw new Error('Invalid credentials');
      }

      auth?.login(data);
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-ink-500 focus:ring-2 focus:ring-ink-100';
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center font-semibold text-white">T</div>
          <span className="text-lg font-semibold tracking-tight text-gray-900">Taskronize</span>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <h1 className="text-xl font-semibold text-gray-900">Sign in</h1>
          <p className="text-sm text-gray-500 mt-1 mb-6">Use the username your administrator gave you.</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="bg-rose-50 text-rose-700 px-3 py-2.5 rounded-lg text-sm border border-rose-100">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-gray-700 mb-1.5">Username</label>
              <input
                id="login-username"
                type="text"
                required
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 bg-ink-600 hover:bg-ink-700 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={16} />}
              <span>{loading ? 'Signing in' : 'Sign in'}</span>
            </button>
          </form>
        </div>
        <p className="text-sm text-gray-500 mt-4">Forgot your password? Ask an administrator to reset it.</p>
      </div>
    </div>
  );
};

export default Login;
