import { useAuth } from "../lib/auth.jsx";

export default function NoAccess() {
  const { user, signOut } = useAuth();
  return (
    <main className="center-page">
      <h1>沒有使用權限</h1>
      <p>
        <strong>{user?.email}</strong> 不在允許名單中。
        <br />
        請聯絡管理員把這個 Gmail 加入名單，或改用其他帳號。
      </p>
      <button className="button" onClick={signOut}>改用其他帳號</button>
    </main>
  );
}
