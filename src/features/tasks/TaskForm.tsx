import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import Select from 'react-select';
import { getGroupTaskById, createGroupTask, updateGroupTask } from '@/services/firestore/tasks';
import { getStaffGroups } from '@/services/firestore/staffGroups';
import type { GroupTaskFormValues, OffsetUnit } from '@/types/task';
import { STAFF_DATE_FIELDS } from '@/types/task';
import type { StaffGroup } from '@/types/staffGroup';
import styles from './TaskForm.module.css';

interface FormValues {
  name: string;
  description: string;
  staffGroupId: string;
  dueType: 'fixed' | 'depend';
  fixDueDate: string;
  staffField: string;
  offset: string;
  unit: OffsetUnit;
}

const UNIT_OPTIONS: { value: OffsetUnit; label: string }[] = [
  { value: 'day', label: 'Day(s)' },
  { value: 'week', label: 'Week(s)' },
  { value: 'month', label: 'Month(s)' },
  { value: 'year', label: 'Year(s)' },
];

const schema = Yup.object({
  name: Yup.string().trim().required('Task name is required'),
  description: Yup.string(),
  staffGroupId: Yup.string().required('Staff group is required'),
  dueType: Yup.string().oneOf(['fixed', 'depend']).required(),
  fixDueDate: Yup.string().when('dueType', {
    is: 'fixed',
    then: (s) => s.required('Fixed due date is required').matches(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD'),
    otherwise: (s) => s,
  }),
  staffField: Yup.string().when('dueType', {
    is: 'depend',
    then: (s) => s.required('Staff date field is required'),
    otherwise: (s) => s,
  }),
  offset: Yup.number().when('dueType', {
    is: 'depend',
    then: (s) => s.typeError('Must be a number').required('Offset is required'),
    otherwise: (s) => s,
  }),
  unit: Yup.string().oneOf(['day', 'week', 'month', 'year']),
});

export function TaskForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [groups, setGroups] = useState<StaffGroup[]>([]);
  const [initialValues, setInitialValues] = useState<FormValues>({
    name: '',
    description: '',
    staffGroupId: '',
    dueType: 'fixed',
    fixDueDate: '',
    staffField: STAFF_DATE_FIELDS[0],
    offset: '0',
    unit: 'day',
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loaders: Promise<unknown>[] = [getStaffGroups().then(setGroups)];
    if (isEdit && id) {
      loaders.push(
        getGroupTaskById(id).then((t) => {
          if (!t) { setLoadError('Task not found'); return; }
          setInitialValues({
            name: t.name,
            description: t.description,
            staffGroupId: t.staffGroupId,
            dueType: t.dueType,
            fixDueDate: t.fixDueDate ? t.fixDueDate.toDate().toISOString().split('T')[0] : '',
            staffField: t.staffField ?? STAFF_DATE_FIELDS[0],
            offset: String(t.offset ?? 0),
            unit: t.unit ?? 'day',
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
    const payload: GroupTaskFormValues = {
      name: values.name.trim(),
      description: values.description.trim(),
      staffGroupId: values.staffGroupId,
      dueType: values.dueType,
    };
    if (values.dueType === 'fixed') {
      payload.fixDueDate = values.fixDueDate;
    } else {
      payload.staffField = values.staffField as typeof STAFF_DATE_FIELDS[number];
      payload.offset = Number(values.offset);
      payload.unit = values.unit;
    }
    try {
      if (isEdit && id) {
        await updateGroupTask(id, payload);
      } else {
        await createGroupTask(payload);
      }
      navigate('/tasks');
      toast.success(isEdit ? 'Task updated' : 'Task created');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      toast.error(msg);
      setFieldError('name', msg);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;
  if (loadError) return <div className={styles.page}><p className={styles.errorBanner}>{loadError}</p></div>;

  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }));
  const staffFieldOptions = STAFF_DATE_FIELDS.map((f) => ({ value: f, label: f }));

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{isEdit ? 'Edit Task' : 'New Task'}</h1>
      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit} enableReinitialize>
        {({ errors, touched, values, setFieldValue, isSubmitting }) => (
          <Form className={styles.form} noValidate>
            <div className={styles.field}>
              <label htmlFor="name" className={styles.label}>Task Name *</label>
              <Field id="name" name="name" className={styles.input} />
              {touched.name && errors.name && <p className={styles.fieldError}>{errors.name}</p>}
            </div>

            <div className={styles.field}>
              <label htmlFor="description" className={styles.label}>Description</label>
              <Field as="textarea" id="description" name="description" rows={3} className={styles.textarea} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Staff Group *</label>
              <Select
                inputId="staffGroupId"
                options={groupOptions}
                value={groupOptions.find((o) => o.value === values.staffGroupId) ?? null}
                onChange={(opt) => setFieldValue('staffGroupId', opt?.value ?? '')}
                placeholder="Select group…"
                isClearable
              />
              {touched.staffGroupId && errors.staffGroupId && <p className={styles.fieldError}>{errors.staffGroupId}</p>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Due Type *</label>
              <div className={styles.radioGroup}>
                {(['fixed', 'depend'] as const).map((t) => (
                  <label key={t} className={styles.radioLabel}>
                    <Field type="radio" name="dueType" value={t} />
                    {t === 'fixed' ? 'Fixed date' : 'Relative to staff date field'}
                  </label>
                ))}
              </div>
            </div>

            {values.dueType === 'fixed' && (
              <div className={styles.field}>
                <label htmlFor="fixDueDate" className={styles.label}>Fixed Due Date *</label>
                <Field id="fixDueDate" name="fixDueDate" type="date" className={styles.input} />
                {touched.fixDueDate && errors.fixDueDate && <p className={styles.fieldError}>{errors.fixDueDate}</p>}
              </div>
            )}

            {values.dueType === 'depend' && (
              <>
                <div className={styles.field}>
                  <label className={styles.label}>Staff Date Field *</label>
                  <Select
                    inputId="staffField"
                    options={staffFieldOptions}
                    value={staffFieldOptions.find((o) => o.value === values.staffField) ?? null}
                    onChange={(opt) => setFieldValue('staffField', opt?.value ?? '')}
                    placeholder="Select field…"
                  />
                  {touched.staffField && errors.staffField && <p className={styles.fieldError}>{errors.staffField}</p>}
                </div>

                <div className={styles.row}>
                  <div className={styles.field}>
                    <label htmlFor="offset" className={styles.label}>Offset (negative = before) *</label>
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
              </>
            )}

            <div className={styles.formActions}>
              <button type="button" className={styles.cancelBtn} onClick={() => navigate('/tasks')}>
                Cancel
              </button>
              <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
                {isSubmitting ? 'Saving…' : 'Save'}
              </button>
            </div>
          </Form>
        )}
      </Formik>
    </div>
  );
}
