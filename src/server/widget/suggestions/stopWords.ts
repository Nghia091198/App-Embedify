export const STOP_WORDS_ACCENTED: ReadonlySet<string> = new Set([
  'và', 'của', 'cho', 'là', 'để', 'một', 'những', 'các', 'từ', 'với', 'ở', 'trong', 'khi', 'này', 'đó', 'cũng',
  'đến', 'được', 'nhiều', 'rất', 'hơn', 'không', 'có', 'sẽ', 'đã', 'đang', 'ra', 'vào', 'trên', 'dưới', 'theo',
  'như', 'nếu', 'thì', 'mà', 'hay', 'hoặc', 'tại', 'về', 'sau', 'trước', 'mới', 'nên', 'cần', 'phải', 'mình',
  'bạn', 'chúng', 'tôi', 'thế', 'chọn', 'cách', 'giúp', 'người', 'tốt', 'nhất', 'sao', 'đúng', 'nhưng', 'bởi',
  'vì', 'nhé', 'cả', 'mỗi', 'mọi', 'bằng', 'qua', 'lại', 'vẫn', 'còn', 'chỉ', 'thêm', 'luôn', 'giờ', 'nào',
  'gì', 'sao', 'đây', 'kia', 'ấy', 'ngay', 'cùng', 'nữa', 'rồi', 'xem', 'biết', 'làm', 'hãy', 'tìm', 'hiểu',
  'and', 'for', 'the', 'with', 'you', 'your',
]);

export const STOP_WORDS_UNACCENTED: ReadonlySet<string> = new Set([
  'va', 'cua', 'cho', 'la', 'nhung', 'cac', 'voi', 'trong', 'khi', 'nay', 'cung', 'duoc', 'nhieu', 'rat', 'khong',
  'dang', 'tren', 'duoi', 'theo', 'nhu', 'neu', 'thi', 'hay', 'hoac', 'tai', 'sau', 'truoc', 'mot', 'chon', 'cach',
  'giup', 'nguoi', 'tot', 'nhat', 'sao', 'nhung', 'boi', 'nhe', 'luon', 'nao',
  'and', 'for', 'the', 'with', 'you', 'your',
]);

export const SHORT_NOUNS: ReadonlySet<string> = new Set(['áo', 'da', 'mũ', 'ví', 'vớ', 'mi', 'nơ']);
