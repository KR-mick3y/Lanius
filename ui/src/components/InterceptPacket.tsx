import { useState } from 'react';
import { HighlightedEditor } from './SyntaxCode';
import { messageHeaders } from './syntaxLanguage';
import { matchCount } from './searchHighlight';
import { useT } from '../i18n';

export function InterceptPacket({ text, query, onQuery, onChange, readOnly = false, label, displayLabel = label, editorRef, historyKey, onContextMenu }: {
  text: string; query: string; onQuery: (query: string) => void; onChange: (text: string) => void;
  readOnly?: boolean; label: string; displayLabel?: string; editorRef?: React.RefObject<HTMLTextAreaElement | null>; historyKey?: string;
  onContextMenu?: React.MouseEventHandler<HTMLDivElement>;
}) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const count = query ? matchCount(text, query) : 0;
  const active = count ? index % count : 0;
  return <section className="intercept-packet" onContextMenu={onContextMenu}>
    <div className="intercept-packet-search">
      <span>{displayLabel}</span><input type="search" aria-label={t('intercept.packetSearch', { pane: label })}
        placeholder={t('detail.findPlaceholder')} value={query} onChange={(event) => { onQuery(event.target.value); setIndex(0); }} />
      <span>{count ? active + 1 : 0}/{count}</span>
      <button disabled={!count} aria-label={t('detail.findPrevious')} onClick={() => setIndex((active + count - 1) % count)}>↑</button>
      <button disabled={!count} aria-label={t('detail.findNext')} onClick={() => setIndex((active + 1) % count)}>↓</button>
      <button aria-label={t('detail.findClose')} onClick={() => { onQuery(''); setIndex(0); }}>×</button>
    </div>
    <HighlightedEditor className="intercept-editor mono" text={text} headers={messageHeaders(text)}
      onChange={onChange} readOnly={readOnly} label={label} editorRef={editorRef} historyKey={historyKey}
      query={query} activeIndex={count ? active : null} />
  </section>;
}
