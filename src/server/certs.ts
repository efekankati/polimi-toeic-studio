import forge from 'node-forge';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CERTS_DIR = path.resolve(__dirname, '..', '..', 'storage', 'certs');

export function getLanIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return Array.from(new Set(ips));
}

export interface LocalTlsBundle {
  caCertPath: string;
  serverCertPath: string;
  serverKeyPath: string;
  lanIps: string[];
  usingMkcert: boolean;
}

/**
 * Ensures an iOS-Safari-compliant TLS certificate bundle exists in storage/certs/.
 * Apple iOS TLS requirements strictly enforced:
 * 1. Root CA has basicConstraints CA:TRUE (critical) & keyCertSign so iOS Certificate Trust Settings displays the toggle.
 * 2. Server leaf certificate validity is <= 397 days (365 days used) with SHA-256 signature.
 * 3. SubjectAltName (SAN) includes DNS:localhost, IP:127.0.0.1, and every current LAN IPv4 address.
 */
export function ensureLocalHttpsCerts(): LocalTlsBundle {
  if (!fs.existsSync(CERTS_DIR)) {
    fs.mkdirSync(CERTS_DIR, { recursive: true });
  }

  const lanIps = getLanIps();
  const mkcertCert = path.join(CERTS_DIR, 'mkcert-cert.pem');
  const mkcertKey = path.join(CERTS_DIR, 'mkcert-key.pem');
  const caCertPath = path.join(CERTS_DIR, 'polimi-root-ca.crt');
  const caKeyPath = path.join(CERTS_DIR, 'polimi-root-ca.key');
  const serverCertPath = path.join(CERTS_DIR, 'server.crt');
  const serverKeyPath = path.join(CERTS_DIR, 'server.key');
  const sanMetaPath = path.join(CERTS_DIR, 'san-ips.json');

  if (fs.existsSync(mkcertCert) && fs.existsSync(mkcertKey)) {
    return {
      caCertPath: fs.existsSync(caCertPath) ? caCertPath : mkcertCert,
      serverCertPath: mkcertCert,
      serverKeyPath: mkcertKey,
      lanIps,
      usingMkcert: true,
    };
  }

  // 1. Load or create persistent Local Root CA (10-year validity)
  let caCert: forge.pki.Certificate;
  let caPrivateKey: forge.pki.rsa.PrivateKey;

  if (fs.existsSync(caCertPath) && fs.existsSync(caKeyPath)) {
    caCert = forge.pki.certificateFromPem(fs.readFileSync(caCertPath, 'utf8'));
    caPrivateKey = forge.pki.privateKeyFromPem(fs.readFileSync(caKeyPath, 'utf8'));
  } else {
    const caKeys = forge.pki.rsa.generateKeyPair(2048);
    caCert = forge.pki.createCertificate();
    caCert.publicKey = caKeys.publicKey;
    caCert.serialNumber = '01' + Date.now().toString(16);
    const now = new Date();
    caCert.validity.notBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    caCert.validity.notAfter = new Date(now.getTime() + 3650 * 24 * 60 * 60 * 1000);

    const caAttrs = [
      { name: 'commonName', value: 'Polimi TOEIC Studio Local Root CA' },
      { name: 'organizationName', value: 'Polimi TOEIC Local Studio' },
      { name: 'countryName', value: 'IT' },
    ];
    caCert.setSubject(caAttrs);
    caCert.setIssuer(caAttrs);
    caCert.setExtensions([
      { name: 'basicConstraints', cA: true, critical: true },
      { name: 'keyUsage', keyCertSign: true, cRLSign: true, digitalSignature: true, critical: true },
      { name: 'subjectKeyIdentifier' },
    ]);
    caCert.sign(caKeys.privateKey, forge.md.sha256.create());

    caPrivateKey = caKeys.privateKey;
    fs.writeFileSync(caCertPath, forge.pki.certificateToPem(caCert), 'utf8');
    fs.writeFileSync(caKeyPath, forge.pki.privateKeyToPem(caPrivateKey), 'utf8');
  }

  // 2. Check if existing server leaf cert already covers current LAN IPs
  const expectedIpKey = JSON.stringify(['127.0.0.1', ...lanIps].sort());
  const prevIpKey = fs.existsSync(sanMetaPath) ? fs.readFileSync(sanMetaPath, 'utf8') : '';

  if (
    prevIpKey === expectedIpKey &&
    fs.existsSync(serverCertPath) &&
    fs.existsSync(serverKeyPath)
  ) {
    return { caCertPath, serverCertPath, serverKeyPath, lanIps, usingMkcert: false };
  }

  // 3. Issue fresh <=365-day Server TLS Leaf Certificate signed by Root CA
  const serverKeys = forge.pki.rsa.generateKeyPair(2048);
  const serverCert = forge.pki.createCertificate();
  serverCert.publicKey = serverKeys.publicKey;
  serverCert.serialNumber = '02' + Date.now().toString(16);

  const now = new Date();
  serverCert.validity.notBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  // Strictly 365 days (< Apple's 398-day maximum TLS validity enforcement)
  serverCert.validity.notAfter = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  serverCert.setSubject([
    { name: 'commonName', value: lanIps[0] || 'localhost' },
    { name: 'organizationName', value: 'Polimi TOEIC Local Studio' },
    { name: 'countryName', value: 'IT' },
  ]);
  serverCert.setIssuer(caCert.subject.attributes);

  const altNames: Array<{ type: number; value?: string; ip?: string }> = [
    { type: 2, value: 'localhost' },
    { type: 7, ip: '127.0.0.1' },
    ...lanIps.map((ip) => ({ type: 7, ip })),
  ];

  serverCert.setExtensions([
    { name: 'basicConstraints', cA: false, critical: true },
    {
      name: 'keyUsage',
      digitalSignature: true,
      keyEncipherment: true,
      critical: true,
    },
    {
      name: 'extKeyUsage',
      serverAuth: true,
    },
    {
      name: 'subjectAltName',
      altNames,
    },
  ]);

  serverCert.sign(caPrivateKey, forge.md.sha256.create());

  fs.writeFileSync(serverCertPath, forge.pki.certificateToPem(serverCert), 'utf8');
  fs.writeFileSync(serverKeyPath, forge.pki.privateKeyToPem(serverKeys.privateKey), 'utf8');
  fs.writeFileSync(sanMetaPath, expectedIpKey, 'utf8');

  return { caCertPath, serverCertPath, serverKeyPath, lanIps, usingMkcert: false };
}
