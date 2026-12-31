// FR-22: tiêu chí của phiếu đánh giá doanh nghiệp, mỗi tiêu chí 0–10, điểm phiếu = trung bình cộng.
// Danh sách tạm, chờ mẫu chính thức của Khoa: sửa tại đây là form và API đổi theo.
// Phiếu đã nộp lưu kèm tên tiêu chí nên không bị ảnh hưởng khi danh sách đổi.
// Điểm 0–10 từ form (số hoặc chuỗi số); giá trị khác ([], true, rỗng…) trả NaN thay vì thành 0 hay 1
export const parseScore = (v) => {
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN;
  return n >= 0 && n <= 10 ? n : NaN;
};

export const EVALUATION_CRITERIA = [
  { key: 'expertise', label: 'Kiến thức và kỹ năng chuyên môn' },
  { key: 'quality', label: 'Chất lượng và tiến độ công việc' },
  { key: 'attitude', label: 'Thái độ, kỷ luật' },
  { key: 'teamwork', label: 'Giao tiếp và làm việc nhóm' },
  { key: 'learning', label: 'Khả năng học hỏi' },
];
