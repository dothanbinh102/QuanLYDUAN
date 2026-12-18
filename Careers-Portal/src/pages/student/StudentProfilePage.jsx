import { useState } from 'react';
import { studentApi } from '../../api/index.js';
import { DataState, PageHeader, useFetch, Badge } from '../../components/ui.jsx';
import { ActionFeedback, localDate, useStudentAction } from './studentUi.jsx';

function ProfileForm({ profile }) {
  const [hasCv, setHasCv] = useState(profile.has_cv);
  const [cvLink, setCvLink] = useState('');
  const profileAction = useStudentAction();
  const cvAction = useStudentAction();

  return <>
    <form className="card form" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      profileAction.run(() => studentApi.updateProfile({ phone: data.get('phone'), skills: data.get('skills') }));
    }}>
      <h2>Thông tin sinh viên</h2>
      <dl className="student-details">
        <div><dt>Họ tên</dt><dd>{profile.full_name}</dd></div>
        <div><dt>Mã sinh viên</dt><dd>{profile.student_code}</dd></div>
        <div><dt>Email</dt><dd>{profile.email}</dd></div>
        <div><dt>Ngành và lớp</dt><dd>{[profile.major, profile.class_name].filter(Boolean).join(' · ') || '—'}</dd></div>
      </dl>
      <label>Số điện thoại<input type="tel" name="phone" defaultValue={profile.phone || ''} maxLength={20} /></label>
      <label>Kỹ năng<textarea name="skills" defaultValue={profile.skills || ''} maxLength={8000} rows={4} /></label>
      <ActionFeedback action={profileAction} />
      <div><button className="btn primary" disabled={profileAction.busy}>Lưu hồ sơ</button></div>
    </form>
    <form className="card form" onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const file = new FormData(form).get('cv');
      cvAction.run(async () => {
        if (!file?.size || file.size > 5 * 1024 * 1024) throw new Error('Chọn tệp PDF tối đa 5 MB');
        return studentApi.uploadCV(file);
      }, () => { setHasCv(true); setCvLink(''); form.reset(); });
    }}>
      <h2>CV ứng tuyển</h2>
      <label>Tệp PDF, tối đa 5 MB<input name="cv" type="file" accept=".pdf,application/pdf" required /></label>
      <ActionFeedback action={cvAction} />
      <div className="student-row">
        <button className="btn primary" disabled={cvAction.busy}>Tải CV lên</button>
        {hasCv && <button className="btn ghost" type="button" disabled={cvAction.busy} onClick={() =>
          cvAction.run(async () => setCvLink(await studentApi.cvLink()))
        }>Tạo liên kết tải CV</button>}
        {cvLink && <a href={cvLink}>Tải CV trong 15 phút</a>}
      </div>
    </form>
  </>;
}

function WishForm({ data, reload }) {
  const action = useStudentAction();
  const [ids, setIds] = useState(() => Array.from({ length: data.maxWishes }, (_, index) =>
    String(data.wishes.find((wish) => wish.priority === index + 1)?.lecturer_id || '')));
  return <form className="card form" onSubmit={(event) => {
    event.preventDefault();
    action.run(() => studentApi.saveWishes(ids.filter(Boolean).map(Number)), reload);
  }}>
    <h2>Nguyện vọng giảng viên hướng dẫn</h2>
    <p className="muted student-feedback">Hạn đăng ký {localDate(data.deadline)}</p>
    {data.wishes.length > 0 && <ol className="student-list">
      {data.wishes.map((wish) => <li key={wish.lecturer_id}>{wish.full_name} · <Badge value={wish.status} /></li>)}
    </ol>}
    {data.editable ? <>
      {ids.map((id, index) => <label key={index}>Nguyện vọng {index + 1}
        <select value={id} onChange={(event) => {
          const selected = event.target.value;
          setIds((previous) => previous.map((value, position) => position === index ? selected : value));
        }}>
          <option value="">Chưa chọn</option>
          {id && !data.lecturers.some((lecturer) => String(lecturer.id) === id) &&
            <option value={id} disabled>Giảng viên đã hết chỗ</option>}
          {data.lecturers.map((lecturer) => <option key={lecturer.id} value={lecturer.id}
            disabled={ids.some((value, position) => position !== index && value === String(lecturer.id))}>
            {lecturer.full_name} · còn {lecturer.remaining} chỗ
          </option>)}
        </select>
      </label>)}
      <ActionFeedback action={action} />
      <div><button className="btn primary" disabled={action.busy}>Lưu nguyện vọng</button></div>
    </> : <p className="muted student-feedback">Bạn có thể đăng ký khi đã có nơi thực tập, còn hạn và chưa được phân công.</p>}
  </form>;
}

export default function StudentProfilePage() {
  const profile = useFetch(studentApi.profile);
  const wishes = useFetch(studentApi.wishes);
  return <section className="student-stack">
    <PageHeader title="Hồ sơ & CV" />
    <DataState loading={profile.loading} error={profile.error} empty={!profile.data}>
      {profile.data && <ProfileForm profile={profile.data} />}
    </DataState>
    <DataState loading={wishes.loading && !wishes.data} error={wishes.error} empty={!wishes.data}>
      {wishes.data && <WishForm data={wishes.data} reload={wishes.reload} />}
    </DataState>
  </section>;
}
