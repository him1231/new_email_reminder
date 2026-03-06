import { replacePlaceholdersWithSamples } from '@/utils/placeholders';
import styles from './TemplatePreview.module.css';

interface Props {
  subject: string;
  content: string;
}

export function TemplatePreview({ subject, content }: Props) {
  const previewSubject = replacePlaceholdersWithSamples(subject);
  const previewContent = replacePlaceholdersWithSamples(content);

  return (
    <div className={styles.preview}>
      <div className={styles.previewHeader}>
        <span className={styles.label}>Subject:</span>
        <span className={styles.subject}>{previewSubject || <em>No subject</em>}</span>
      </div>
      <div
        className={styles.body}
        dangerouslySetInnerHTML={{ __html: previewContent || '<em>No content</em>' }}
      />
    </div>
  );
}
