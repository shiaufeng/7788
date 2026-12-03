// 把 Firebase 錯誤代碼轉成中文訊息
const MESSAGES = {
  'auth/invalid-email': 'Email 格式不正確',
  'auth/missing-password': '請輸入密碼',
  'auth/weak-password': '密碼至少需要 6 個字元',
  'auth/email-already-in-use': '這個 Email 已經註冊過了，請直接登入',
  'auth/invalid-credential': 'Email 或密碼錯誤',
  'auth/wrong-password': 'Email 或密碼錯誤',
  'auth/user-not-found': '找不到這個帳號',
  'auth/too-many-requests': '嘗試次數太多，請稍後再試',
  'auth/popup-closed-by-user': '登入視窗已關閉',
  'auth/cancelled-popup-request': '登入視窗已關閉',
  'auth/popup-blocked': '瀏覽器擋住了登入視窗，請允許彈出視窗後再試',
  'auth/account-exists-with-different-credential': '這個 Email 已用其他方式註冊，請改用原本的方式登入',
  'auth/network-request-failed': '網路連線失敗，請檢查網路',
  'permission-denied': '沒有權限執行這個動作（可能已截止或已鎖定）',
};

export function errorMessage(err) {
  if (!err) return '';
  return MESSAGES[err.code] || err.message || '發生錯誤，請再試一次';
}
