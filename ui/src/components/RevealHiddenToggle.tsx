import { useEffect, useState } from 'react';
import { getRevealHidden, setRevealHidden } from '../api/client';
import { useT } from '../i18n';
export function RevealHiddenToggle() {
  const t = useT();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    getRevealHidden().then((result) => { if (live) setEnabled(Boolean(result.enabled)); }).catch((e) => { if (live) setError(String(e)); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, []);
  return <label title={t('proxy.revealHiddenHelp')}>
    <input type="checkbox" checked={enabled} disabled={busy} onChange={(event) => {
      setBusy(true); setError('');
      void setRevealHidden(event.target.checked).then((result) => setEnabled(Boolean(result.enabled))).catch((e) => setError(String(e))).finally(() => setBusy(false));
    }} /> {t('proxy.revealHidden')}{error && <span role="alert">{error}</span>}
  </label>;
}
