import { useRef, useState } from 'react';
import { identifyHash } from '../api/client';
import { useT } from '../i18n';

export function HashIdentifier({ input }: { input: string }) {
  const t = useT();
  const generation = useRef(0);
  const [result, setResult] = useState<{ input: string; names: string[]; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    const id = ++generation.current;
    setBusy(true);
    try {
      const data = await identifyHash(input.trim());
      if (id === generation.current) setResult({ input, names: data.candidates.map((item) => item.name) });
    } catch (error) {
      if (id === generation.current) setResult({ input, names: [], error: String(error) });
    } finally { if (id === generation.current) setBusy(false); }
  };
  return <section>
    <button disabled={busy || !input.trim() || input.length > 4096} onClick={() => void run()}>{t('decoder.identifyHash')}</button>
    {result?.input === input && <div role="status">
      <p>{result.error ?? t('decoder.hashCandidates')}</p>
      {!result.error && (result.names.length ? <ul>{result.names.map((name, i) => <li key={`${name}-${i}`}>{name}</li>)}</ul> : <p>{t('decoder.hashNone')}</p>)}
    </div>}
  </section>;
}
