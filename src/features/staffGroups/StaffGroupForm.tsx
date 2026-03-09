import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import Select from 'react-select';
import {
  getStaffGroups,
  createStaffGroup,
  updateStaffGroup,
  getDescendantIds,
} from '@/services/firestore/staffGroups';
import type { StaffGroup, StaffGroupFormValues } from '@/types/staffGroup';
import styles from './StaffGroupForm.module.css';

interface FormValues {
  name: string;
  description: string;
  parentId: string;
}

const schema = Yup.object({
  name: Yup.string().trim().required('Name is required'),
  description: Yup.string(),
  parentId: Yup.string(),
});

export function StaffGroupForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [allGroups, setAllGroups] = useState<StaffGroup[]>([]);
  const [initialValues, setInitialValues] = useState<FormValues>({
    name: '',
    description: '',
    parentId: '',
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStaffGroups()
      .then((groups) => {
        setAllGroups(groups);
        if (isEdit) {
          const group = groups.find((g) => g.id === id);
          if (group) {
            setInitialValues({
              name: group.name,
              description: group.description ?? '',
              parentId: group.parentId ?? '',
            });
          } else {
            setLoadError('Staff group not found');
          }
        }
      })
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  async function handleSubmit(values: FormValues, { setFieldError }: { setFieldError: (field: string, message: string) => void }) {
    const payload: StaffGroupFormValues = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      parentId: values.parentId || null,
    };
    try {
      if (isEdit && id) {
        await updateStaffGroup(id, payload);
      } else {
        await createStaffGroup(payload);
      }
      navigate('/staff-groups');
      toast.success(isEdit ? 'Staff group updated' : 'Staff group created');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      toast.error(msg);
      setFieldError('name', msg);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;
  if (loadError) return <div className={styles.page}><p className={styles.errorBanner}>{loadError}</p></div>;

  // Build parent options — exclude self and descendants to prevent cycles
  const excludedIds = new Set<string>(isEdit && id ? [id, ...getDescendantIds(id, allGroups)] : []);
  const parentOptions = [
    { value: '', label: 'None (top level)' },
    ...allGroups
      .filter((g) => !excludedIds.has(g.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((g) => ({ value: g.id, label: g.name })),
  ];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{isEdit ? 'Edit Staff Group' : 'New Staff Group'}</h1>
      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit} enableReinitialize>
        {({ errors, touched, values, setFieldValue, isSubmitting }) => (
          <Form className={styles.form} noValidate>
            <div className={styles.field}>
              <label htmlFor="name" className={styles.label}>Name *</label>
              <Field id="name" name="name" className={styles.input} />
              {touched.name && errors.name && <p className={styles.fieldError}>{errors.name}</p>}
            </div>

            <div className={styles.field}>
              <label htmlFor="description" className={styles.label}>Description</label>
              <Field as="textarea" id="description" name="description" rows={3} className={styles.textarea} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Parent Group</label>
              <Select
                inputId="parentId"
                options={parentOptions}
                value={parentOptions.find((o) => o.value === values.parentId) ?? null}
                onChange={(opt) => setFieldValue('parentId', opt?.value ?? '')}
                placeholder="None (top level)"
                isClearable
              />
            </div>

            <div className={styles.formActions}>
              <button type="button" className={styles.cancelBtn} onClick={() => navigate('/staff-groups')}>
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
