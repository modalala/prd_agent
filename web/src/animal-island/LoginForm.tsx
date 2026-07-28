import { useState } from 'react';
import { Button, Card, Input, Title } from 'animal-island-ui';

export function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Visual-only: no real auth. Form is a placeholder layout.
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setUsername('');
    setPassword('');
  }

  return (
    <Card color="app-yellow" style={{ width: 'min(360px, 92vw)', padding: '24px 22px' }} hoverable={false}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Title size="small" color="app-orange" style={{ textAlign: 'center', marginBottom: 4 }}>
          登录
        </Title>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#5b6b58' }}>
          账号
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="请输入账号"
            size="middle"
            allowClear
            shadow
            autoComplete="username"
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#5b6b58' }}>
          密码
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="请输入密码"
            size="middle"
            allowClear
            shadow
            autoComplete="current-password"
          />
        </label>

        <Button type="primary" htmlType="submit" block size="large" style={{ marginTop: 4 }}>
          登录
        </Button>
      </form>
    </Card>
  );
}
