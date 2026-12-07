import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { RubiLogo, RubiWordmark } from '../brand/RubiLogo';
import { getDesktopBridge } from '../desktop/bridge';

/**
 * Instalador mais recente. O nome do arquivo é fixo (sem a versão), então o
 * GitHub sempre entrega a última Release por este mesmo link.
 */
export const DOWNLOAD_URL =
  'https://github.com/guilhermegayao/discord-2/releases/latest/download/Rubi-Setup.exe';

const FEATURES = [
  {
    icon: '🎙️',
    title: 'Voz que não cai',
    text: 'Canais de voz para a galera, com quem está falando em destaque. Navegue pelo chat sem sair da chamada.',
  },
  {
    icon: '🖥️',
    title: 'Tela com o som do jogo',
    text: 'Transmita a tela ou só a janela do jogo. No app para Windows, vai o som do PC sem o eco da chamada.',
  },
  {
    icon: '💬',
    title: 'Chat em tempo real',
    text: 'Servidores, canais e mensagens diretas que chegam na hora, em todos os dispositivos.',
  },
  {
    icon: '🔗',
    title: 'Convite por link',
    text: 'Mande um link e o amigo entra no servidor, mesmo sem ter conta ainda.',
  },
];

/** Página inicial para quem não está logado: apresenta o Rubi e oferece o download. */
export function LandingPage() {
  const { status } = useAuth();

  // Enquanto confere o cookie de sessão, não pisca a landing para quem já está logado.
  if (status === 'loading') return <main className="auth" aria-busy="true" />;
  if (status === 'authenticated') return <Navigate to="/channels" replace />;
  // Dentro do app desktop não faz sentido oferecer o download: vai direto para o login.
  if (getDesktopBridge()) return <Navigate to="/login" replace />;

  return (
    <div className="landing">
      <header className="landing__nav">
        <RubiWordmark size={36} />
        <Link to="/login" className="landing__login">
          Entrar
        </Link>
      </header>

      <main>
        <section className="landing__hero">
          <div className="landing__copy">
            <h1>
              Sua galera, <span className="landing__highlight">sua voz</span>, sua tela.
            </h1>
            <p className="landing__lead">
              O Rubi junta chat, chamada de voz e transmissão de tela num lugar só. Para jogar,
              assistir junto ou só conversar com os amigos.
            </p>
            <div className="landing__actions">
              <a className="landing__button" href={DOWNLOAD_URL}>
                ⬇ Baixar para Windows
              </a>
              <Link className="landing__button landing__button--ghost" to="/register">
                Abrir no navegador
              </Link>
            </div>
            <p className="landing__note">
              Windows 10 e 11. No celular e no Mac, use direto pelo navegador.
            </p>
          </div>

          <div className="landing__art" aria-hidden="true">
            <div className="landing__glow" />
            <RubiLogo size={260} className="landing__gem" />
          </div>
        </section>

        <section className="landing__features" aria-label="Recursos">
          {FEATURES.map((f) => (
            <article key={f.title} className="landing__feature">
              <span className="landing__feature-icon" aria-hidden="true">
                {f.icon}
              </span>
              <h2>{f.title}</h2>
              <p>{f.text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="landing__footer">
        <span>Rubi · projeto open source</span>
        <a href="https://github.com/guilhermegayao/discord-2">Código no GitHub</a>
      </footer>
    </div>
  );
}
