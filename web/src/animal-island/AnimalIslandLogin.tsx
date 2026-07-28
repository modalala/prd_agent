import { Time } from 'animal-island-ui';
import { DateWidget } from './DateWidget';
import { WeatherWidget } from './WeatherWidget';
import { LoginForm } from './LoginForm';

export function AnimalIslandLogin() {
  return (
    <div
      className="animal-island-page"
      style={{
        position: 'relative',
        minHeight: '100vh',
        width: '100%',
        overflow: 'hidden',
        background: 'linear-gradient(180deg, #bce4ff 0%, #e7f6ff 45%, #fef9e8 100%)',
        color: '#3b4a3a',
        fontFamily: '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
      }}
    >
      {/* Decorative sun */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 56,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 220,
          height: 220,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,236,170,0.85) 0%, rgba(255,236,170,0) 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top bar: date (left) + weather (right). Tape stickers extend ~30px
          above each card, so we leave 64px of headroom here. */}
      <div
        style={{
          position: 'absolute',
          top: 64,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          padding: '0 32px',
          zIndex: 2,
        }}
      >
        <DateWidget />
        <WeatherWidget />
      </div>

      {/* Center: time + login form */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 24,
          paddingTop: 40,
          paddingBottom: 40,
        }}
      >
        <Time className="ai-time" />
        <LoginForm />
      </div>
    </div>
  );
}
