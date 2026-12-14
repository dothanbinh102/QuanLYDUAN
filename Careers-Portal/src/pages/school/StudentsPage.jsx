// FR-03: Danh sách sinh viên + nhập từ Excel (lưu dạng CSV), báo lỗi từng dòng
import { useState } from 'react';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, PeriodSelect, usePeriods, downloadBlob } from './common.jsx';

// Cột trong file mẫu -> trường gửi lên API
const COLUMNS = [
  ['MSSV', 'student_code'], ['Họ tên', 'full_name'], ['Email', 'email'], ['Lớp', 'class_name'],
  ['Ngành', 'major'], ['Đủ điều kiện', 'is_eligible'], ['Năm cuối', 'is_final_year'],
];
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
const HEADER = Object.fromEntries(COLUMNS.map(([label, key]) => [norm(label), key]));

// Đọc CSV (dấu phẩy hoặc chấm phẩy, có ngoặc kép)
export function parseCsv(text) {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0];
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function toRecords(text) {
  const [head, ...body] = parseCsv(text);
  if (!head) throw new Error('File rỗng');
  const keys = head.map((h) => HEADER[norm(h)]);
  const missing = COLUMNS.slice(0, 3).filter(([, k]) => !keys.includes(k)).map(([l]) => l);
  if (missing.length) throw new Error(`File thiếu cột: ${missing.join(', ')}`);
  return body
    .map((cells, i) => ({ cells, line: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim()))
    .map(({ cells, line }) => {
      const r = { line };
      keys.forEach((k, j) => { if (k) r[k] = (cells[j] ?? '').trim(); });
      return r;
    });
}

export default function StudentsPage() {
  const periods = usePeriods();
  const [periodId, setPeriodId] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch(
    () => schoolApi.students({ periodId: periodId || undefined, q: q || undefined }), [periodId, q]);
  const [importOpen, setImportOpen] = useState(false);

  return (
    <>
      <PageHeader title="Sinh viên" sub="Danh sách sinh viên theo đợt; Khoa nhập từ file Excel">
        <button className="btn primary" onClick={() => setImportOpen(!importOpen)}>Nhập từ Excel</button>
      </PageHeader>
      {importOpen && <ImportBox periods={periods.data} onDone={() => { setImportOpen(false); reload(); }} />}
      <div className="toolbar">
        <PeriodSelect periods={periods.data} value={periodId} onChange={setPeriodId} />
        <input placeholder="Tìm MSSV, họ tên, email" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>MSSV</th><th>Họ tên</th><th>Lớp</th><th>Ngành</th><th>Đợt</th><th>Đủ ĐK</th><th>Năm cuối</th><th>Thực tập</th></tr></thead>
            <tbody>
              {data?.map((s) => (
                <tr key={s.id}>
                  <td className="mono">{s.student_code}</td>
                  <td>{s.full_name}<div className="note">{s.email}</div></td>
                  <td>{s.class_name}</td><td>{s.major}</td><td>{s.period_name || '—'}</td>
                  <td>{s.is_eligible ? 'Có' : 'Không'}</td><td>{s.is_final_year ? 'Có' : 'Không'}</td>
                  <td>{s.internship_status ? <SBadge kind="internship" value={s.internship_status} /> : <span className="note">Chưa có</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
    </>
  );
}

function ImportBox({ periods, onDone }) {
  const [periodId, setPeriodId] = useState('');
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState('');
  const [errors, setErrors] = useState(null);
  const [busy, setBusy] = useState(false);

  const template = () => {
    const sample = [COLUMNS.map(([l]) => l).join(','), '2280600099,Nguyễn Văn Mẫu,sv.mau@thb.edu.vn,22DTHA1,Kỹ thuật phần mềm,Có,Không'];
    downloadBlob(new Blob(['﻿' + sample.join('\r\n')], { type: 'text/csv' }), 'mau-nhap-sinh-vien.csv');
  };

  const pick = async (e) => {
    const file = e.target.files[0];
    setErrors(null); setRows(null);
    if (!file) return;
    setFileName(file.name);
    if (/\.xlsx?$/i.test(file.name)) {
      setErrors([{ line: '—', errors: ['Trong Excel chọn File > Save As > CSV UTF-8 (.csv) rồi chọn lại file'] }]);
      return;
    }
    try { setRows(toRecords(await file.text())); } catch (err) { setErrors([{ line: '—', errors: [err.message] }]); }
  };

  const submit = async () => {
    setBusy(true); setErrors(null);
    try {
      const r = await schoolApi.importStudents(periodId, rows);
      if (r.errors) setErrors(r.errors);
      else if (r.imported == null) setErrors([{ line: '—', errors: [r.message] }]);
      else { alert(r.message); onDone(); }
    } catch (err) {
      setErrors([{ line: '—', errors: [err.message] }]);
    } finally { setBusy(false); }
  };

  return (
    <div className="card form">
      <p className="note" style={{ margin: 0 }}>
        File CSV với các cột: {COLUMNS.map(([l]) => l).join(', ')}. Cờ ghi Có/Không. Mật khẩu ban đầu của SV là MSSV.
        Nếu có dòng lỗi, hệ thống không nhập dòng nào. <button type="button" className="btn sm ghost" onClick={template}>Tải file mẫu</button>
      </p>
      <div className="row">
        <label>Đợt thực tập
          <PeriodSelect periods={periods?.filter((p) => p.status !== 'CLOSED')} value={periodId} onChange={setPeriodId} allowAll={false} />
        </label>
        <label>File (.csv)<input type="file" accept=".csv,.xlsx,.xls" onChange={pick} /></label>
      </div>
      {rows && <p className="note" style={{ margin: 0 }}>{fileName}: {rows.length} dòng dữ liệu</p>}
      {errors && (
        <ul className="error-list">
          {errors.map((e, i) => <li key={i}>Dòng {e.line}: {e.errors.join('; ')}</li>)}
        </ul>
      )}
      <div className="row-actions">
        <button className="btn primary" disabled={!rows?.length || !periodId || busy} onClick={submit}>
          {busy ? 'Đang nhập…' : 'Nhập danh sách'}
        </button>
      </div>
    </div>
  );
}
