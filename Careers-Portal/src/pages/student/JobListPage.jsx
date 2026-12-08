import { useState } from 'react';
import { studentApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';

export default function JobListPage() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const { data, loading, error } = useFetch(() => studentApi.posts(search), [search]);

  const apply = async (id) => {
    try { await studentApi.apply(id); alert('Đã nộp đơn'); } catch (e) { alert(e.message); }
  };

  return (
    <>
      <PageHeader title="Việc làm & thực tập" sub="Các vị trí nhà trường đã duyệt">
        <form onSubmit={(e) => { e.preventDefault(); setSearch(q); }} className="search">
          <input placeholder="Tìm vị trí, công ty…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      </PageHeader>
      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="grid">
          {data?.map((p) => (
            <article className="card job" key={p.id}>
              <small className="muted">{p.company_name}</small>
              <h3>{p.title}</h3>
              <p className="muted">{p.location} · {p.quantity} vị trí · hạn {p.deadline || '—'}</p>
              <button className="btn primary sm" onClick={() => apply(p.id)}>Ứng tuyển</button>
            </article>
          ))}
        </div>
      </DataState>
    </>
  );
}
