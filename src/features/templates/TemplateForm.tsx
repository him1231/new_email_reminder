import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  getEmailTemplateById,
  createEmailTemplate,
  updateEmailTemplate,
} from '@/services/firestore/templates';
import type { EmailTemplateFormValues } from '@/types/template';
import { PLACEHOLDERS } from '@/utils/placeholders';
import { TemplatePreview } from './TemplatePreview';
import styles from './TemplateForm.module.css';

interface FormValues {
  subject: string;
}

const schema = Yup.object({
  subject: Yup.string().trim().required('Subject is required'),
});

type ActiveField = 'subject' | 'content';

export function TemplateForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [initialContent, setInitialContent] = useState('');
  const [initialValues, setInitialValues] = useState<FormValues>({ subject: '' });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeField, setActiveField] = useState<ActiveField>('subject');
  const subjectRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [StarterKit],
    content: initialContent,
  });

  useEffect(() => {
    if (!isEdit) { setLoading(false); return; }
    getEmailTemplateById(id!).then((t) => {
      if (!t) { setLoadError('Template not found'); return; }
      setInitialValues({ subject: t.subject });
      setInitialContent(t.content);
      editor?.commands.setContent(t.content);
    })
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit, editor]);

  function insertPlaceholder(tag: string) {
    if (activeField === 'subject' && subjectRef.current) {
      const el = subjectRef.current;
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      const newValue = el.value.slice(0, start) + tag + el.value.slice(end);
      // Formik field value update via synthetic event
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype, 'value',
      )?.set;
      nativeInputValueSetter?.call(el, newValue);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(() => el.setSelectionRange(start + tag.length, start + tag.length), 0);
    } else if (activeField === 'content' && editor) {
      editor.chain().focus().insertContent(tag).run();
    }
  }

  async function handleSubmit(
    values: FormValues,
    { setFieldError }: { setFieldError: (f: string, m: string) => void },
  ) {
    const content = editor?.getHTML() ?? '';
    const payload: EmailTemplateFormValues = {
      subject: values.subject.trim(),
      content,
    };
    try {
      if (isEdit && id) {
        await updateEmailTemplate(id, payload);
      } else {
        await createEmailTemplate(payload);
      }
      navigate('/templates');
      toast.success(isEdit ? 'Template updated' : 'Template created');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      toast.error(msg);
      setFieldError('subject', msg);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;
  if (loadError) return <div className={styles.page}><p className={styles.errorBanner}>{loadError}</p></div>;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{isEdit ? 'Edit Template' : 'New Template'}</h1>
      <div className={styles.layout}>
        <Formik initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit} enableReinitialize>
          {({ errors, touched, isSubmitting, values }) => (
            <Form className={styles.form} noValidate>
              {/* Placeholder toolbar */}
              <div className={styles.placeholderBar}>
                <span className={styles.placeholderBarLabel}>Insert placeholder:</span>
                {PLACEHOLDERS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className={styles.placeholderBtn}
                    title={p.label}
                    onMouseDown={(e) => {
                      e.preventDefault(); // keep focus in active field
                      insertPlaceholder(p.key);
                    }}
                  >
                    {p.key}
                  </button>
                ))}
              </div>

              <div className={styles.field}>
                <label htmlFor="subject" className={styles.label}>Subject *</label>
                <Field
                  id="subject"
                  name="subject"
                  innerRef={subjectRef}
                  className={`${styles.input} ${activeField === 'subject' ? styles.activeInput : ''}`}
                  onFocus={() => setActiveField('subject')}
                />
                {touched.subject && errors.subject && <p className={styles.fieldError}>{errors.subject}</p>}
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Content *</label>
                <div
                  className={`${styles.editorWrapper} ${activeField === 'content' ? styles.activeInput : ''}`}
                  onFocus={() => setActiveField('content')}
                >
                  <div className={styles.editorToolbar}>
                    {[
                      { cmd: () => editor?.chain().focus().toggleBold().run(), label: 'B', title: 'Bold' },
                      { cmd: () => editor?.chain().focus().toggleItalic().run(), label: 'I', title: 'Italic' },
                      { cmd: () => editor?.chain().focus().toggleBulletList().run(), label: '•', title: 'Bullet list' },
                      { cmd: () => editor?.chain().focus().toggleOrderedList().run(), label: '1.', title: 'Numbered list' },
                    ].map(({ cmd, label, title }) => (
                      <button key={title} type="button" title={title} className={styles.toolbarBtn}
                        onMouseDown={(e) => { e.preventDefault(); cmd(); }}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <EditorContent editor={editor} className={styles.editor} />
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => navigate('/templates')}>
                  Cancel
                </button>
                <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
                  {isSubmitting ? 'Saving…' : 'Save'}
                </button>
              </div>

              {/* Live preview pane */}
              <div className={styles.previewSection}>
                <h2 className={styles.previewTitle}>Preview</h2>
                <TemplatePreview
                  subject={values.subject}
                  content={editor?.getHTML() ?? ''}
                />
              </div>
            </Form>
          )}
        </Formik>
      </div>
    </div>
  );
}
