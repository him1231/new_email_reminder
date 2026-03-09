import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import Select from 'react-select';
import { getRuleById, createRule, updateRule } from '@/services/firestore/rules';
import { getEmailTemplates } from '@/services/firestore/templates';
import { getStaff } from '@/services/firestore/staff';
import { getGroupTasks } from '@/services/firestore/tasks';
import type { RuleFormValues } from '@/types/rule';
import type { EmailTemplate } from '@/types/template';
import type { Staff } from '@/types/staff';
import type { GroupTask, OffsetUnit } from '@/types/task';
import { STAFF_DATE_FIELDS } from '@/types/task';
import { VALID_PLACEHOLDER_KEYS } from '@/utils/placeholders';
import styles from './RuleForm.module.css';

interface FormValues {
  name: string;
  trigger: 'staff' | 'task';
  targetId: string;
  dateField: string;
  offset: string;
  unit: OffsetUnit;
  templateId: string;
  cc: string;
  bcc: string;
  isEnabled: boolean;
}

const UNIT_OPTIONS: { value: OffsetUnit; label: string }[] = [
  { value: 'day', label: 'Day(s)' },
  { value: 'week', label: 'Week(s)' },
  { value: 'month', label: 'Month(s)' },
  { value: 'year', label: 'Year(s)' },
];

const TASK_DATE_FIELDS = ['dueDate'];

const schema = Yup.object({
  name: Yup.string().trim().required('Rule name is required'),
  trigger: Yup.string().oneOf(['staff', 'task']).required(),
  targetId: Yup.string().required('Target is required'),
  dateField: Yup.string().required('Date field is required'),
  offset: Yup.number().typeError('Must be a number').required('Offset is required'),
  unit: Yup.string().oneOf(['day', 'week', 'month', 'year']).required(),
  templateId: Yup.string().required('Template is required'),
  cc: Yup.string().test('valid-emails', 'CC contains an invalid email address', (value) => {
    if (!value?.trim()) return true;
    return value.split(',').map((e) => e.trim()).every((e) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  }),
  bcc: Yup.string().test('valid-emails', 'BCC contains an invalid email address', (value) => {
    if (!value?.trim()) return true;
    return value.split(',').map((e) => e.trim()).every((e) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  }),
  isEnabled: Yup.boolean().required(),
});

export function RuleForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [initialValues, setInitialValues] = useState<FormValues>({
    name: '',
    trigger: 'staff',
    targetId: 'all',
    dateField: STAFF_DATE_FIELDS[0],
    offset: '0',
    unit: 'day',
    templateId: '',
    cc: '',
    bcc: '',
    isEnabled: true,
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loaders: Promise<unknown>[] = [
      getEmailTemplates().then(setTemplates),
      getStaff().then(setStaff),
      getGroupTasks().then(setTasks),
    ];
    if (isEdit && id) {
      loaders.push(
        getRuleById(id).then((r) => {
          if (!r) { setLoadError('Rule not found'); return; }
          setInitialValues({
            name: r.name,
            trigger: r.trigger,
            targetId: r.targetId,
            dateField: r.dateField,
            offset: String(r.offset),
            unit: r.unit,
            templateId: r.templateId,
            cc: r.cc ?? '',
            bcc: r.bcc ?? '',
            isEnabled: r.isEnabled ?? true,
          });
        }),
      );
    }
    Promise.all(loaders)
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  async function handleSubmit(
    values: FormValues,
    { setFieldError }: { setFieldError: (f: string, m: string) => void },
  ) {
    const payload: RuleFormValues = {
      name: values.name.trim(),
      trigger: values.trigger,
      targetId: values.targetId,
      dateField: values.dateField,
      offset: Number(values.offset),
      unit: values.unit,
      templateId: values.templateId,
      cc: values.cc.trim() || undefined,
      bcc: values.bcc.trim() || undefined,
      isEnabled: values.isEnabled,
    };
    try {
      if (isEdit && id) {
        await updateRule(id, payload);
      } else {
        await createRule(payload);
      }
      navigate('/rules');
      toast.success(isEdit ? 'Rule updated' : 'Rule created');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      toast.error(msg);
      setFieldError('name', msg);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;
  if (loadError) return <div className={styles.page}><p className={styles.errorBanner}>{loadError}</p></div>;

  const templateOptions = templates.map((t) => ({ value: t.id, label: t.subject }));

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{isEdit ? 'Edit Rule' : 'New Rule'}</h1>
      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit} enableReinitialize>
        {({ errors, touched, values, setFieldValue, isSubmitting }) => {
          const triggerIsStaff = values.trigger === 'staff';
          const targetOptions = [
            { value: 'all', label: triggerIsStaff ? 'All staff' : 'All tasks' },
            ...(triggerIsStaff
              ? staff.map((s) => ({ value: s.id, label: s.fullName }))
              : tasks.map((t) => ({ value: t.id, label: t.name }))),
          ];
          const dateFieldOptions = (triggerIsStaff ? STAFF_DATE_FIELDS : TASK_DATE_FIELDS).map(
            (f) => ({ value: f, label: f }),
          );
          const selectedTemplate = templates.find((t) => t.id === values.templateId);
          const unknownPlaceholders = selectedTemplate
            ? [...(selectedTemplate.subject + ' ' + selectedTemplate.content).matchAll(/\{\{(\w+)\}\}/g)]
                .map((m) => m[1])
                .filter((key, i, arr) => arr.indexOf(key) === i && !VALID_PLACEHOLDER_KEYS.has(key))
            : [];

          return (
            <Form className={styles.form} noValidate>
              <div className={styles.field}>
                <label htmlFor="name" className={styles.label}>Rule Name *</label>
                <Field id="name" name="name" className={styles.input} />
                {touched.name && errors.name && <p className={styles.fieldError}>{errors.name}</p>}
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Trigger *</label>
                <div className={styles.radioGroup}>
                  {(['staff', 'task'] as const).map((t) => (
                    <label key={t} className={styles.radioLabel}>
                      <Field
                        type="radio"
                        name="trigger"
                        value={t}
                        onChange={() => {
                          setFieldValue('trigger', t);
                          setFieldValue('targetId', 'all');
                          setFieldValue('dateField', t === 'staff' ? STAFF_DATE_FIELDS[0] : TASK_DATE_FIELDS[0]);
                        }}
                      />
                      {t === 'staff' ? 'Staff date field' : 'Task due date'}
                    </label>
                  ))}
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Target *</label>
                <Select
                  inputId="targetId"
                  options={targetOptions}
                  value={targetOptions.find((o) => o.value === values.targetId) ?? null}
                  onChange={(opt) => setFieldValue('targetId', opt?.value ?? 'all')}
                  placeholder="Select target…"
                />
                {touched.targetId && errors.targetId && <p className={styles.fieldError}>{errors.targetId}</p>}
              </div>

              <div className={styles.row}>
                {triggerIsStaff && (
                  <div className={styles.field}>
                    <label className={styles.label}>Date Field *</label>
                    <Select
                      inputId="dateField"
                      options={dateFieldOptions}
                      value={dateFieldOptions.find((o) => o.value === values.dateField) ?? null}
                      onChange={(opt) => setFieldValue('dateField', opt?.value ?? '')}
                      placeholder="Select field…"
                    />
                    {touched.dateField && errors.dateField && <p className={styles.fieldError}>{errors.dateField}</p>}
                  </div>
                )}

                <div className={styles.field}>
                  <label htmlFor="offset" className={styles.label}>Offset (negative = before)</label>
                  <Field id="offset" name="offset" type="number" className={styles.input} />
                  {touched.offset && errors.offset && <p className={styles.fieldError}>{String(errors.offset)}</p>}
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>Unit *</label>
                  <Select
                    inputId="unit"
                    options={UNIT_OPTIONS}
                    value={UNIT_OPTIONS.find((o) => o.value === values.unit) ?? null}
                    onChange={(opt) => setFieldValue('unit', opt?.value ?? 'day')}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Email Template *</label>
                <Select
                  inputId="templateId"
                  options={templateOptions}
                  value={templateOptions.find((o) => o.value === values.templateId) ?? null}
                  onChange={(opt) => setFieldValue('templateId', opt?.value ?? '')}
                  placeholder="Select template…"
                />
                {touched.templateId && errors.templateId && <p className={styles.fieldError}>{errors.templateId}</p>}
                {unknownPlaceholders.length > 0 && (
                  <p className={styles.placeholderWarning}>
                    ⚠️ Unknown placeholder(s): {unknownPlaceholders.map((k) => `{{${k}}}`).join(', ')}. These will not be replaced at send time.
                  </p>
                )}
              </div>

              <div className={styles.row}>
                <div className={styles.field}>
                  <label htmlFor="cc" className={styles.label}>CC (comma-separated emails)</label>
                  <Field id="cc" name="cc" className={styles.input} placeholder="cc@example.com, ..." />
                  {touched.cc && errors.cc && <p className={styles.fieldError}>{errors.cc}</p>}
                </div>
                <div className={styles.field}>
                  <label htmlFor="bcc" className={styles.label}>BCC (comma-separated emails)</label>
                  <Field id="bcc" name="bcc" className={styles.input} placeholder="bcc@example.com, ..." />
                  {touched.bcc && errors.bcc && <p className={styles.fieldError}>{errors.bcc}</p>}
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.checkboxLabel}>
                  <Field type="checkbox" name="isEnabled" />
                  {' '}Enable this rule (disabled rules are skipped during email generation)
                </label>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => navigate('/rules')}>
                  Cancel
                </button>
                <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
                  {isSubmitting ? 'Saving…' : 'Save'}
                </button>
              </div>
            </Form>
          );
        }}
      </Formik>
    </div>
  );
}
