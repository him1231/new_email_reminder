import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import Select from 'react-select';
import { getStaffById, createStaff, updateStaff } from '@/services/firestore/staff';
import { getStaffGroups } from '@/services/firestore/staffGroups';
import type { StaffFormValues } from '@/types/staff';
import type { StaffGroup } from '@/types/staffGroup';
import styles from './StaffForm.module.css';

interface FormValues {
  fullName: string;
  email: string;
  staffNo: string;
  groupIds: string[];
  contactEffectiveDate: string;
}

const schema = Yup.object({
  fullName: Yup.string().trim().required('Full name is required'),
  email: Yup.string().trim().email('Must be a valid email').required('Email is required'),
  staffNo: Yup.number().typeError('Must be a number').integer('Must be a whole number').nullable(),
  groupIds: Yup.array().of(Yup.string()),
  contactEffectiveDate: Yup.string().matches(
    /^(\d{4}-\d{2}-\d{2})?$/,
    'Must be YYYY-MM-DD',
  ),
});

export function StaffForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [groups, setGroups] = useState<StaffGroup[]>([]);
  const [initialValues, setInitialValues] = useState<FormValues>({
    fullName: '',
    email: '',
    staffNo: '',
    groupIds: [],
    contactEffectiveDate: '',
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loaders: Promise<unknown>[] = [getStaffGroups().then(setGroups)];
    if (isEdit && id) {
      loaders.push(
        getStaffById(id).then((s) => {
          if (!s) { setLoadError('Staff member not found'); return; }
          setInitialValues({
            fullName: s.fullName,
            email: s.email,
            staffNo: s.staffNo != null ? String(s.staffNo) : '',
            groupIds: s.groupIds,
            contactEffectiveDate: s.contactEffectiveDate
              ? s.contactEffectiveDate.toDate().toISOString().split('T')[0]
              : '',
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
    const payload: StaffFormValues = {
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      staffNo: values.staffNo ? Number(values.staffNo) : 0,
      groupIds: values.groupIds,
      contactEffectiveDate: values.contactEffectiveDate,
    };
    try {
      if (isEdit && id) {
        await updateStaff(id, payload);
      } else {
        await createStaff(payload);
      }
      navigate('/staff');
      toast.success(isEdit ? 'Staff member updated' : 'Staff member created');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      toast.error(msg);
      setFieldError('email', msg);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;
  if (loadError) return <div className={styles.page}><p className={styles.errorBanner}>{loadError}</p></div>;

  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }));

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{isEdit ? 'Edit Staff' : 'New Staff'}</h1>
      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit} enableReinitialize>
        {({ errors, touched, values, setFieldValue, isSubmitting }) => (
          <Form className={styles.form} noValidate>
            <div className={styles.field}>
              <label htmlFor="fullName" className={styles.label}>Full Name *</label>
              <Field id="fullName" name="fullName" className={styles.input} />
              {touched.fullName && errors.fullName && <p className={styles.fieldError}>{errors.fullName}</p>}
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor="email" className={styles.label}>Email *</label>
                <Field id="email" name="email" type="email" className={styles.input} />
                {touched.email && errors.email && <p className={styles.fieldError}>{errors.email}</p>}
              </div>
              <div className={styles.field}>
                <label htmlFor="staffNo" className={styles.label}>Staff No.</label>
                <Field id="staffNo" name="staffNo" className={styles.input} />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Groups</label>
              <Select
                inputId="groupIds"
                isMulti
                options={groupOptions}
                value={groupOptions.filter((o) => values.groupIds.includes(o.value))}
                onChange={(opts) => setFieldValue('groupIds', opts.map((o) => o.value))}
                placeholder="Select groups…"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="contactEffectiveDate" className={styles.label}>
                Contact Effective Date
              </label>
              <Field
                id="contactEffectiveDate"
                name="contactEffectiveDate"
                type="date"
                className={styles.input}
              />
              {touched.contactEffectiveDate && errors.contactEffectiveDate && (
                <p className={styles.fieldError}>{errors.contactEffectiveDate}</p>
              )}
            </div>

            <div className={styles.formActions}>
              <button type="button" className={styles.cancelBtn} onClick={() => navigate('/staff')}>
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
