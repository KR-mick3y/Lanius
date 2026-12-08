import { useT } from '../i18n';
import type { EmbeddedHtml } from './embeddedHtml';

export function HtmlFieldSelect({ fields, value, onChange }: {
  fields: EmbeddedHtml[]; value: string; onChange: (value: string) => void;
}) {
  const t = useT();
  return <label className="response-preview-note">{t('detail.htmlField')} {' '}
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{t('detail.originalJson')}</option>
      {fields.map((field) => <option key={field.path} value={field.path}>{field.path === '*' ? t('detail.allHtml') : field.path}</option>)}
    </select>
  </label>;
}
