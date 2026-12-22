import { Link } from 'react-router-dom';
import { ArrowLeft, Download, FileArchive, Laptop, Smartphone, Server, CreditCard, ShieldCheck, Gauge } from 'lucide-react';
import { APP_DOWNLOAD_URL, APP_DOWNLOAD_NAME } from '@/lib/downloads';

const CURL_TEST = `curl https://YOUR-URL/api/chat -d '{"model":"llama3.1","messages":[{"role":"user","content":"hi"}]}'`;

const Section = ({ id, icon: Icon, title, children }) => (
  <section id={id} className="panel scroll-mt-6 p-5 sm:p-6">
    <h2 className="flex items-center gap-2.5 text-base font-semibold text-foreground">
      {Icon && <Icon className="h-5 w-5 text-primary" />} {title}
    </h2>
    <div className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground [&_a]:text-primary [&_a:hover]:underline [&_code]:rounded [&_code]:bg-primary/10 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[12px] [&_code]:text-foreground [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
      {children}
    </div>
  </section>
);

export default function Docs() {
  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Link to="/" className="inline-flex">
          <button className="rounded-lg border border-border p-2 text-muted-foreground hover:text-foreground" aria-label="Back"><ArrowLeft className="h-4 w-4" /></button>
        </Link>
        <h1 className="font-display text-xl font-bold tracking-wide">R3X Setup Guide</h1>
      </div>

      <nav className="panel mb-6 flex flex-wrap gap-x-4 gap-y-1 p-4 text-xs">
        {[
          ['#quickstart', 'Quick start'],
          ['#desktop', 'Desktop app'],
          ['#android', 'Android APK'],
          ['#deploy', 'Deployment'],
          ['#payments', 'Payments'],
          ['#security', 'Security'],
          ['#limits', 'Usage limits'],
          ['#download', 'Source downloads'],
          ['/guides', 'Guides & articles'],
          ['/faq', 'FAQ'],
        ].map(([href, label]) => (
          <a key={href} href={href} className="text-primary hover:underline">{label}</a>
        ))}
      </nav>

      <div className="flex flex-col gap-4">
        <Section id="quickstart" icon={Server} title="1. Quick start — connect your AI provider">
          <p>Configure R3X through the server-side environment variables of your own deployment. Keep provider API keys out of browser code.</p>
          <ol>
            <li>Install or configure your preferred AI provider.</li>
            <li>Set the provider URL and credentials on the server.</li>
            <li>Start the R3X Node server with <code>npm start</code>.</li>
            <li>Deploy to <code>https://chatr3x.com</code> using your own hosting provider.</li>
          </ol>
          <p>Test a server endpoint: <code>{CURL_TEST}</code>.</p>
        </Section>

        <Section id="desktop" icon={Laptop} title="2. Install as a desktop app (PWA)">
          <ol>
            <li>Deploy the website over HTTPS.</li>
            <li>Open <code>https://chatr3x.com</code> in Chrome or Edge.</li>
            <li>Use the browser install option to add R3X Chat.</li>
          </ol>
        </Section>

        <Section id="android" icon={Smartphone} title="3. Make it an Android app (APK)">
          <p>The Android configuration is set for R3X (app ID <code>com.rexai.chat</code>, live site <code>https://chatr3x.com</code>).</p>
          <ol>
            <li>Run <code>npm install</code> and <code>npm run build</code>.</li>
            <li>Run <code>npx cap add android</code>.</li>
            <li>Open Android Studio and build a signed APK or App Bundle.</li>
          </ol>
        </Section>

        <Section id="deploy" icon={Gauge} title="4. Website deployment">
          <ol>
            <li>Deploy the <code>dist</code> directory and <code>server.mjs</code> to your own hosting environment.</li>
            <li>Point <code>chatr3x.com</code> to the deployment over HTTPS.</li>
            <li>Configure environment variables on the server, never in <code>VITE_</code> browser variables.</li>
          </ol>
        </Section>

        <Section id="payments" icon={CreditCard} title="5. Payments">
          <p>Premium checkout is currently paused. No payment provider or account should be treated as connected until it is configured and verified in the server.</p>
        </Section>

        <Section id="security" icon={ShieldCheck} title="6. Security">
          <ul>
            <li>Provider and payment secrets must remain server-side.</li>
            <li>Authentication and admin authorization must be verified on the server.</li>
            <li>Database policies must restrict users to their own records.</li>
            <li>Uploads must validate file type, size and authorization.</li>
          </ul>
        </Section>

        <Section id="limits" icon={Gauge} title="7. Usage limits">
          <ul>
            <li>The browser counter is a display guard, not a security boundary.</li>
            <li>Production limits must be enforced by the backend.</li>
          </ul>
        </Section>

        <Section id="download" icon={FileArchive} title="8. Source and app downloads">
          {APP_DOWNLOAD_URL ? (
            <p>
              <a href={APP_DOWNLOAD_URL} download={APP_DOWNLOAD_NAME} className="btn-neon inline-flex px-5 py-2.5 text-sm">
                <Download className="mr-2 h-4 w-4" /> Download {APP_DOWNLOAD_NAME}
              </a>
            </p>
          ) : (
            <p>Source and app downloads are not hosted yet. Upload the file to your own domain or storage before enabling this link.</p>
          )}
        </Section>
      </div>

      <p className="py-8 text-center text-xs text-muted-foreground">R3X Chat · Futuristic AI companion · Your own infrastructure</p>
    </div>
  );
}