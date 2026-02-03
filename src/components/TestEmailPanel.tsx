// Test panel for sending purchase confirmation emails
// Only shown in development mode

import { useState } from 'react';

interface TestEmailPanelProps {
  onCodeGenerated?: (code: string) => void;
}

export function TestEmailPanel({ onCodeGenerated }: TestEmailPanelProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [plan, setPlan] = useState('lifetime');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    code?: string;
    error?: string;
  } | null>(null);

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, plan }),
      });

      const data = await response.json();
      setResult(data);

      if (data.success && data.code && onCodeGenerated) {
        onCodeGenerated(data.code);
      }
    } catch (error) {
      setResult({ success: false, error: 'Failed to connect to API' });
    } finally {
      setLoading(false);
    }
  };

  // Only show in development
  if (!import.meta.env.DEV) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 w-80 bg-white rounded-lg shadow-xl border border-gray-200 overflow-hidden z-50">
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3">
        <h3 className="text-white font-semibold text-sm flex items-center gap-2">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
          Test Email Panel (Dev Only)
        </h3>
      </div>

      <form onSubmit={handleSendTestEmail} className="p-4 space-y-3">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Recipient Email *
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="test@example.com"
            required
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Customer Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Plan Type
          </label>
          <select
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          >
            <option value="demo">Demo (7 days)</option>
            <option value="standard">Standard (1 year)</option>
            <option value="lifetime">Lifetime</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading || !email}
          className="w-full py-2 px-4 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-md transition-colors"
        >
          {loading ? 'Sending...' : 'Send Test Email'}
        </button>
      </form>

      {result && (
        <div className={`px-4 py-3 border-t ${result.success ? 'bg-green-50' : 'bg-red-50'}`}>
          {result.success ? (
            <div className="space-y-2">
              <p className="text-green-700 text-sm font-medium">Email sent!</p>
              {result.code && (
                <div className="bg-white p-2 rounded border border-green-200">
                  <p className="text-xs text-gray-500">Generated Code:</p>
                  <p className="font-mono font-bold text-green-700">{result.code}</p>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(result.code!);
                    }}
                    className="text-xs text-purple-600 hover:underline mt-1"
                  >
                    Copy to clipboard
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-red-700 text-sm">{result.error}</p>
          )}
        </div>
      )}

      <div className="px-4 py-2 bg-gray-50 border-t">
        <p className="text-xs text-gray-500">
          Configure SendGrid API key in .env to send real emails
        </p>
      </div>
    </div>
  );
}
